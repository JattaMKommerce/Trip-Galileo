<?php
/*
 * Exchange rates for showing prices in the visitor's currency (TripGalileo). Plain PHP on Hostinger.
 *   GET /api/fx.php → {"base":"INR","rates":{"USD":0.0118,...},"updated":"2026-12-22"}
 * Rates come from open.er-api.com once every 12 hours and are cached on the server, so visitors never
 * call the rate service themselves. Prices are charged in INR; other currencies are shown "≈" for reference.
 */
declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=3600');

$root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
$dir = $root !== '' ? dirname($root) . '/.tripgalileo-hannah-cache' : __DIR__ . '/.hannah-cache';
if (!is_dir($dir))
    @mkdir($dir, 0750, true);
$file = $dir . '/fx-inr.json';

$cached = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
if (is_array($cached) && !empty($cached['rates']) && (time() - (int) ($cached['fetched'] ?? 0)) < 12 * 3600) {
    echo json_encode(['base' => 'INR', 'rates' => $cached['rates'], 'updated' => $cached['updated'] ?? '']);
    exit;
}

$ch = curl_init('https://open.er-api.com/v6/latest/INR');
curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8]);
$body = curl_exec($ch);
$ok = $body !== false && (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE) === 200;
$d = $ok ? json_decode((string) $body, true) : null;

if (is_array($d) && ($d['result'] ?? '') === 'success' && !empty($d['rates']) && is_array($d['rates'])) {
    $rates = [];
    foreach ($d['rates'] as $code => $rate) {
        if (preg_match('/^[A-Z]{3}$/', (string) $code) && is_numeric($rate) && $rate > 0)
            $rates[$code] = (float) $rate;
    }
    $updated = gmdate('Y-m-d', (int) ($d['time_last_update_unix'] ?? time()));
    @file_put_contents($file, json_encode(['rates' => $rates, 'updated' => $updated, 'fetched' => time()]), LOCK_EX);
    echo json_encode(['base' => 'INR', 'rates' => $rates, 'updated' => $updated]);
    exit;
}

// rate service down: the last copy we have, however old, or INR only
if (is_array($cached) && !empty($cached['rates'])) {
    echo json_encode(['base' => 'INR', 'rates' => $cached['rates'], 'updated' => $cached['updated'] ?? '', 'stale' => true]);
    exit;
}
http_response_code(503);
echo json_encode(['base' => 'INR', 'rates' => ['INR' => 1], 'error' => 'rates_unavailable']);
