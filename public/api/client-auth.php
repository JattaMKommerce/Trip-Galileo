<?php
/**
 * Customer sign-in for the website and the app.
 *
 * Most actions are passed on to the existing client-portal backend (the old site's
 * /ajax/client-auth.php → the CRM), with the session cookie both ways, so the customer stays on the
 * new website. On top of that, this file adds:
 *
 *  - the human check (secure.php) on every request that sends an OTP, creates an account, checks a
 *    password or sends a reset code: {"human": {salt, bits, expires, sig, nonce}};
 *  - limits per visitor, per mobile number and per email, so codes and passwords cannot be guessed
 *    or sprayed (a locked email waits 15 minutes);
 *  - stronger passwords for new accounts (8+ characters with a letter and a number);
 *  - Google sign-in ("google": a Google ID token, checked with Google; one account per email);
 *  - Microsoft and Apple sign-in ("social": their ID token, checked here against their public keys);
 *  - "stay signed in": after any sign-in, a 180-day token in an HttpOnly cookie (only its hash is
 *    kept, in the CRM); a later visit with an expired session signs the customer back in;
 *  - "set_mobile": the mobile number for an account made with Google (one account per number);
 *  - "config": what the sign-in screens need (the Google client ID).
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';
require_once __DIR__ . '/crm-link.php';
require_once __DIR__ . '/secure.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('Referrer-Policy: same-origin');

$UPSTREAM = getenv('CLIENT_AUTH_UPSTREAM') ?: 'https://tripgalileo.com/ajax/client-auth.php';
// passed on to the old backend (only what the website uses and the CRM supports)
$FORWARD = ['session', 'request_otp', 'verify_otp', 'email_login', 'signup_password', 'forgot_password',
            'reset_password', 'profile', 'update_profile', 'bookings', 'logout'];
// answered here
$LOCAL = ['config', 'challenge', 'google', 'social', 'set_mobile'];
// a successful one of these signs the customer in
$SIGN_IN = ['verify_otp', 'email_login', 'signup_password', 'reset_password'];

function tgca_out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function tgca_slow(): void
{
    tgca_out(429, ['status' => 'error', 'message' => 'Too many attempts. Please wait a few minutes and try again.', 'rate_limited' => true]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST')
    tgca_out(405, ['status' => 'error', 'message' => 'POST required']);
$raw = (string) file_get_contents('php://input', false, null, 0, 65537);
if (strlen($raw) > 65536)
    tgca_out(413, ['status' => 'error', 'message' => 'Request too large']);
$in = json_decode($raw, true);
$action = is_array($in) ? (string) ($in['action'] ?? '') : '';
if (!in_array($action, $FORWARD, true) && !in_array($action, $LOCAL, true))
    tgca_out(400, ['status' => 'error', 'message' => 'Invalid request']);

$ip = tg_client_ip();
if (!tgs_rate("auth-ip:$ip", 300, 600))
    tgca_slow();

$email = strtolower(trim((string) ($in['email'] ?? '')));
$mobile = preg_replace('/\D+/', '', (string) ($in['mobile'] ?? '')) ?? '';
$ua = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 190);
$installId = preg_replace('/[^A-Za-z0-9\-]/', '', (string) ($in['install_id'] ?? '')) ?? '';
unset($in['install_id']);

/** after any sign-in: the "stay signed in" token for this browser or phone */
function tgca_remember(int $clientId, string $method, string $installId, string $ua): void
{
    if ($clientId <= 0)
        return;
    [$code, $r] = tg_crm_app('remember_issue', ['client_id' => $clientId, 'install_id' => $installId, 'device' => $ua, 'method' => $method]);
    if ($code === 200 && is_array($r) && !empty($r['token']))
        tgs_remember_set((string) $r['token'], (int) ($r['days'] ?? 180));
}

/* ---- answered here --------------------------------------------------------------------------- */

if ($action === 'config') {
    $ids = tgs_google_client_ids();
    tgca_out(200, ['status' => 'success', 'google_client_id' => $ids[0] ?? '',
        'microsoft_client_id' => tgs_social_client_id('microsoft'), 'apple_client_id' => tgs_social_client_id('apple'), 'human_check' => true]);
}

if ($action === 'challenge') {
    if (!tgs_rate("hc-ip:$ip", 60, 600))
        tgca_slow();
    tgca_out(200, ['status' => 'success'] + tgs_hc_issue());
}

if ($action === 'google' || $action === 'social') {
    if (!tgs_rate("google-ip:$ip", 20, 600))
        tgca_slow();
    if ($action === 'google') {
        $provider = 'google';
        $g = tgs_google_verify((string) ($in['credential'] ?? ''));
        $why = '';
    } else {
        $provider = (string) ($in['provider'] ?? '');
        if (!in_array($provider, ['microsoft', 'apple'], true))
            tgca_out(400, ['status' => 'error', 'message' => 'Invalid request']);
        [$g, $why] = tgs_social_verify($provider, (string) ($in['credential'] ?? ''), (string) ($in['nonce'] ?? ''));
        // Apple gives the name to the browser, and only the first time
        if ($g && $g['name'] === '' && is_string($in['name'] ?? null))
            $g['name'] = trim(mb_substr(preg_replace('/[^\p{L}\p{M}\p{N} .\'\-]+/u', '', $in['name']) ?? '', 0, 120));
    }
    if (!$g && $why === 'email')
        tgca_out(403, ['status' => 'error', 'message' => 'Your ' . ucfirst($provider) . ' account did not share a confirmed email address. Please sign in with your mobile number or email instead.']);
    if (!$g)
        tgca_out(401, ['status' => 'error', 'message' => ucfirst($provider) . ' sign-in could not be confirmed. Please try again.']);
    [$code, $r] = tg_crm_app($action, $provider === 'google' ? $g : ['provider' => $provider] + $g);
    if ($code !== 200 || !is_array($r) || ($r['status'] ?? '') !== 'success' || empty($r['client']['id']))
        tgca_out(502, ['status' => 'error', 'message' => (string) ($r['message'] ?? 'Sign-in is not available right now. Please try again shortly.')]);
    if (!tgs_session_open())
        tgca_out(500, ['status' => 'error', 'message' => 'Sign-in is not available right now. Please try again shortly.']);
    tgs_session_store($r['client'], (string) $r['token']);
    session_write_close();
    tgca_remember((int) $r['client']['id'], $provider, $installId, $ua);
    tgca_out(200, ['status' => 'success', 'authenticated' => true, 'client' => $r['client'], 'is_new' => !empty($r['is_new']), 'needs_mobile' => !empty($r['needs_mobile'])]);
}

if ($action === 'set_mobile') {
    if (!tgs_rate("setmobile-ip:$ip", 10, 600))
        tgca_slow();
    tgs_session_open();
    $cid = tgs_session_client_id();
    $token = (string) ($_SESSION['website_client_token'] ?? '');
    session_write_close();
    if ($cid <= 0)
        tgca_out(401, ['status' => 'error', 'message' => 'Please sign in again.', 'authenticated' => false]);
    $cc = preg_replace('/[^0-9+]/', '', (string) ($in['country_code'] ?? '+91')) ?: '+91';
    if (strlen($mobile) < 7 || strlen($mobile) > 15)
        tgca_out(400, ['status' => 'error', 'message' => 'Please enter a valid mobile number.']);
    [$code, $r] = tg_crm_app('set_mobile', ['client_id' => $cid, 'mobile' => $mobile, 'country_code' => $cc]);
    if ($code !== 200 || !is_array($r) || ($r['status'] ?? '') !== 'success' || empty($r['client']['id']))
        tgca_out($code === 409 ? 409 : 400, ['status' => 'error', 'message' => (string) ($r['message'] ?? 'Could not save your mobile number. Please try again.')]);
    tgs_session_open();
    tgs_session_store($r['client'], $token);
    session_write_close();
    tgca_out(200, ['status' => 'success', 'client' => $r['client']]);
}

/* ---- checks before passing a request on ------------------------------------------------------ */

if (in_array($action, ['request_otp', 'signup_password', 'email_login', 'forgot_password'], true)) {
    if (!tgs_hc_verify($in['human'] ?? null))
        tgca_out(400, ['status' => 'error', 'message' => 'Please complete the security check and try again.', 'human_failed' => true]);
}
unset($in['human']);

switch ($action) {
    case 'request_otp':
        if (!tgs_rate("otp-ip:$ip", 8, 600) || !tgs_rate("otp-ip-day:$ip", 40, 86400)
            || ($mobile !== '' && (!tgs_rate("otp-m:$mobile", 4, 600) || !tgs_rate("otp-m-day:$mobile", 15, 86400))))
            tgca_slow();
        break;
    case 'verify_otp':
        if (!tgs_rate("verify-ip:$ip", 25, 600))
            tgca_slow();
        break;
    case 'email_login':
        if (!tgs_rate("login-ip:$ip", 20, 600))
            tgca_slow();
        if ($email !== '' && tgs_rate_count("login-fail:$email", 900) >= 8)
            tgca_out(429, ['status' => 'error', 'message' => 'Too many wrong passwords for this email. Please wait 15 minutes, or sign in with a code instead.', 'rate_limited' => true]);
        break;
    case 'signup_password':
    case 'reset_password':
        if ($action === 'signup_password' ? !tgs_rate("signup-ip:$ip", 6, 3600) : !tgs_rate("reset-ip:$ip", 15, 600))
            tgca_slow();
        $pw = (string) ($in['password'] ?? '');
        if (strlen($pw) < 8 || !preg_match('/[A-Za-z]/', $pw) || !preg_match('/[0-9]/', $pw))
            tgca_out(400, ['status' => 'error', 'message' => 'Use at least 8 characters for your password, with letters and numbers.']);
        break;
    case 'forgot_password':
        if (!tgs_rate("forgot-ip:$ip", 6, 600) || ($email !== '' && !tgs_rate("forgot-e:$email", 3, 3600)))
            tgca_slow();
        break;
}

if ($action === 'logout') {
    $t = tgs_remember_get();
    if ($t !== '')
        tg_crm_app('remember_revoke', ['token' => $t], 5);
    tgs_remember_clear();
}

/* ---- pass it on ------------------------------------------------------------------------------ */

$respHeaders = [];
$ch = curl_init($UPSTREAM);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode($in, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => array_filter([
        'Content-Type: application/json; charset=utf-8',
        'Accept: application/json',
        !empty($_SERVER['HTTP_COOKIE']) ? 'Cookie: ' . $_SERVER['HTTP_COOKIE'] : null,
        'X-Forwarded-For: ' . $ip,
    ]),
    CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$respHeaders) {
        if (stripos($line, 'Set-Cookie:') === 0)
            $respHeaders[] = trim($line);
        return strlen($line);
    },
]);
$body = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE) ?: 502;
curl_close($ch);

if ($body === false)
    tgca_out(502, ['status' => 'error', 'message' => 'Login service is not available right now.']);

foreach ($respHeaders as $h) {
    // keep the cookie on this website's domain
    header(preg_replace('/;\s*domain=[^;]+/i', '', $h), false);
}
$api = json_decode((string) $body, true);

// signed in: also stay signed in on this phone or browser
if (is_array($api) && ($api['status'] ?? '') === 'success' && in_array($action, $SIGN_IN, true) && !empty($api['client']['id']))
    tgca_remember((int) $api['client']['id'], $action, $installId, $ua);

if ($action === 'email_login' && is_array($api) && ($api['status'] ?? '') !== 'success' && $email !== '')
    tgs_rate("login-fail:$email", 1000, 900);

// the session ended (closed browser, phone restarted, server tidy-up), but this device chose to stay signed in
if ($action === 'session' && is_array($api) && ($api['status'] ?? '') === 'success' && empty($api['authenticated'])) {
    $t = tgs_remember_get();
    if ($t !== '' && tgs_rate("remember-ip:$ip", 60, 600)) {
        [$rc, $r] = tg_crm_app('remember_check', ['token' => $t], 8);
        if ($rc === 200 && is_array($r) && ($r['status'] ?? '') === 'success' && !empty($r['client']['id'])) {
            // the session the old sign-in may have just started (its cookie is on its way to the browser)
            $sid = '';
            foreach ($respHeaders as $h)
                if (preg_match('/^Set-Cookie:\s*PHPSESSID=([^;]+)/i', $h, $m))
                    $sid = $m[1];
            if (tgs_session_open($sid)) {
                tgs_session_store($r['client'], (string) $r['token']);
                session_write_close();
                $api = ['status' => 'success', 'authenticated' => true, 'client' => $r['client']];
                $body = json_encode($api, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                $code = 200;
            }
        } elseif ($rc === 401) {
            tgs_remember_clear();
        }
    }
}

http_response_code((int) $code);
echo $body;
