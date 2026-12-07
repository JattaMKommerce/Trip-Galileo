<?php
/**
 * The weather right now at a destination, for the globe on /explore.
 *
 *   GET /api/weather.php?lat=15.9&lon=100.9
 *
 * Data: MET Norway's Locationforecast (https://api.met.no, free, commercial use allowed, CC BY 4.0;
 * the page credits it). Their terms ask for an identifying User-Agent and for caching, so each place
 * (rounded to 0.1°) is fetched at most once every 30 minutes and every visitor gets the cached copy.
 * Nothing about the visitor is sent to MET Norway.
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
// The TripGalileo mobile app (mobile/, Capacitor) runs the site from the phone: Android https://localhost,
// iPhone capacitor://localhost. Let the app read the weather too.
if (in_array((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), ['https://localhost', 'capacitor://localhost'], true)) {
    header('Access-Control-Allow-Origin: ' . $_SERVER['HTTP_ORIGIN']);
    header('Vary: Origin');
}

const CACHE_SECONDS = 1800;
const PER_IP_PER_HOUR = 300;
const UA = 'TripGalileo/1.0 https://tripgalileo.com';

function out(int $code, array $body): void
{
    http_response_code($code);
    header('Cache-Control: ' . ($code === 200 ? 'public, max-age=900' : 'no-store'));
    echo json_encode($body);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') out(405, ['error' => 'method']);
$lat = filter_input(INPUT_GET, 'lat', FILTER_VALIDATE_FLOAT);
$lon = filter_input(INPUT_GET, 'lon', FILTER_VALIDATE_FLOAT);
if ($lat === false || $lat === null || $lon === false || $lon === null || abs($lat) > 85 || abs($lon) > 180) out(400, ['error' => 'lat/lon']);
$lat = round($lat, 1);
$lon = round($lon, 1);

$cache = sys_get_temp_dir() . '/tg_wx_' . md5("$lat,$lon") . '.json';
if (is_file($cache) && filemtime($cache) > time() - CACHE_SECONDS) {
    echo file_get_contents($cache);
    exit;
}

// a per-visitor limit, only for places that are not cached yet
$rl = sys_get_temp_dir() . '/tg_rl_wx_' . md5(tg_client_ip());
$hits = is_file($rl) && filemtime($rl) > time() - 3600 ? (int) file_get_contents($rl) : 0;
if ($hits >= PER_IP_PER_HOUR) out(429, ['error' => 'rate_limited']);
file_put_contents($rl, (string) ($hits + 1));

function fetch(string $url): ?string
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_USERAGENT => UA, CURLOPT_HTTPHEADER => ['Accept: application/json'], CURLOPT_ENCODING => ''
        ]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return $code === 200 && is_string($body) ? $body : null;
    }
    $ctx = stream_context_create(['http' => ['timeout' => 8, 'header' => "User-Agent: " . UA . "\r\nAccept: application/json\r\n"]]);
    $body = @file_get_contents($url, false, $ctx);
    return is_string($body) ? $body : null;
}

$raw = fetch("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=$lat&lon=$lon");
$data = $raw ? json_decode($raw, true) : null;
$series = $data['properties']['timeseries'] ?? null;
if (!is_array($series) || !$series) {
    // MET Norway is down or slow: an old copy is better than nothing
    if (is_file($cache)) { echo file_get_contents($cache); exit; }
    out(502, ['error' => 'unavailable']);
}

$point = function (array $t): array {
    $i = $t['data']['instant']['details'] ?? [];
    $n1 = $t['data']['next_1_hours'] ?? null;
    $n6 = $t['data']['next_6_hours'] ?? null;
    return [
        'time' => $t['time'] ?? null,
        'temp' => isset($i['air_temperature']) ? round((float) $i['air_temperature']) : null,
        'wind' => isset($i['wind_speed']) ? round((float) $i['wind_speed'] * 3.6) : null,          // km/h
        'humidity' => isset($i['relative_humidity']) ? round((float) $i['relative_humidity']) : null,
        'cloud' => isset($i['cloud_area_fraction']) ? round((float) $i['cloud_area_fraction']) : null,
        'symbol' => $n1['summary']['symbol_code'] ?? $n6['summary']['symbol_code'] ?? null,
        'rain' => $n1['details']['precipitation_amount'] ?? $n6['details']['precipitation_amount'] ?? null
    ];
};

// now, then every 6 hours for the next two days
$now = $point($series[0]);
$next = [];
$start = strtotime((string) $series[0]['time']);
foreach ($series as $t) {
    $at = strtotime((string) $t['time']);
    if ($at <= $start || $at > $start + 48 * 3600 || intdiv($at - $start, 3600) % 6 !== 0) continue;
    $next[] = $point($t);
}

$body = json_encode(['lat' => $lat, 'lon' => $lon, 'now' => $now, 'next' => $next, 'source' => 'MET Norway', 'fetched' => gmdate('c')]);
file_put_contents($cache, $body, LOCK_EX);
echo $body;
