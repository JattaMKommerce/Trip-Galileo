<?php
/*
 * A woman's voice for support calls in Indian languages (Sarvam Bulbul v3), where phones and laptops often have none.
 *
 *   POST /api/speak.php {"text":"...","lang":"kn"}  ->  audio/mpeg, or {"error":"..."} (the page then uses the device's voice)
 *   POST {"en":"<Hannah's English line>","lang":"es"} -> the recording of that line in her voice (404 when there is none)
 *   POST {"list":true}                                -> {"languages":["es",...]} that have recordings
 *
 * The recordings are put there by scripts/hannah/languages/install_all.py: <lang>/<sha1 of the English line>.mp3, outside
 * the website, so a new version of the site never removes them.
 *
 * Every sentence is bought once: the sound is kept outside the website and played again for everybody.
 * The key is SARVAM_API_KEY in ~/tripgalileo-secrets.php, never sent to the browser. Same-site requests only, with limits
 * on new sentences, so nobody can spend the credit.
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';

const VOICE = ['model' => 'bulbul:v3', 'speaker' => 'priya'];
const LANGS = ['kn' => 'kn-IN', 'hi' => 'hi-IN', 'ta' => 'ta-IN', 'te' => 'te-IN', 'ml' => 'ml-IN', 'mr' => 'mr-IN', 'bn' => 'bn-IN', 'gu' => 'gu-IN', 'pa' => 'pa-IN', 'or' => 'od-IN'];
const NEW_PER_VISITOR = [2500, 9000];     // letters of new sentences: per minute, per day
const NEW_SITE_WIDE = [9000, 60000];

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

$req = json_decode((string) file_get_contents('php://input', false, null, 0, 8192), true) ?: [];
$lang = (string) ($req['lang'] ?? '');
$recorded = dirname(rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/')) . '/.tripgalileo-hannah-voices';
if (!empty($req['list'])) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['languages' => array_map('basename', glob($recorded . '/*', GLOB_ONLYDIR) ?: [])]);
    exit;
}
if (isset($req['en'])) {
    $file = $recorded . '/' . $lang . '/' . sha1(trim((string) $req['en'])) . '.mp3';
    if (!preg_match('/^[a-z]{2,3}$/D', $lang) || !is_file($file))
        fail(404, 'no_recording');
    header('Content-Type: audio/mpeg');
    header('Content-Length: ' . filesize($file));
    readfile($file);
    exit;
}
$text = trim((string) preg_replace('/\s+/u', ' ', strip_tags((string) ($req['text'] ?? ''))));
if (!isset(LANGS[$lang]))
    fail(404, 'no_voice');
$letters = mb_strlen($text);
if ($letters < 1 || $letters > 900)
    fail(400, 'text');

$dir = cache_dir() . '/speak';
if (!is_dir($dir))
    @mkdir($dir, 0750, true);
$file = $dir . '/' . sha1(implode('|', VOICE) . "|$lang|$text") . '.mp3';
if (!is_file($file)) {
    $key = secret('SARVAM_API_KEY');
    if ($key === '')
        fail(404, 'no_voice');
    if (!count_hit(tg_client_ip(), NEW_PER_VISITOR[0], NEW_PER_VISITOR[1], $letters) || !count_hit('ALL', NEW_SITE_WIDE[0], NEW_SITE_WIDE[1], $letters))
        fail(429, 'busy');
    $ch = curl_init('https://api.sarvam.ai/text-to-speech');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode(['text' => $text, 'language_code' => LANGS[$lang], 'output_audio_codec' => 'mp3', 'speech_sample_rate' => 24000] + VOICE, JSON_UNESCAPED_UNICODE),
        CURLOPT_HTTPHEADER => ['api-subscription-key: ' . $key, 'Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 25,
    ]);
    $res = curl_exec($ch);
    $status = $res === false ? 0 : (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $sound = base64_decode((string) (json_decode((string) $res, true)['audios'][0] ?? ''), true);
    if ($status !== 200 || !$sound || strlen($sound) < 500) {
        error_log("speak.php: voice service answered $status");
        fail($status === 402 ? 402 : 502, $status === 402 ? 'no_credit' : 'voice_failed');
    }
    $new = $file . '.' . getmypid();
    if (@file_put_contents($new, $sound) !== strlen($sound) || !@rename($new, $file)) {
        @unlink($new);
        header('Content-Type: audio/mpeg');
        echo $sound;
        exit;
    }
}
header('Content-Type: audio/mpeg');
header('Content-Length: ' . filesize($file));
readfile($file);
exit;

/* ---- helpers ---- */

function secret(string $name): string
{
    $env = getenv($name);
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
            if (is_array($s) && !empty($s[$name]))
                return trim((string) $s[$name]);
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

function count_hit(string $who, int $perMin, int $perDay, int $n = 1): bool
{
    $dir = cache_dir() . '/rl';
    if (!is_dir($dir))
        @mkdir($dir, 0750, true);
    $fh = @fopen($dir . '/' . sha1('speak|' . $who) . '.json', 'c+');
    if (!$fh)
        return true;
    flock($fh, LOCK_EX);
    $d = json_decode((string) stream_get_contents($fh), true) ?: [];
    $min = (int) floor(time() / 60);
    $day = date('Ymd');
    if (($d['m'] ?? 0) !== $min) { $d['m'] = $min; $d['mc'] = 0; }
    if (($d['d'] ?? '') !== $day) { $d['d'] = $day; $d['dc'] = 0; }
    $d['mc'] += $n;
    $d['dc'] += $n;
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($d));
    flock($fh, LOCK_UN);
    fclose($fh);
    return !($d['mc'] > $perMin || $d['dc'] > $perDay);
}
