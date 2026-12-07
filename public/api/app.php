<?php
/**
 * The TripGalileo app reports here (the website ignores this file): each time it is opened, when
 * the customer signs in, and when they allow location. The details go to the CRM's "Mobile app"
 * page (crm/tg-app.php): every install, its phone, place, account and activity.
 *
 * POST JSON {install_id, event, app_version, platform, device:{maker, model, os, os_version, webview},
 *            language, timezone, screen, location_permission, location:{lat, lng, accuracy}}
 *
 * The signed-in customer is taken from this website's own session, never from the phone. When the
 * CRM cannot be reached the report waits in a queue (outside public_html) and is sent with a later
 * one, so no install is lost.
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';
require_once __DIR__ . '/crm-link.php';
require_once __DIR__ . '/secure.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function tgap_out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST')
    tgap_out(405, ['status' => 'error']);
$raw = (string) file_get_contents('php://input', false, null, 0, 8193);
if (strlen($raw) > 8192)
    tgap_out(413, ['status' => 'error']);
$in = json_decode($raw, true);
if (!is_array($in))
    tgap_out(400, ['status' => 'error']);

$id = preg_replace('/[^A-Za-z0-9\-]/', '', (string) ($in['install_id'] ?? '')) ?? '';
if (strlen($id) < 16 || strlen($id) > 64)
    tgap_out(400, ['status' => 'error']);
$ip = tg_client_ip();
if (!tgs_rate("app-ip:$ip", 120, 600) || !tgs_rate("app-id:$id", 30, 600))
    tgap_out(429, ['status' => 'error']);

$s = static fn($v, int $n): string => mb_substr(trim(is_scalar($v) ? (string) $v : ''), 0, $n);
$d = is_array($in['device'] ?? null) ? $in['device'] : [];
$ping = [
    'install_id' => $id,
    'event' => preg_replace('/[^a-z_]/', '', (string) ($in['event'] ?? 'open')) ?: 'open',
    'platform' => $s($in['platform'] ?? 'android', 20),
    'app_version' => $s($in['app_version'] ?? '', 20),
    'device' => ['maker' => $s($d['maker'] ?? '', 80), 'model' => $s($d['model'] ?? '', 120), 'os' => $s($d['os'] ?? '', 40),
                 'os_version' => $s($d['os_version'] ?? '', 40), 'webview' => $s($d['webview'] ?? '', 40)],
    'language' => $s($in['language'] ?? '', 20),
    'timezone' => $s($in['timezone'] ?? '', 60),
    'screen' => $s($in['screen'] ?? '', 20),
    'location_permission' => preg_replace('/[^a-z]/', '', (string) ($in['location_permission'] ?? '')) ?? '',
    'ip' => $ip,
    'at' => time(),
];
$loc = is_array($in['location'] ?? null) ? $in['location'] : null;
if ($loc && is_numeric($loc['lat'] ?? null) && is_numeric($loc['lng'] ?? null))
    $ping['location'] = ['lat' => (float) $loc['lat'], 'lng' => (float) $loc['lng'], 'accuracy' => is_numeric($loc['accuracy'] ?? null) ? (float) $loc['accuracy'] : null];

/* ---- send, or keep it for later -------------------------------------------------------------- */

/** sends one report; true when the CRM has it (or refused it for good) */
function tgap_send(array $ping): bool
{
    if (tg_crm_paused())
        return false;
    [$code] = tg_crm_app('ping', $ping, 8);
    return $code === 200 || $code === 400;
}

/** sends this report (or queues it) and answers the app; runs even if reading the session stops the script */
function tgap_finish(): void
{
    static $done = false;
    if ($done)
        return;
    $done = true;
    $ping = $GLOBALS['tgap_ping'];
    $queue = tgs_private_dir('app-queue');
    $sent = tgap_send($ping);
    if (!$sent) {
        // one file per install and event (a newer one replaces an older one that is still waiting)
        @file_put_contents($queue . '/' . sha1($ping['install_id'] . '|' . $ping['event']) . '.json', json_encode($ping, JSON_UNESCAPED_SLASHES), LOCK_EX);
    } else {
        // the CRM is reachable: send what waited, a few at a time
        $waiting = glob($queue . '/*.json') ?: [];
        sort($waiting);
        foreach (array_slice($waiting, 0, 10) as $f) {
            $p = json_decode((string) @file_get_contents($f), true);
            if (!is_array($p) || (int) ($p['at'] ?? 0) < time() - 30 * 86400 || tgap_send($p))
                @unlink($f);
            else
                break;
        }
    }
    if (!headers_sent()) {
        http_response_code(200);
        header('Content-Type: application/json; charset=utf-8');
    }
    while (ob_get_level() > 0)
        ob_end_clean();
    echo json_encode(['status' => 'success', 'queued' => !$sent]);
}

$GLOBALS['tgap_ping'] = $ping;
register_shutdown_function('tgap_finish');

// the customer signed in on this phone (the website's session; opening it loads the old site's settings)
if (!empty($_COOKIE)) {
    ob_start();
    if (tgs_session_open('', true)) {
        $cid = tgs_session_client_id();
        if ($cid > 0)
            $GLOBALS['tgap_ping']['client_id'] = $cid;
    }
    ob_end_clean();
}

tgap_finish();
