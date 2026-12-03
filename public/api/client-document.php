<?php
/**
 * Relays a signed-in customer's document (invoice / itinerary / ticket / voucher) from the
 * client-portal backend, passing their session cookie. Only GET with a ?doc= token is allowed.
 */
$UPSTREAM = getenv('CLIENT_DOCUMENT_UPSTREAM') ?: 'https://tripgalileo.com/client-document.php';
$doc = $_GET['doc'] ?? '';
if ($_SERVER['REQUEST_METHOD'] !== 'GET' || !preg_match('/^[A-Za-z0-9_\-%]{4,200}$/', $doc)) {
    http_response_code(400);
    exit('Invalid document link');
}
$headers = [];
$ch = curl_init($UPSTREAM . '?doc=' . rawurlencode(rawurldecode($doc)));
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 60,
    CURLOPT_HTTPHEADER => !empty($_SERVER['HTTP_COOKIE']) ? ['Cookie: ' . $_SERVER['HTTP_COOKIE']] : [],
    CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$headers) {
        if (preg_match('/^(Content-Type|Content-Disposition|Content-Length):/i', $line)) $headers[] = trim($line);
        return strlen($line);
    },
]);
$body = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE) ?: 502;
curl_close($ch);
if ($body === false) { http_response_code(502); exit('Document service unavailable'); }
foreach ($headers as $h) header($h);
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
http_response_code($code);
echo $body;
