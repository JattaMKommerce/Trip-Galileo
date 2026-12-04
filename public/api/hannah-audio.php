<?php
/**
 * A visitor's spoken question to Hannah → stored in the CRM (crm/tg-hannah.php).
 *
 * POST /api/hannah-audio.php?c=<conversation id>&n=<question number>
 *      Content-Type: audio/webm | audio/ogg | audio/mp4, body = the recording
 *   → { ok: true }
 *
 * Nothing is kept on the website: the recording goes straight to the CRM, and if the CRM cannot take
 * it, it is dropped (what the visitor said is still in the chat transcript as text).
 * The chat transcript links to it: crm/tg-hannah.php?a=play&c=…&n=… (CRM staff only).
 *
 * Protection: same-site (or the TripGalileo app) only, POST only, recordings up to 1 MB that really are
 * audio, and per-visitor and site-wide daily limits.
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';
require_once __DIR__ . '/crm-link.php';

const MAX_AUDIO = 1048576;
const PER_IP_HOUR = 60;
const PER_IP_DAY = 300;
const ALL_PER_DAY = 20000;                  // recordings from all visitors together in one day
const TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4'];
const APP_ORIGINS = ['https://localhost', 'capacitor://localhost'];

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function out(int $code, array $body): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body);
    exit;
}

$host = strtolower((string) preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$from = $origin !== '' ? $origin : (string) ($_SERVER['HTTP_REFERER'] ?? '');
$fromHost = strtolower((string) parse_url($from, PHP_URL_HOST));
$local = ['localhost', '127.0.0.1'];
$fromApp = in_array($origin, APP_ORIGINS, true);
$sameHost = $fromApp || ($host !== '' && $fromHost !== '' && ($fromHost === $host || (in_array($host, $local, true) && in_array($fromHost, $local, true))));
if (!$sameHost)
    out(403, ['error' => 'forbidden']);
if ($fromApp) {
    header('Vary: Origin');
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST')
    out(405, ['error' => 'method_not_allowed']);

$c = strtolower((string) ($_GET['c'] ?? ''));
$n = (int) ($_GET['n'] ?? 0);
if (!preg_match('/^[a-z0-9]{8,40}$/', $c) || $n < 1 || $n > 999)
    out(400, ['error' => 'bad_id']);
$type = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
if (!in_array($type, TYPES, true))
    out(415, ['error' => 'not_audio']);
$len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($len > MAX_AUDIO)
    out(413, ['error' => 'too_large']);
$body = (string) file_get_contents('php://input', false, null, 0, MAX_AUDIO + 1);
if (strlen($body) > MAX_AUDIO)
    out(413, ['error' => 'too_large']);
$real = $type === 'audio/mp4' ? substr($body, 4, 4) === 'ftyp'
    : strncmp($body, $type === 'audio/ogg' ? 'OggS' : "\x1A\x45\xDF\xA3", 4) === 0;
if (strlen($body) < 500 || !$real)
    out(415, ['error' => 'not_audio']);

/* ---- limits ---------------------------------------------------------------------------------- */

function private_dir(): string
{
    $root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    if ($root !== '') {
        $out = dirname($root) . '/.tripgalileo-hannah-audio';
        if ((is_dir($out) || @mkdir($out, 0750, true)) && is_writable($out))
            return $out;
    }
    $in = __DIR__ . '/.hannah-audio';
    if (!is_dir($in))
        @mkdir($in, 0750, true);
    if (!is_file($in . '/.htaccess'))
        @file_put_contents($in . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    return $in;
}

function count_hit(string $who, int $perHour, int $perDay): bool
{
    $fh = @fopen(private_dir() . '/' . sha1($who) . '.json', 'c+');
    if (!$fh)
        return true;
    flock($fh, LOCK_EX);
    $d = json_decode((string) stream_get_contents($fh), true) ?: [];
    $hour = date('YmdH');
    $day = date('Ymd');
    if (($d['h'] ?? '') !== $hour) { $d['h'] = $hour; $d['hc'] = 0; }
    if (($d['d'] ?? '') !== $day) { $d['d'] = $day; $d['dc'] = 0; }
    $d['hc']++;
    $d['dc']++;
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($d));
    flock($fh, LOCK_UN);
    fclose($fh);
    return $d['hc'] <= $perHour && $d['dc'] <= $perDay;
}

if (!count_hit('ip|' . tg_client_ip(), PER_IP_HOUR, PER_IP_DAY))
    out(429, ['error' => 'rate_limited']);
if (!count_hit('all', PHP_INT_MAX, ALL_PER_DAY))
    out(503, ['error' => 'busy']);
if (tg_crm_paused())
    out(503, ['error' => 'crm_unavailable']);

/* ---- to the CRM ------------------------------------------------------------------------------ */

[$code, $res] = tg_crm_hannah('audio', 'POST', $body, $type, ['c' => $c, 'n' => $n], 20);
if ($code === 200 && ($res['status'] ?? '') === 'success')
    out(200, ['ok' => true]);
out($code >= 400 && $code < 500 ? 422 : 503, ['error' => 'not_saved']);
