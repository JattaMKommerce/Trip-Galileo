<?php
/**
 * Security helpers for the website's sign-in and the app (included by client-auth.php and app.php;
 * opening this file in a browser does nothing).
 *
 *  - tgs_private_dir()   a folder outside public_html for secrets, counters and queues
 *  - tgs_rate()          "at most N in M seconds" limits per visitor, mobile number or email
 *  - tgs_hc_*()          the human check (a proof-of-work captcha, nothing sent to other companies):
 *                        the server hands out a signed puzzle, the phone or browser spends about a
 *                        second solving it, the server checks the answer once. Cheap for one person,
 *                        far too slow for a bot sending thousands of OTP or password requests.
 *  - tgs_session_*()     the customer's sign-in on tripgalileo.com (the old site's PHP session, the
 *                        same one /ajax/client-auth.php uses), for Google sign-in and "stay signed in"
 */
declare(strict_types=1);

if (!defined('TGS_HC_BITS')) {
    define('TGS_HC_BITS', 18);       // about 260,000 tries on average: well under a second on a phone
    define('TGS_HC_TTL', 600);       // a puzzle must be solved and used within 10 minutes
    define('TGS_REMEMBER', 'tg_rm'); // the "stay signed in" cookie
}

if (!function_exists('tgs_private_dir')) {

    function tgs_private_dir(string $sub = ''): string
    {
        $root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
        $dir = $root !== '' && is_writable(dirname($root)) ? dirname($root) . '/.tripgalileo-private' : __DIR__ . '/.private';
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
            if (strpos($dir, __DIR__) === 0)
                @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
        }
        if ($sub !== '') {
            $dir .= '/' . $sub;
            if (!is_dir($dir))
                @mkdir($dir, 0700, true);
        }
        return $dir;
    }

    /** true while under the limit (and counts this one); false when the limit is reached */
    function tgs_rate(string $bucket, int $limit, int $seconds): bool
    {
        $f = tgs_private_dir('rate') . '/' . sha1($bucket) . '.json';
        $fh = @fopen($f, 'c+');
        if (!$fh)
            return true;
        flock($fh, LOCK_EX);
        $d = json_decode((string) stream_get_contents($fh), true);
        $now = time();
        if (!is_array($d) || ($d['t'] ?? 0) + $seconds <= $now)
            $d = ['t' => $now, 'n' => 0];
        $ok = $d['n'] < $limit;
        if ($ok)
            $d['n']++;
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode($d));
        flock($fh, LOCK_UN);
        fclose($fh);
        if (mt_rand(1, 500) === 1)
            tgs_cleanup('rate', 86400 * 2);
        return $ok;
    }

    /** how many were counted in the current window (without counting) */
    function tgs_rate_count(string $bucket, int $seconds): int
    {
        $f = tgs_private_dir('rate') . '/' . sha1($bucket) . '.json';
        $d = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
        return is_array($d) && ($d['t'] ?? 0) + $seconds > time() ? (int) $d['n'] : 0;
    }

    function tgs_cleanup(string $sub, int $olderThan): void
    {
        foreach (glob(tgs_private_dir($sub) . '/*') ?: [] as $f)
            if (is_file($f) && filemtime($f) < time() - $olderThan)
                @unlink($f);
    }

    /* ---- human check ------------------------------------------------------------------------- */

    function tgs_secret(): string
    {
        $f = tgs_private_dir() . '/secret.key';
        $k = is_file($f) ? trim((string) @file_get_contents($f)) : '';
        if (strlen($k) < 64) {
            $k = bin2hex(random_bytes(32));
            @file_put_contents($f, $k, LOCK_EX);
            @chmod($f, 0600);
        }
        return $k;
    }

    function tgs_hc_issue(): array
    {
        $salt = bin2hex(random_bytes(12));
        $exp = time() + TGS_HC_TTL;
        return ['salt' => $salt, 'bits' => TGS_HC_BITS, 'expires' => $exp, 'sig' => hash_hmac('sha256', "$salt|" . TGS_HC_BITS . "|$exp", tgs_secret())];
    }

    function tgs_leading_zero_bits(string $bin): int
    {
        $n = 0;
        for ($i = 0; $i < strlen($bin); $i++) {
            $b = ord($bin[$i]);
            if ($b === 0) {
                $n += 8;
                continue;
            }
            for ($m = 0x80; $m && !($b & $m); $m >>= 1)
                $n++;
            break;
        }
        return $n;
    }

    /** a solved puzzle {salt, bits, expires, sig, nonce}: valid, unexpired, used once */
    function tgs_hc_verify($s): bool
    {
        if (!is_array($s))
            return false;
        $salt = (string) ($s['salt'] ?? '');
        $bits = (int) ($s['bits'] ?? 0);
        $exp = (int) ($s['expires'] ?? 0);
        $nonce = (string) ($s['nonce'] ?? '');
        if (!preg_match('/^[a-f0-9]{24}$/', $salt) || $bits < TGS_HC_BITS || $exp < time() || !preg_match('/^[0-9]{1,12}$/', $nonce))
            return false;
        if (!hash_equals(hash_hmac('sha256', "$salt|$bits|$exp", tgs_secret()), (string) ($s['sig'] ?? '')))
            return false;
        if (tgs_leading_zero_bits(hash('sha256', "$salt:$nonce", true)) < $bits)
            return false;
        $used = tgs_private_dir('hc-used') . '/' . $salt;
        if (is_file($used))
            return false;
        @touch($used);
        if (mt_rand(1, 200) === 1)
            tgs_cleanup('hc-used', TGS_HC_TTL + 60);
        return true;
    }

    /* ---- the customer's sign-in session ------------------------------------------------------ */

    /**
     * Opens the site's PHP session exactly as /ajax/client-auth.php does (its config.php first, for the
     * same session name and storage). $useId: a session id the old sign-in has just issued.
     */
    function tgs_session_open(string $useId = '', bool $readOnly = false): bool
    {
        if (session_status() === PHP_SESSION_ACTIVE)
            return true;
        $cfg = dirname(__DIR__) . '/config.php';
        if (is_file($cfg) && !defined('TGS_SITE_CONFIG')) {
            define('TGS_SITE_CONFIG', 1);
            ob_start();
            try {
                require_once $cfg;
            } catch (\Throwable $e) {
                // the session still works with PHP's defaults
            }
            ob_end_clean();
        }
        if (session_status() === PHP_SESSION_ACTIVE)
            return true;
        if ($useId !== '' && preg_match('/^[A-Za-z0-9,\-]{16,128}$/', $useId))
            session_id($useId);
        $ok = $readOnly ? @session_start(['read_and_close' => true]) : @session_start();
        return (bool) $ok;
    }

    function tgs_session_client_id(): int
    {
        return (int) ($_SESSION['website_client_id'] ?? 0);
    }

    /** signs the customer in, with the same keys /ajax/client-auth.php keeps (tb_client_auth_store) */
    function tgs_session_store(array $client, string $token): void
    {
        if (empty($client['id']))
            return;
        session_regenerate_id(true);
        $_SESSION['website_client_id'] = (int) $client['id'];
        $_SESSION['website_client_token'] = $token;
        $_SESSION['website_client_name'] = (string) ($client['name'] ?? '');
        $_SESSION['website_client_email'] = (string) ($client['email'] ?? '');
        $_SESSION['website_client_mobile'] = (string) ($client['mobile'] ?? '');
        $_SESSION['website_client_country_code'] = (string) ($client['country_code'] ?? '+91');
        $_SESSION['website_client_profile'] = json_encode($client, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /* ---- "stay signed in" cookie (the token itself is only ever in this cookie) --------------- */

    function tgs_remember_set(string $token, int $days): void
    {
        setcookie(TGS_REMEMBER, $token, ['expires' => time() + $days * 86400, 'path' => '/api/', 'secure' => tgs_https(), 'httponly' => true, 'samesite' => 'Lax']);
    }

    function tgs_remember_clear(): void
    {
        setcookie(TGS_REMEMBER, '', ['expires' => time() - 3600, 'path' => '/api/', 'secure' => tgs_https(), 'httponly' => true, 'samesite' => 'Lax']);
    }

    function tgs_remember_get(): string
    {
        $t = (string) ($_COOKIE[TGS_REMEMBER] ?? '');
        return preg_match('/^[a-f0-9]{64}$/', $t) ? $t : '';
    }

    function tgs_https(): bool
    {
        return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'
            || in_array($_SERVER['HTTP_HOST'] ?? '', ['localhost', '127.0.0.1'], true) || strpos((string) ($_SERVER['HTTP_HOST'] ?? ''), 'localhost:') === 0;
    }

    /* ---- Google sign-in ---------------------------------------------------------------------- */

    /** the Google OAuth "Web application" client ID(s): GOOGLE_CLIENT_ID, or google_client_id in crm-config.php */
    function tgs_google_client_ids(): array
    {
        $v = (string) (getenv('GOOGLE_CLIENT_ID') ?: '');
        if ($v === '') {
            $file = dirname((string) ($_SERVER['DOCUMENT_ROOT'] ?? '')) . '/crm-config.php';
            if (is_file($file)) {
                $cfg = include $file;
                if (is_array($cfg) && !empty($cfg['google_client_id']))
                    $v = is_array($cfg['google_client_id']) ? implode(',', $cfg['google_client_id']) : (string) $cfg['google_client_id'];
            }
        }
        return array_values(array_filter(array_map('trim', explode(',', $v)), fn($x) => preg_match('/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/', $x)));
    }

    /** a Google ID token → its checked details, or null (checked by Google itself: signature and expiry) */
    function tgs_google_verify(string $idToken): ?array
    {
        $ids = tgs_google_client_ids();
        if (!$ids || strlen($idToken) > 4096 || substr_count($idToken, '.') !== 2)
            return null;
        $ch = curl_init('https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($idToken));
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 10]);
        $res = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $t = $code === 200 && is_string($res) ? json_decode($res, true) : null;
        if (!is_array($t))
            return null;
        if (!in_array((string) ($t['aud'] ?? ''), $ids, true))
            return null;
        if (!in_array((string) ($t['iss'] ?? ''), ['accounts.google.com', 'https://accounts.google.com'], true))
            return null;
        if ((int) ($t['exp'] ?? 0) < time() || !in_array((string) ($t['email_verified'] ?? ''), ['true', '1'], true))
            return null;
        if (empty($t['sub']) || !filter_var((string) ($t['email'] ?? ''), FILTER_VALIDATE_EMAIL))
            return null;
        return ['sub' => (string) $t['sub'], 'email' => strtolower((string) $t['email']), 'name' => (string) ($t['name'] ?? ''), 'picture' => (string) ($t['picture'] ?? '')];
    }
}
