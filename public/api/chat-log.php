<?php
/**
 * Chat transcripts → the TripGalileo CRM.
 *
 * Every conversation with Hannah (public/hannah-ai/hannah.js) or Lexi (src/components/common/ContactDock.tsx)
 * is sent here when the visitor goes quiet or leaves, and becomes an enquiry in the CRM with the whole
 * conversation in its description:
 *   - the visitor shared a mobile number or email (in the chat, or Hannah captured it) → filed under
 *     that customer (the CRM matches existing customers by mobile, then email);
 *   - no contact details → filed under one customer, "Website chats (no contact details)", so the
 *     customer list does not fill up with blank entries.
 * A long conversation is sent in parts; each part is its own enquiry, marked "part 2", "part 3"…
 *
 * POST JSON { bot: "hannah"|"lexi", id: "<conversation id>", part: 1, page: "/explore",
 *             lead: { name, phone, email } (optional), turns: [ { who: "user"|"bot", text, at } ] }
 *   → { ok: true }   (also when the part was already received: sending twice is harmless)
 *
 * If the CRM cannot be reached, the transcript waits in a private folder outside the website and is
 * sent with a later request, so a CRM outage loses nothing.
 *
 * Hannah's turns may also carry:
 *   - "audio": n on a spoken question: its recording is in the CRM (api/hannah-audio.php), and the
 *     transcript links to it (crm/tg-hannah.php?a=play…, CRM staff only);
 *   - "unsure": true on a question Hannah could not fully answer.
 * After the visitor has had the reply, each question and the answer it got are added to "Hannah
 * learning" in the CRM, where staff approve answers for her (nothing is used until approved).
 *
 * Protection: same-site (or the TripGalileo app) only, POST + JSON only, size limits, a per-visitor
 * and a site-wide daily limit, and each conversation part is accepted once.
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';
require_once __DIR__ . '/crm-link.php';

const MAX_BODY = 64000;
const MAX_TURNS = 120;
const MAX_TEXT = 1500;
const PER_IP_HOUR = 40;
const PER_IP_DAY = 200;
const CRM_PAUSE = 120;                       // seconds without CRM calls after it was unreachable
const ALL_PER_DAY = 30000;                   // the most chat enquiries the CRM gets in one day
const ANON_NAME = 'Website chats (no contact details)';
const ANON_EMAIL = 'website-chats@tripgalileo.com';  // only groups the anonymous chats under one customer
const BOT_NAMES = ['hannah' => 'Hannah (AI assistant)', 'lexi' => 'Lexi (chat assistant)'];
// the TripGalileo mobile app runs the site from the phone: Android https://localhost, iPhone capacitor://localhost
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

/* ---- request checks ------------------------------------------------------------------------ */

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

$raw = (string) file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if (strlen($raw) > MAX_BODY)
    out(413, ['error' => 'too_large']);
$in = json_decode($raw, true);
if (!is_array($in))
    out(400, ['error' => 'bad_json']);

/* ---- private folder (outside public_html when possible) ------------------------------------ */

function data_dir(): string
{
    $root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    if ($root !== '') {
        $out = dirname($root) . '/.tripgalileo-chat-log';
        if ((is_dir($out) || @mkdir($out, 0750, true)) && is_writable($out))
            return $out;
    }
    $in = __DIR__ . '/.chat-log';
    if (!is_dir($in))
        @mkdir($in, 0750, true);
    if (!is_file($in . '/.htaccess'))
        @file_put_contents($in . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    return $in;
}

// one more hit on a counter (per hour and per day); false once either is over its limit
function count_hit(string $who, int $perHour, int $perDay): bool
{
    $dir = data_dir() . '/rl';
    if (!is_dir($dir))
        @mkdir($dir, 0750, true);
    $fh = @fopen($dir . '/' . sha1($who) . '.json', 'c+');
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

/* ---- the CRM (same key and address as api/crm.php) ------------------------------------------ */

function api_key(): string
{
    $k = getenv('CRM_API_KEY');
    if ($k)
        return $k;
    $file = dirname((string) $_SERVER['DOCUMENT_ROOT']) . '/crm-config.php';
    if (is_file($file)) {
        $cfg = include $file;
        if (!empty($cfg['api_key']))
            return (string) $cfg['api_key'];
    }
    return '';
}

function crm_base(): string
{
    return getenv('CRM_BASE_URL') ?: 'https://tripgalileo.com/crm/api/';
}

// true once the CRM has the enquiry
function crm_lead(array $lead): bool
{
    $key = api_key();
    if ($key === '')
        return false;
    $ch = curl_init(crm_base() . '?endpoint=lead.create');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($lead, JSON_UNESCAPED_UNICODE),
        CURLOPT_HTTPHEADER => ['X-CRM-API-Key: ' . $key, 'Accept: application/json', 'Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_TIMEOUT => 15,
    ]);
    $res = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = is_string($res) ? json_decode($res, true) : null;
    $ok = $code >= 200 && $code < 300 && is_array($json) && ($json['status'] ?? '') === 'success';
    if (!$ok && ($res === false || $code === 0 || $code >= 500))
        @touch(data_dir() . '/crm-down');   // unreachable or erroring: pause CRM calls for a while
    return $ok;
}

// After the CRM was unreachable, wait CRM_PAUSE seconds before calling it again. Meanwhile transcripts
// are only queued, so a CRM outage can never tie up the website's PHP workers with slow calls.
function crm_paused(): bool
{
    $f = data_dir() . '/crm-down';
    return is_file($f) && (int) @filemtime($f) > time() - CRM_PAUSE;
}

/* ---- the transcript ------------------------------------------------------------------------- */

function clean_text($s, int $max): string
{
    $s = trim(preg_replace('/\s+/u', ' ', strip_tags((string) $s)) ?? '');
    return mb_substr($s, 0, $max);
}

$bot = (string) ($in['bot'] ?? '');
if (!isset(BOT_NAMES[$bot]))
    out(400, ['error' => 'bad_bot']);
$id = (string) ($in['id'] ?? '');
if (!preg_match('/^[a-z0-9]{8,40}$/i', $id))
    out(400, ['error' => 'bad_id']);
$part = max(1, min(999, (int) ($in['part'] ?? 1)));
$page = clean_text($in['page'] ?? '', 200);

$turns = [];
foreach (array_slice(is_array($in['turns'] ?? null) ? $in['turns'] : [], 0, MAX_TURNS) as $t) {
    if (!is_array($t))
        continue;
    $text = clean_text($t['text'] ?? '', MAX_TEXT);
    if ($text === '')
        continue;
    $user = ($t['who'] ?? '') === 'user';
    $audio = $user ? (int) ($t['audio'] ?? 0) : 0;
    $turns[] = ['who' => $user ? 'user' : 'bot', 'text' => $text, 'at' => clean_text($t['at'] ?? '', 40),
        'audio' => $audio >= 1 && $audio <= 999 ? $audio : 0, 'unsure' => $user && !empty($t['unsure'])];
}
$userTurns = array_values(array_filter($turns, fn($t) => $t['who'] === 'user'));
if (!$userTurns)
    out(200, ['ok' => true, 'skipped' => 'no_visitor_message']);

// each part of a conversation is accepted once
$seenDir = data_dir() . '/seen/' . date('Ym');
if (!is_dir($seenDir))
    @mkdir($seenDir, 0750, true);
$seen = $seenDir . '/' . sha1($bot . '|' . $id . '|' . $part);
if (is_file($seen))
    out(200, ['ok' => true, 'duplicate' => true]);

if (!count_hit('ip|' . tg_client_ip(), PER_IP_HOUR, PER_IP_DAY))
    out(429, ['error' => 'rate_limited']);
if (!count_hit('all', PHP_INT_MAX, ALL_PER_DAY))
    out(503, ['error' => 'busy']);

// contact details: what Hannah captured, else anything the visitor typed
$lead = is_array($in['lead'] ?? null) ? $in['lead'] : [];
$name = clean_text($lead['name'] ?? '', 80);
$email = filter_var(trim((string) ($lead['email'] ?? '')), FILTER_VALIDATE_EMAIL) ?: '';
$mobile = preg_replace('/[^\d+]/', '', (string) ($lead['phone'] ?? ''));
$said = implode("\n", array_column($userTurns, 'text'));
if ($email === '' && preg_match('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', $said, $m))
    $email = filter_var($m[0], FILTER_VALIDATE_EMAIL) ?: '';
if (strlen(preg_replace('/\D/', '', $mobile)) < 10 && preg_match('/(?:\+?\d[\d\s-]{8,16}\d)/', $said, $m)) {
    $digits = preg_replace('/\D/', '', $m[0]);
    if (strlen($digits) >= 10 && strlen($digits) <= 13)
        $mobile = (substr(trim($m[0]), 0, 1) === '+' ? '+' : '') . $digits;
}
if (strlen(preg_replace('/\D/', '', $mobile)) < 10)
    $mobile = '';
$known = $mobile !== '' || $email !== '';

$who = BOT_NAMES[$bot];
$lines = [];
$lines[] = 'CHAT WITH ' . strtoupper($bot === 'hannah' ? 'Hannah' : 'Lexi') . ' on tripgalileo.com' . ($part > 1 ? ' (part ' . $part . ')' : '');
$lines[] = 'Page: ' . ($page !== '' ? $page : '/') . ' · Conversation ' . $id . ' · ' . count($userTurns) . ' visitor message(s)';
if (!$known)
    $lines[] = 'The visitor did not share a mobile number or email.';
$lines[] = '';
foreach ($turns as $t) {
    $time = preg_match('/T(\d{2}:\d{2})/', $t['at'], $tm) ? '[' . $tm[1] . ' UTC] ' : '';
    $voice = $t['audio'] ? '  [voice recording: ' . tg_crm_hannah_url() . '?a=play&c=' . strtolower($id) . '&n=' . $t['audio'] . ']' : '';
    $lines[] = $time . ($t['who'] === 'user' ? 'Visitor' : $who) . ': ' . $t['text'] . $voice;
}
$crmLead = [
    'name' => $name !== '' ? $name : ($known ? 'Website chat visitor' : ANON_NAME),
    'mobile' => $mobile,
    'email' => $known ? $email : ANON_EMAIL,
    'source' => $bot === 'hannah' ? 'Hannah chat' : 'Lexi chat',
    'page' => $page,
    'message' => mb_substr(implode("\n", $lines), 0, 20000),
];
if ($crmLead['mobile'] === '')
    unset($crmLead['mobile']);

// waiting transcripts (the CRM was down earlier) go first, a few per request
$spool = data_dir() . '/spool';
if (!is_dir($spool))
    @mkdir($spool, 0750, true);
if (!crm_paused()) {
    foreach (array_slice(glob($spool . '/*.json') ?: [], 0, 2) as $f) {
        $old = json_decode((string) @file_get_contents($f), true);
        if (!is_array($old) || filemtime($f) < time() - 30 * 86400) {
            @unlink($f);
            continue;
        }
        if (crm_lead($old)) {
            @unlink($f);
            continue;
        }
        if (crm_paused())
            break;              // the CRM is down again: leave the rest for later
        @unlink($f);            // the CRM refused this one, so it would never be accepted
    }
}

// now and then, forget which conversation parts were sent more than two months ago
if (mt_rand(1, 500) === 1) {
    $keep = [date('Ym'), date('Ym', strtotime('first day of last month'))];
    foreach (glob(data_dir() . '/seen/*', GLOB_ONLYDIR) ?: [] as $d) {
        if (in_array(basename($d), $keep, true))
            continue;
        array_map('unlink', glob($d . '/*') ?: []);
        @rmdir($d);
    }
}

// each question with the answer it got, for "Hannah learning" in the CRM
$pairs = [];
foreach ($turns as $i => $t) {
    if ($t['who'] !== 'user')
        continue;
    $answer = [];
    for ($j = $i + 1; $j < count($turns) && $turns[$j]['who'] === 'bot'; $j++)
        $answer[] = $turns[$j]['text'];
    $pairs[] = ['q' => $t['text'], 'a' => mb_substr(implode(' ', $answer), 0, 1500), 'unsure' => $t['unsure']];
}

// the visitor's browser gets its answer first; the learning list is filled in afterwards
function reply_then_learn(int $code, array $body, array $pairs): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body);
    if (function_exists('fastcgi_finish_request'))
        fastcgi_finish_request();
    elseif (function_exists('litespeed_finish_request'))
        litespeed_finish_request();
    if ($pairs && !crm_paused())
        tg_crm_hannah('collect', 'POST', json_encode(['pairs' => $pairs], JSON_UNESCAPED_UNICODE), 'application/json', [], 5);
    exit;
}

@touch($seen);
if (!crm_paused() && crm_lead($crmLead))
    reply_then_learn(200, ['ok' => true], $pairs);
@file_put_contents($spool . '/' . sha1($bot . '|' . $id . '|' . $part) . '.json', json_encode($crmLead, JSON_UNESCAPED_UNICODE));
reply_then_learn(202, ['ok' => true, 'queued' => true], $pairs);
