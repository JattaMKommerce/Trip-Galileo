<?php
/*
 * "Travel without typing": the visitor speaks in their own language; this turns the recording into text
 * (Groq Whisper, ~100 languages) and the planner then builds the trip in that language.
 *
 *   POST /api/voice.php   body: the audio recording (webm / ogg / mp4 / wav), at most 4 MB (about 1 minute)
 *   → {"text":"...","language":"hindi"}
 *
 * The recording is sent to the speech service and not stored. Same-site requests only, rate limited.
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';

const STT_MODEL = 'whisper-large-v3-turbo';
const PER_VISITOR = [6, 40];      // per minute, per day
const SITE_WIDE = [60, 3000];     // per minute, per day, all visitors together
const MAX_BYTES = 4 * 1024 * 1024;

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function fail(int $code, string $msg): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => $msg]);
    exit;
}

$host = strtolower((string) preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
$from = (string) ($_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? ''));
$fromHost = strtolower((string) parse_url($from, PHP_URL_HOST));
$local = ['localhost', '127.0.0.1'];
$fromApp = in_array((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), ['https://localhost', 'capacitor://localhost'], true);
$same = $fromApp || ($host !== '' && $fromHost !== '' && ($fromHost === $host || (in_array($host, $local, true) && in_array($fromHost, $local, true))));
if (!$same)
    fail(403, 'forbidden');
if (!empty($_SERVER['HTTP_ORIGIN'])) {
    header('Vary: Origin');
    header('Access-Control-Allow-Origin: ' . $_SERVER['HTTP_ORIGIN']);
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST')
    fail(405, 'method_not_allowed');

$type = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
if (!preg_match('#^audio/(webm|ogg|mp4|mpeg|wav|x-wav|aac|m4a|x-m4a)#', $type))
    fail(415, 'audio_only');
$audio = (string) file_get_contents('php://input', false, null, 0, MAX_BYTES + 1);
if (strlen($audio) < 800)
    fail(400, 'too_short');
if (strlen($audio) > MAX_BYTES)
    fail(413, 'too_long');

$key = groq_key();
if ($key === '')
    fail(503, 'not_configured');
if (!count_hit('voice|ALL', SITE_WIDE[0], SITE_WIDE[1]))
    fail(503, 'busy');
if (!count_hit('voice|' . tg_client_ip(), PER_VISITOR[0], PER_VISITOR[1]))
    fail(429, 'rate_limited');

$ext = ['webm' => 'webm', 'ogg' => 'ogg', 'mp4' => 'mp4', 'mpeg' => 'mp3', 'wav' => 'wav', 'x-wav' => 'wav', 'aac' => 'aac', 'm4a' => 'm4a', 'x-m4a' => 'm4a'];
preg_match('#^audio/([a-z0-9-]+)#', $type, $m);
$tmp = tempnam(sys_get_temp_dir(), 'tgv');
file_put_contents($tmp, $audio);
$ch = curl_init('https://api.groq.com/openai/v1/audio/transcriptions');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => [
        'file' => new CURLFile($tmp, 'audio/' . $m[1], 'speech.' . ($ext[$m[1]] ?? 'webm')),
        'model' => STT_MODEL,
        'response_format' => 'verbose_json',
        'temperature' => '0',
        'prompt' => 'A traveller describes the holiday they want: destination, days, dates, people, budget.',
    ],
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $key],
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT => 40,
]);
$res = curl_exec($ch);
$status = $res === false ? 0 : (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
@unlink($tmp);
if ($status !== 200)
    fail(502, 'stt_failed');
$d = json_decode((string) $res, true);
$text = trim(mb_substr(strip_tags((string) ($d['text'] ?? '')), 0, 800));
if ($text === '')
    fail(422, 'no_speech');

header('Content-Type: application/json; charset=utf-8');
echo json_encode(['text' => $text, 'language' => (string) ($d['language'] ?? '')], JSON_UNESCAPED_UNICODE);
exit;

/* ---- helpers ---- */

function groq_key(): string
{
    $env = getenv('GROQ_API_KEY');
    if (is_string($env) && $env !== '')
        return trim($env);
    $files = [];
    $home = (string) (getenv('HOME') ?: '');
    if ($home === '' && function_exists('posix_getpwuid') && function_exists('posix_geteuid'))
        $home = (string) (posix_getpwuid(posix_geteuid())['dir'] ?? '');
    if ($home !== '')
        $files[] = rtrim($home, '/') . '/tripgalileo-secrets.php';
    $root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    if ($root !== '')
        $files[] = dirname($root) . '/tripgalileo-secrets.php';
    foreach ($files as $f) {
        if (is_file($f)) {
            $s = require $f;
            if (is_array($s) && !empty($s['GROQ_API_KEY']))
                return trim((string) $s['GROQ_API_KEY']);
        }
    }
    return '';
}

function cache_dir(): string
{
    $root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    if ($root !== '') {
        $out = dirname($root) . '/.tripgalileo-hannah-cache';
        if ((is_dir($out) || @mkdir($out, 0750, true)) && is_writable($out))
            return $out;
    }
    $in = __DIR__ . '/.hannah-cache';
    if (!is_dir($in))
        @mkdir($in, 0750, true);
    if (!is_file($in . '/.htaccess'))
        @file_put_contents($in . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    return $in;
}

function count_hit(string $who, int $perMin, int $perDay): bool
{
    $dir = cache_dir() . '/rl';
    if (!is_dir($dir))
        @mkdir($dir, 0750, true);
    $fh = @fopen($dir . '/' . sha1('planner|' . $who) . '.json', 'c+');
    if (!$fh)
        return true;
    flock($fh, LOCK_EX);
    $d = json_decode((string) stream_get_contents($fh), true) ?: [];
    $min = (int) floor(time() / 60);
    $day = date('Ymd');
    if (($d['m'] ?? 0) !== $min) { $d['m'] = $min; $d['mc'] = 0; }
    if (($d['d'] ?? '') !== $day) { $d['d'] = $day; $d['dc'] = 0; }
    $d['mc']++;
    $d['dc']++;
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($d));
    flock($fh, LOCK_UN);
    fclose($fh);
    return !($d['mc'] > $perMin || $d['dc'] > $perDay);
}
