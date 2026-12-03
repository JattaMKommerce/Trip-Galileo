<?php
/**
 * Customer login relay: forwards the website's Sign-in popup to the existing client-portal backend
 * (the old site's /ajax/client-auth.php), passing the session cookie both ways so the customer
 * stays on the new website.
 *
 * If the new site is hosted on the same server as the old one and /ajax/client-auth.php still exists,
 * you can instead build with VITE_CLIENT_AUTH_URL=/ajax/client-auth.php and skip this file.
 */
require_once __DIR__ . '/client-ip.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$UPSTREAM = getenv('CLIENT_AUTH_UPSTREAM') ?: 'https://tripgalileo.com/ajax/client-auth.php';
// only what the website uses and the CRM supports (quotation approval, travellers, document uploads,
// receipts, reviews and sandbox payments are not offered: the CRM has no endpoints for them)
$ALLOWED = ['session', 'request_otp', 'verify_otp', 'email_login', 'signup_password', 'forgot_password',
            'reset_password', 'profile', 'update_profile', 'bookings', 'logout'];

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'POST required']);
    exit;
}
$raw = file_get_contents('php://input');
$in = json_decode($raw, true);
if (!is_array($in) || !in_array($in['action'] ?? '', $ALLOWED, true)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid request']);
    exit;
}

$respHeaders = [];
$ch = curl_init($UPSTREAM);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => $raw,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => array_filter([
        'Content-Type: application/json; charset=utf-8',
        'Accept: application/json',
        !empty($_SERVER['HTTP_COOKIE']) ? 'Cookie: ' . $_SERVER['HTTP_COOKIE'] : null,
        'X-Forwarded-For: ' . tg_client_ip(),
    ]),
    CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$respHeaders) {
        if (stripos($line, 'Set-Cookie:') === 0) $respHeaders[] = trim($line);
        return strlen($line);
    },
]);
$body = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE) ?: 502;
curl_close($ch);

if ($body === false) {
    http_response_code(502);
    echo json_encode(['status' => 'error', 'message' => 'Login service is not available right now.']);
    exit;
}
foreach ($respHeaders as $h) {
    // keep the cookie on this website's domain
    header(preg_replace('/;\s*domain=[^;]+/i', '', $h), false);
}
http_response_code($code);
echo $body;
