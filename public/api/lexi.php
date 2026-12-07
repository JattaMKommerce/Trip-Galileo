<?php
/**
 * Lexi, TripGalileo's chat assistant: a small server-side bridge to TripGalileo's trained bot on iamkratu.ai.
 *
 * The browser POSTs JSON { message, session } from the floating chat (src/components/common/ContactDock.tsx).
 * We pass it to Kratu from this server and return { text } or { fallback: true }.
 *
 * Every reply is cleaned before it reaches a visitor:
 *  - any other brand name configured in the Kratu account is replaced with "TripGalileo";
 *  - phone numbers and email addresses are taken out (TripGalileo hasn't confirmed which to publish);
 *  - the welcome line is not repeated (the chat window already shows it).
 * Kratu's error or "busy" replies return 502, and the chat falls back to its backup assistant.
 *
 * Protection: same-site requests only, POST + JSON only, size limits, and per-visitor rate limits.
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';

const KRATU_URL = 'https://iamkratu.ai/customer-chat/?key=9a23bf7d8e0d1eac024ca2d5231e9c75'; // TripGalileo bot, public embed key
const MAX_MESSAGE = 1000;
const LIMIT_PER_MIN = 12;
const LIMIT_PER_DAY = 250;
const OTHER_BRANDS = '/\bnexora\b/i';  // the Kratu account's other bot name; never shown on TripGalileo

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function out(int $code, array $body): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

/* ---- request checks ------------------------------------------------------------------------ */

$host = strtolower((string) preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
$from = (string) ($_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? ''));
$fromHost = strtolower((string) parse_url($from, PHP_URL_HOST));
$local = ['localhost', '127.0.0.1'];
// The TripGalileo mobile app (mobile/, Capacitor) runs the site from the phone, so its requests come from
// these origins: Android https://localhost, iPhone capacitor://localhost.
const APP_ORIGINS = ['https://localhost', 'capacitor://localhost'];
$fromApp = in_array((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), APP_ORIGINS, true);
$sameHost = $fromApp || ($host !== '' && $fromHost !== '' && ($fromHost === $host || (in_array($host, $local, true) && in_array($fromHost, $local, true))));
if (!$sameHost)
    out(403, ['error' => 'forbidden']);
if ($fromApp) {
    header('Vary: Origin');
    header('Access-Control-Allow-Origin: ' . $_SERVER['HTTP_ORIGIN']);
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST')
    out(405, ['error' => 'method_not_allowed']);

$req = json_decode((string) file_get_contents('php://input', false, null, 0, 8000), true);
if (!is_array($req))
    out(400, ['error' => 'bad_json']);
$message = trim((string) ($req['message'] ?? ''));
$session = (string) ($req['session'] ?? '');
if ($message === '' || mb_strlen($message) > MAX_MESSAGE)
    out(400, ['error' => 'bad_message']);
if (!preg_match('/^[A-Za-z0-9]{12,40}$/', $session))
    out(400, ['error' => 'bad_session']);

rate_limit();

/* ---- ask Kratu ---------------------------------------------------------------------------- */

$ch = curl_init(KRATU_URL);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => http_build_query([
        'action' => 'send_chat',
        'session_id' => 'tg_' . $session,
        'message' => $message,
        'user_name' => '',
        'user_phone' => '',
    ]),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => 50,
    CURLOPT_HTTPHEADER => ['Accept: application/json'],
]);
$body = (string) curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$j = json_decode($body, true);
$reply = is_array($j) && !empty($j['success']) ? trim((string) ($j['reply'] ?? '')) : '';
// Kratu's error and "busy, leave your contact details" replies: the site's backup assistant answers instead
if ($status !== 200 || $reply === '' || preg_match('/System Configuration Error|temporarily unavailable|Invalid widget key|assisting many customers|leave your contact details/i', $reply))
    out(502, ['error' => 'assistant_unavailable']);

out(200, ['text' => clean($reply)]);

/* ---- helpers ------------------------------------------------------------------------------ */

function clean(string $s): string
{
    $s = (string) preg_replace([OTHER_BRANDS, '/\bTrip\s?galileo\b/i'], 'TripGalileo', $s);
    $s = (string) preg_replace('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', 'the Enquiry form on tripgalileo.com', $s);
    // phone numbers: 10 or more digits written together (prices like 1,24,000 and dates are left alone)
    $s = (string) preg_replace_callback('/\+?\d[\d\s().-]{8,}\d/', static function (array $m): string {
        return strlen((string) preg_replace('/\D/', '', $m[0])) >= 10 ? 'the Enquiry form on tripgalileo.com' : $m[0];
    }, $s);
    // the chat window already greets; drop a repeated "Hi! Welcome to TripGalileo… I'm Lexi." opening
    $rest = trim((string) preg_replace('/^\s*(Hi|Hello)!?\s*Welcome to TripGalileo[^\n.!]*[.!]?\s*(👋\s*)?(I.m Lexi[^\n.!]*[.!]?)?\s*/u', '', $s, 1));
    if ($rest !== '')
        $s = $rest;
    return trim(strip_tags($s));
}

function rate_limit(): void
{
    $root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    $dir = ($root !== '' ? dirname($root) : sys_get_temp_dir()) . '/.tripgalileo-hannah-cache/rl';
    if (!is_dir($dir) && !@mkdir($dir, 0750, true))
        return;                 // never block visitors because the disk is unwritable
    $f = $dir . '/' . sha1(tg_client_ip() . '|lexi') . '.json';
    $fh = @fopen($f, 'c+');
    if (!$fh)
        return;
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
    if ($d['mc'] > LIMIT_PER_MIN || $d['dc'] > LIMIT_PER_DAY)
        out(429, ['error' => 'rate_limited']);
}
