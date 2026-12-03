<?php
/**
 * TripGalileo website → CRM proxy.
 *
 * The browser never sees the CRM API key. This file:
 *   - allows only read-only website endpoints + lead.create
 *   - blocks whatsapp.send / mail.send and every other CRM endpoint
 *   - caches read responses for a few minutes
 *   - rate-limits enquiries per IP and ignores obvious bots (honeypot field "website")
 *
 * Configure the key in ONE of these (never commit it):
 *   1. Environment variable CRM_API_KEY (cPanel → "Setup Node/PHP env" or .htaccess SetEnv)
 *   2. A file one level ABOVE public_html:  crm-config.php  →  <?php return ['api_key' => 'tbz_...'];
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

// The TripGalileo mobile app (mobile/, Capacitor) runs the site from the phone, so its requests come from
// these origins: Android https://localhost, iPhone capacitor://localhost.
const APP_ORIGINS = ['https://localhost', 'capacitor://localhost'];
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if (in_array($origin, APP_ORIGINS, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Max-Age: 86400');
    header('Vary: Origin');
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
}

const CACHE_SECONDS = 300;
const LEADS_PER_IP_PER_HOUR = 8;

$READ_ENDPOINTS = ['packages', 'package', 'website.settings', 'meta', 'agency.list'];
// Partner-agency marketplace: forwarded as POST; the CRM checks the signed agency token itself.
// Approving agencies/packages and payouts is NOT exposed here — admins do it inside the CRM.
$AGENCY_POST_ENDPOINTS = [
    'agency.signup', 'agency.login', 'agency.dashboard', 'agency.package.create', 'agency.package.update',
    'agency.package.toggle', 'agency.booking.update', 'agency.profile.update'
];
const AGENCY_AUTH_PER_IP_PER_HOUR = 20;
$READ_TABLES = [
    'website_content', 'website_destinations', 'website_themes', 'travel_themes', 'custom_destinations',
    'packages', 'package_days', 'package_services', 'package_options', 'package_terms', 'git_slots', 'package_slots'
];

function fail(int $code, string $msg) {
    http_response_code($code);
    echo json_encode(['status' => 'error', 'message' => $msg]);
    exit;
}

function api_key(): string {
    $k = getenv('CRM_API_KEY');
    if ($k) return $k;
    $file = dirname($_SERVER['DOCUMENT_ROOT']) . '/crm-config.php';
    if (is_file($file)) {
        $cfg = include $file;
        if (!empty($cfg['api_key'])) return $cfg['api_key'];
    }
    fail(500, 'CRM is not configured');
}

function crm_base(): string {
    // If the domain is moved to new hosting, point this at wherever the CRM API is still served.
    return getenv('CRM_BASE_URL') ?: 'https://tripgalileo.com/crm/api/';
}

function crm_request(string $method, array $query, ?array $body = null): array {
    $url = crm_base() . '?' . http_build_query($query);
    $ch = curl_init($url);
    $headers = ['X-CRM-API-Key: ' . api_key(), 'Accept: application/json'];
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
    ]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE) ?: 502;
    curl_close($ch);
    if ($res === false) fail(502, 'CRM unreachable');
    return [$code, $res];
}

$endpoint = $_GET['endpoint'] ?? '';

/** Simple per-IP, per-bucket hourly limit stored in the temp dir. */
function rate_limit(string $bucket, int $max) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
    $rl = sys_get_temp_dir() . '/tg_rl_' . $bucket . '_' . md5($ip);
    $hits = array_filter(is_file($rl) ? (array)json_decode(file_get_contents($rl), true) : [], fn($t) => $t > time() - 3600);
    if (count($hits) >= $max) fail(429, 'Too many attempts. Please try again later.');
    $hits[] = time();
    file_put_contents($rl, json_encode(array_values($hits)));
}

/* ---------------- Partner agencies ---------------- */
if (in_array($endpoint, $AGENCY_POST_ENDPOINTS, true)) {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST required');
    $raw = file_get_contents('php://input', false, null, 0, 200000);
    $in = json_decode($raw ?: '{}', true);
    if (!is_array($in)) fail(400, 'Invalid JSON');
    if ($endpoint === 'agency.signup' || $endpoint === 'agency.login') rate_limit('agency', AGENCY_AUTH_PER_IP_PER_HOUR);
    // Never let the browser say which agency it is: only a signed CRM token (payload.hmac) is accepted.
    unset($in['agency_id']);
    if ($endpoint !== 'agency.signup' && $endpoint !== 'agency.login') {
        if (!preg_match('/^[A-Za-z0-9_-]{10,}\.[a-f0-9]{64}$/', (string)($in['token'] ?? ''))) fail(401, 'Your partner session has expired. Please sign in again.');
    }
    [$code, $res] = crm_request('POST', ['endpoint' => $endpoint], $in);
    http_response_code($code);
    echo $res;
    exit;
}

/* ---------------- Enquiries ---------------- */
if ($endpoint === 'lead.create') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'POST required');
    $in = json_decode(file_get_contents('php://input'), true);
    if (!is_array($in)) fail(400, 'Invalid JSON');
    if (!empty($in['website'])) { echo json_encode(['status' => 'success']); exit; } // honeypot

    $name = trim((string)($in['name'] ?? ''));
    $mobile = preg_replace('/[^0-9+]/', '', (string)($in['mobile'] ?? ''));
    if ($name === '' || strlen(preg_replace('/\D/', '', $mobile)) < 10) fail(422, 'Name and a valid mobile number are required');

    // simple per-IP rate limit
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
    $rl = sys_get_temp_dir() . '/tg_rl_' . md5($ip);
    $hits = array_filter(is_file($rl) ? (array)json_decode(file_get_contents($rl), true) : [], fn($t) => $t > time() - 3600);
    if (count($hits) >= LEADS_PER_IP_PER_HOUR) fail(429, 'Too many enquiries. Please call or WhatsApp us.');
    $hits[] = time();
    file_put_contents($rl, json_encode(array_values($hits)));

    $allowed = [
        'name', 'mobile', 'email', 'from_destination', 'destination', 'travel_date', 'nights', 'adults', 'children', 'budget', 'message',
        'source', 'package_id', 'package_slug', 'package_title', 'page', 'utm_source', 'utm_medium', 'utm_campaign', 'gclid', 'fbclid'
    ];
    $body = [];
    foreach ($allowed as $k) if (isset($in[$k]) && $in[$k] !== '') $body[$k] = is_string($in[$k]) ? mb_substr(trim($in[$k]), 0, 2000) : $in[$k];
    $body['name'] = $name;
    $body['mobile'] = $mobile;

    [$code, $res] = crm_request('POST', ['endpoint' => 'lead.create'], $body);
    http_response_code($code);
    echo $res;
    exit;
}

/* ---------------- Read-only website data ---------------- */
if ($_SERVER['REQUEST_METHOD'] !== 'GET') fail(405, 'GET required');
$query = $_GET;
if ($endpoint === 'select') {
    if (!in_array($query['table'] ?? '', $READ_TABLES, true)) fail(403, 'Table not allowed');
} elseif (!in_array($endpoint, $READ_ENDPOINTS, true)) {
    fail(403, 'Endpoint not allowed');
}
$query['limit'] = min((int)($query['limit'] ?? 50), 200);

$cacheFile = sys_get_temp_dir() . '/tg_crm_' . md5(json_encode($query));
if (is_file($cacheFile) && filemtime($cacheFile) > time() - CACHE_SECONDS) {
    echo file_get_contents($cacheFile);
    exit;
}
[$code, $res] = crm_request('GET', $query);
if ($code === 200) file_put_contents($cacheFile, $res);
http_response_code($code);
echo $res;
