<?php
/**
 * TripGalileo CRM: "Remember me" on the login page.
 *
 * Loaded by inc.php (after config/function.php). When someone signs in with "Remember me" ticked, the
 * browser gets a random token (cookie tg_crm_rm, HttpOnly, 30 days); only its SHA-256 is stored, in
 * crm_remember_tokens. When the PHP session has ended (the server clears idle sessions after ~24 min,
 * and closing the browser ends the session cookie), the token signs the person back in.
 *
 * Safe by design:
 *  - the token stops working when the user is made inactive or deleted, or their password changes;
 *  - each token is tied to the browser it was made for (its user agent, version numbers left out so a
 *    browser update does not sign anyone out) and lasts 30 days from last use;
 *  - dates are India time (this CRM runs on Asia/Kolkata), compared with PHP's clock rather than the
 *    database's, which may run on UTC;
 *  - signing out deletes the token on the server and in the browser.
 *
 * The Node.js CRM (TripGalileo_Platform) signs people in with the same tokens. Its sign-in makes one for
 * every sign-in, remember = 0 when "Remember me" was not ticked: such a token signs PHP pages in only
 * until the browser is closed, and ends 12 hours after last use. Its first use, right after the sign-in,
 * does not count a second login in attendance (the Node.js sign-in already did).
 */

if (!function_exists('tgCrmRememberCookieName')) {

function tgCrmRememberCookieName() { return 'tg_crm_rm'; }
function tgCrmRememberDays() { return 30; }

function tgCrmRememberDb()
{
    if (function_exists('crmDb')) { $c = crmDb(); if ($c) return $c; }
    if (function_exists('db')) { $c = db(); if ($c) return $c; }
    return null;
}

function tgCrmRememberTable()
{
    static $ok = null;
    if ($ok !== null) return $ok;
    $c = tgCrmRememberDb();
    if (!$c) return $ok = false;
    $GLOBALS['tgCrmRememberHasFlag'] = false;
    @mysqli_query($c, "CREATE TABLE IF NOT EXISTS `crm_remember_tokens` (
`id` int(11) NOT NULL AUTO_INCREMENT,
`user_id` int(11) NOT NULL,
`token_hash` char(64) NOT NULL,
`pw_hash` char(64) NOT NULL,
`user_agent` varchar(255) NOT NULL DEFAULT '',
`remember` tinyint(1) NOT NULL DEFAULT 1,
`expires_at` datetime NOT NULL,
`created_at` datetime NOT NULL,
`last_used_at` datetime DEFAULT NULL,
PRIMARY KEY (`id`),
UNIQUE KEY `uq_crm_remember_token` (`token_hash`),
KEY `idx_crm_remember_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $rs = @mysqli_query($c, "SHOW TABLES LIKE 'crm_remember_tokens'");
    $ok = ($rs && mysqli_num_rows($rs) > 0);
    if ($ok) {
        // remember: 1 = "Remember me" (every token PHP makes), 0 = until the browser closes (Node.js sign-in)
        $col = @mysqli_query($c, "SHOW COLUMNS FROM `crm_remember_tokens` LIKE 'remember'");
        if (!$col || mysqli_num_rows($col) == 0) {
            @mysqli_query($c, "ALTER TABLE `crm_remember_tokens` ADD COLUMN `remember` tinyint(1) NOT NULL DEFAULT 1 AFTER `user_agent`");
            $col = @mysqli_query($c, "SHOW COLUMNS FROM `crm_remember_tokens` LIKE 'remember'");
        }
        $GLOBALS['tgCrmRememberHasFlag'] = ($col && mysqli_num_rows($col) > 0);
    }
    return $ok;
}

function tgCrmRememberHttps()
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') return true;
    if (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string) $_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') return true;
    return isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443;
}

function tgCrmRememberSetCookie($value, $expires)
{
    if (headers_sent()) return false;
    $opts = array('expires' => $expires, 'path' => '/', 'secure' => tgCrmRememberHttps(), 'httponly' => true, 'samesite' => 'Lax');
    if (PHP_VERSION_ID >= 70300) return setcookie(tgCrmRememberCookieName(), $value, $opts);
    return setcookie(tgCrmRememberCookieName(), $value, $expires, '/; samesite=Lax', '', $opts['secure'], true);
}

function tgCrmRememberAgent()
{
    return substr(isset($_SERVER['HTTP_USER_AGENT']) ? (string) $_SERVER['HTTP_USER_AGENT'] : '', 0, 255);
}

/** the same browser, whatever its version: Chrome/131.0.0.0 and Chrome/132.0.0.0 match (as in the Node.js CRM) */
function tgCrmRememberSameBrowser($stored, $current)
{
    return hash_equals(preg_replace('/\d+/', '0', (string) $stored), preg_replace('/\d+/', '0', (string) $current));
}

/** after a successful login: remember this browser (or forget it when the box was not ticked) */
function tgCrmRememberAfterLogin($remember)
{
    tgCrmRememberForget();
    if (!$remember) return;
    $userId = isset($_SESSION['travbizzuser_id']) ? (int) $_SESSION['travbizzuser_id'] : 0;
    $pw = isset($_SESSION['travbizzuser_password']) ? (string) $_SESSION['travbizzuser_password'] : '';
    if ($userId <= 0 || $pw === '' || !tgCrmRememberTable()) return;
    $c = tgCrmRememberDb();
    try { $token = bin2hex(random_bytes(32)); } catch (\Throwable $e) { return; }
    $now = date('Y-m-d H:i:s');
    $exp = time() + tgCrmRememberDays() * 86400;
    $st = mysqli_prepare($c, 'INSERT INTO crm_remember_tokens (user_id, token_hash, pw_hash, user_agent, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    if (!$st) return;
    $th = hash('sha256', $token);
    $ph = hash('sha256', $pw);
    $ua = tgCrmRememberAgent();
    $ex = date('Y-m-d H:i:s', $exp);
    mysqli_stmt_bind_param($st, 'isssss', $userId, $th, $ph, $ua, $ex, $now);
    if (mysqli_stmt_execute($st)) tgCrmRememberSetCookie($token, $exp);
    mysqli_stmt_close($st);
    // housekeeping: expired tokens, and at most 10 remembered browsers per user
    @mysqli_query($c, "DELETE FROM crm_remember_tokens WHERE expires_at < '" . date('Y-m-d H:i:s') . "'");
    @mysqli_query($c, 'DELETE FROM crm_remember_tokens WHERE user_id=' . $userId . ' AND id NOT IN (SELECT id FROM (SELECT id FROM crm_remember_tokens WHERE user_id=' . $userId . ' ORDER BY id DESC LIMIT 10) k)');
}

/** sign-out: delete this browser's token */
function tgCrmRememberForget()
{
    $name = tgCrmRememberCookieName();
    if (empty($_COOKIE[$name])) return;
    $token = (string) $_COOKIE[$name];
    if (preg_match('/^[a-f0-9]{64}$/', $token) && tgCrmRememberTable()) {
        $c = tgCrmRememberDb();
        $st = mysqli_prepare($c, 'DELETE FROM crm_remember_tokens WHERE token_hash=?');
        if ($st) { $th = hash('sha256', $token); mysqli_stmt_bind_param($st, 's', $th); mysqli_stmt_execute($st); mysqli_stmt_close($st); }
    }
    tgCrmRememberSetCookie('', time() - 3600);
    unset($_COOKIE[$name]);
}

/** no signed-in session but a valid remember token: sign the person back in */
function tgCrmRememberRestore()
{
    $name = tgCrmRememberCookieName();
    if (empty($_COOKIE[$name]) || session_status() !== PHP_SESSION_ACTIVE) return false;
    // a session is there: the page checks it (if it is no longer valid, isLoggedIn() clears it and
    // the login page that follows comes back here)
    if (!empty($_SESSION['travbizzuser_id'])) return false;
    $token = (string) $_COOKIE[$name];
    if (!preg_match('/^[a-f0-9]{64}$/', $token) || !tgCrmRememberTable()) { tgCrmRememberSetCookie('', time() - 3600); return false; }
    $c = tgCrmRememberDb();
    $flag = !empty($GLOBALS['tgCrmRememberHasFlag']) ? 'remember' : '1';
    $st = mysqli_prepare($c, 'SELECT id, user_id, pw_hash, user_agent, ' . $flag . ', created_at, last_used_at FROM crm_remember_tokens WHERE token_hash=? AND expires_at > ? LIMIT 1');
    if (!$st) return false;
    $th = hash('sha256', $token);
    $nowTxt = date('Y-m-d H:i:s');
    mysqli_stmt_bind_param($st, 'ss', $th, $nowTxt);
    $tok = null;
    if (mysqli_stmt_execute($st)) {
        mysqli_stmt_bind_result($st, $rId, $rUser, $rPw, $rUa, $rRemember, $rCreated, $rUsed);
        if (mysqli_stmt_fetch($st)) $tok = array('id' => $rId, 'user_id' => $rUser, 'pw_hash' => $rPw, 'user_agent' => $rUa, 'remember' => (int) $rRemember, 'created_at' => (string) $rCreated, 'used' => $rUsed !== null && (string) $rUsed !== '');
    }
    mysqli_stmt_close($st);
    if (!$tok || !tgCrmRememberSameBrowser($tok['user_agent'], tgCrmRememberAgent())) { tgCrmRememberForget(); return false; }

    $userId = (int) $tok['user_id'];
    $where = 'id=' . $userId . ' AND status=1';
    if (function_exists('hasColumn') && hasColumn('users', 'deleted_at')) $where .= ' AND deleted_at IS NULL';
    $rs = @mysqli_query($c, 'SELECT * FROM users WHERE ' . $where . ' LIMIT 1');
    $user = $rs ? mysqli_fetch_assoc($rs) : null;
    $pw = $user && isset($user['password']) ? trim((string) $user['password']) : '';
    if (!$user || $pw === '' || !hash_equals((string) $tok['pw_hash'], hash('sha256', $pw))) { tgCrmRememberForget(); return false; }

    // same session as login() makes
    session_regenerate_id(true);
    $_SESSION['travbizzuser_id'] = $userId;
    $_SESSION['travbizzuser_username'] = $user['email'];
    $_SESSION['travbizzuser_email'] = $user['email'];
    $_SESSION['travbizzuser_password'] = $pw;
    $_SESSION['travbizzuser_session_id'] = session_id();
    $_SESSION['travbizzuser_login_time'] = date('Y-m-d H:i:s');

    // 30 more days from now (12 hours, and a cookie that ends with the browser, when "Remember me" was not
    // ticked). The token itself stays the same: several tabs or background requests often arrive together
    // after the session has ended, and a new token per use would sign some of them out.
    $remembered = $tok['remember'] !== 0;
    $exp = time() + ($remembered ? tgCrmRememberDays() * 86400 : 12 * 3600);
    $st = mysqli_prepare($c, 'UPDATE crm_remember_tokens SET expires_at=?, last_used_at=? WHERE id=?');
    if ($st) {
        $ex = date('Y-m-d H:i:s', $exp);
        $used = date('Y-m-d H:i:s');
        $id = (int) $tok['id'];
        mysqli_stmt_bind_param($st, 'ssi', $ex, $used, $id);
        if (mysqli_stmt_execute($st)) tgCrmRememberSetCookie($token, $remembered ? $exp : 0);
        mysqli_stmt_close($st);
    }
    // a token used for the first time within 2 minutes of being made is the Node.js sign-in handing over,
    // which has already counted the login in attendance
    $handover = !$tok['used'] && $tok['created_at'] !== '' && strtotime($tok['created_at']) >= time() - 120;
    if (!$handover && function_exists('crmAttendanceTouch')) { try { crmAttendanceTouch('login', 'Login (remembered)', $userId); } catch (\Throwable $e) {} }
    return true;
}

}

// on every CRM page: sign-out forgets this browser; otherwise a remembered browser is signed back in
try {
    $tgScript = basename(isset($_SERVER['SCRIPT_NAME']) ? (string) $_SERVER['SCRIPT_NAME'] : '');
    if ($tgScript === 'logout.php' || $tgScript === 'logout') tgCrmRememberForget();
    else tgCrmRememberRestore();
} catch (\Throwable $e) {
    // never let remember-me break the CRM
}
unset($tgScript);
