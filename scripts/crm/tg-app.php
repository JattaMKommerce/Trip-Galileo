<?php
/**
 * The TripGalileo mobile app inside the CRM: every install, its device, where it is used and who
 * signed in on it; plus the app's sign-in helpers (Google sign-in, "stay signed in").
 *
 * Copied to crm/tg-app.php by the website deploy (.github/workflows/deploy.yml). It uses the CRM's own
 * login, layout and database, and adds tables of its own (tg_app_installs, tg_app_days, tg_app_events,
 * tg_app_logins, tg_app_google). The "Mobile app" menu item is added by scripts/crm/tg-app-update.php.
 *
 * For CRM admins (logged in to the CRM):
 *   tg-app.php                  installs, active users, locations, customers; search, filters, map
 *   tg-app.php?id=<n>           one install: device, customer, location, activity
 *   tg-app.php?export=csv       the list as a spreadsheet
 *
 * For the website (needs the website's CRM API key in the X-CRM-API-Key header; JSON in and out):
 *   POST ?a=ping              the app opened / installed / shared its location / a customer signed in
 *   POST ?a=google            a Google account the website has already verified → the CRM customer
 *                             with that email (created if new); one customer per email and mobile
 *   POST ?a=social            the same for a Microsoft or Apple account (provider, sub, email, name)
 *   POST ?a=set_mobile        the mobile number for an account made with Google (refused when the
 *                             number already belongs to another customer: one account per number)
 *   POST ?a=remember_issue    "stay signed in" token for a customer (only its hash is stored)
 *   POST ?a=remember_check    token → the customer, if the token is valid
 *   POST ?a=remember_revoke   sign out on this device
 */

const TGA_TOKEN_DAYS = 180;          // "stay signed in" lasts this long without use
const TGA_MAX_BODY = 16384;
const TGA_EVENTS_KEEP_DAYS = 365;

$tgaAction = isset($_GET['a']) ? preg_replace('/[^a-z_]/', '', (string) $_GET['a']) : '';
$tgaApi = in_array($tgaAction, ['ping', 'google', 'social', 'set_mobile', 'remember_issue', 'remember_check', 'remember_revoke'], true);

include __DIR__ . '/inc.php';
if ($tgaApi)
    ini_set('display_errors', '0');

/* ---- helpers ------------------------------------------------------------------------------- */

function tga_db(): mysqli
{
    $c = function_exists('db') ? db() : null;
    if (!$c instanceof mysqli)
        tga_json(500, ['status' => 'error', 'message' => 'no database']);
    return $c;
}

/** prepared query → rows (select), true (other statements) or false */
function tga_q(string $sql, string $types = '', array $args = [])
{
    $st = tga_db()->prepare($sql);
    if (!$st)
        return false;
    if ($types !== '')
        $st->bind_param($types, ...$args);
    if (!$st->execute())
        return false;
    $res = $st->get_result();
    return $res === false ? true : $res->fetch_all(MYSQLI_ASSOC);
}

function tga_one(string $sql, string $types = '', array $args = []): array
{
    $r = tga_q($sql, $types, $args);
    return is_array($r) && $r ? $r[0] : [];
}

function tga_json(int $code, array $body): void
{
    while (ob_get_level())
        ob_end_clean();
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function tga_h($s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
}

function tga_str($v, int $max): string
{
    $s = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $v) ?? '');
    return mb_substr($s, 0, $max, 'UTF-8');
}

function tga_schema(): void
{
    static $done = false;
    if ($done)
        return;
    $done = true;
    $mark = sys_get_temp_dir() . '/tg-app-schema-v2-' . md5(__DIR__);
    if (is_file($mark))
        return;
    $db = tga_db();
    $ok = true;
    $ok = $db->query("CREATE TABLE IF NOT EXISTS tg_app_installs (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        install_id VARCHAR(64) NOT NULL,
        platform VARCHAR(20) NOT NULL DEFAULT '',
        app_version VARCHAR(20) NOT NULL DEFAULT '',
        device_maker VARCHAR(80) NOT NULL DEFAULT '',
        device_model VARCHAR(120) NOT NULL DEFAULT '',
        os_name VARCHAR(40) NOT NULL DEFAULT '',
        os_version VARCHAR(40) NOT NULL DEFAULT '',
        webview VARCHAR(40) NOT NULL DEFAULT '',
        language VARCHAR(20) NOT NULL DEFAULT '',
        timezone VARCHAR(60) NOT NULL DEFAULT '',
        screen VARCHAR(20) NOT NULL DEFAULT '',
        client_id INT UNSIGNED NULL,
        client_name VARCHAR(190) NOT NULL DEFAULT '',
        client_mobile VARCHAR(40) NOT NULL DEFAULT '',
        client_email VARCHAR(190) NOT NULL DEFAULT '',
        location_permission VARCHAR(20) NOT NULL DEFAULT '',
        lat DECIMAL(9,6) NULL, lng DECIMAL(9,6) NULL, accuracy_m INT NULL, location_at DATETIME NULL,
        city VARCHAR(120) NOT NULL DEFAULT '', region VARCHAR(120) NOT NULL DEFAULT '',
        country VARCHAR(80) NOT NULL DEFAULT '', country_code CHAR(2) NOT NULL DEFAULT '',
        ip VARCHAR(45) NOT NULL DEFAULT '',
        first_seen DATETIME NOT NULL, last_seen DATETIME NOT NULL,
        opens INT UNSIGNED NOT NULL DEFAULT 0,
        UNIQUE KEY install_id (install_id), KEY last_seen (last_seen), KEY client_id (client_id), KEY first_seen (first_seen)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci") && $ok;
    $ok = $db->query("CREATE TABLE IF NOT EXISTS tg_app_days (
        install_id VARCHAR(64) NOT NULL, day DATE NOT NULL, opens INT UNSIGNED NOT NULL DEFAULT 1,
        PRIMARY KEY (install_id, day), KEY day (day)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci") && $ok;
    $ok = $db->query("CREATE TABLE IF NOT EXISTS tg_app_events (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        install_id VARCHAR(64) NOT NULL, event VARCHAR(30) NOT NULL, detail VARCHAR(255) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL, KEY install_id (install_id), KEY created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci") && $ok;
    $ok = $db->query("CREATE TABLE IF NOT EXISTS tg_app_logins (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        client_id INT UNSIGNED NOT NULL, token_hash CHAR(64) NOT NULL,
        install_id VARCHAR(64) NOT NULL DEFAULT '', device VARCHAR(190) NOT NULL DEFAULT '', method VARCHAR(30) NOT NULL DEFAULT '',
        created_at DATETIME NOT NULL, last_used DATETIME NOT NULL, expires_at DATETIME NOT NULL, revoked TINYINT(1) NOT NULL DEFAULT 0,
        UNIQUE KEY token_hash (token_hash), KEY client_id (client_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci") && $ok;
    $ok = $db->query("CREATE TABLE IF NOT EXISTS tg_app_google (
        google_sub VARCHAR(64) NOT NULL PRIMARY KEY, client_id INT UNSIGNED NOT NULL,
        email VARCHAR(190) NOT NULL DEFAULT '', created_at DATETIME NOT NULL, last_login DATETIME NOT NULL,
        KEY client_id (client_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci") && $ok;
    $ok = $db->query("CREATE TABLE IF NOT EXISTS tg_app_social (
        provider VARCHAR(20) NOT NULL, sub VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, client_id INT UNSIGNED NOT NULL,
        email VARCHAR(190) NOT NULL DEFAULT '', created_at DATETIME NOT NULL, last_login DATETIME NOT NULL,
        PRIMARY KEY (provider, sub), KEY client_id (client_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci") && $ok;
    if ($ok)
        @touch($mark);
}

// the website's CRM API key, checked the same way as the CRM's own API (crm/api)
function tga_api_auth(): void
{
    $key = trim((string) ($_SERVER['HTTP_X_CRM_API_KEY'] ?? ''));
    if ($key === '')
        tga_json(401, ['status' => 'error', 'message' => 'API key missing']);
    $rows = tga_q('select id from crm_api_keys where key_hash=? and status=1 limit 1', 's', [hash('sha256', $key)]);
    if (!is_array($rows) || !$rows)
        tga_json(401, ['status' => 'error', 'message' => 'Invalid API key']);
}

function tga_body(): array
{
    $raw = (string) file_get_contents('php://input', false, null, 0, TGA_MAX_BODY + 1);
    if (strlen($raw) > TGA_MAX_BODY)
        tga_json(413, ['status' => 'error', 'message' => 'Too large']);
    $in = json_decode($raw, true);
    return is_array($in) ? $in : [];
}

/* ---- CRM customers (same rules as the CRM's own website sign-in in crm/api.php) ------------- */

function tga_client_row(int $id): array
{
    if ($id <= 0)
        return [];
    return tga_one('select * from clients where id=? and (deleted_at is null or deleted_at="0000-00-00 00:00:00") limit 1', 'i', [$id]);
}

function tga_client_public(array $c): array
{
    $first = (string) ($c['first_name'] ?? '');
    $last = (string) ($c['last_name'] ?? '');
    $name = trim((string) ($c['display_name'] ?? ''));
    if ($name === '')
        $name = trim($first . ' ' . $last);
    $date = function ($v) {
        $v = (string) $v;
        if ($v === '' || strpos($v, '0000-00-00') === 0)
            return '';
        $t = strtotime($v);
        return $t ? date('Y-m-d', $t) : $v;
    };
    $out = ['id' => (int) ($c['id'] ?? 0), 'client_code' => (string) ($c['client_code'] ?? ''), 'name' => $name, 'title' => (string) ($c['title'] ?? ''),
        'first_name' => $first, 'last_name' => $last, 'display_name' => $name, 'email' => (string) ($c['email'] ?? ''),
        'country_code' => (string) ($c['mobile_code'] ?? '+91') ?: '+91', 'mobile' => (string) ($c['mobile'] ?? ''),
        'alternate_mobile' => (string) ($c['alternate_mobile'] ?? ''), 'alternate_email' => (string) ($c['alternate_email'] ?? ''),
        'date_of_birth' => $date($c['date_of_birth'] ?? ''), 'gender' => (string) ($c['gender'] ?? ''), 'nationality' => (string) ($c['nationality'] ?? ''),
        'passport_number' => (string) ($c['passport_number'] ?? ''), 'passport_expiry' => $date($c['passport_expiry'] ?? ''),
        'passport_issue_country' => (string) ($c['passport_issue_country'] ?? ''), 'address' => (string) ($c['address'] ?? ''),
        'city' => (string) ($c['city'] ?? ''), 'state' => (string) ($c['state'] ?? ''), 'country' => (string) ($c['country'] ?? ''),
        'pincode' => (string) ($c['pincode'] ?? ''), 'description' => (string) ($c['description'] ?? '')];
    return $out;
}

// the same token the CRM's own sign-in gives (crmApiClientToken): the website passes it on with every account request
function tga_crm_token(int $clientId): string
{
    return base64_encode(json_encode(['client_id' => $clientId, 'ts' => time(), 'nonce' => bin2hex(random_bytes(8))], JSON_UNESCAPED_SLASHES));
}

function tga_note(int $clientId, string $text): void
{
    if ($clientId <= 0 || !function_exists('tableExists') || !tableExists('crm_record_notes'))
        return;
    tga_q('insert into crm_record_notes (module_key, record_id, note_text, created_by, created_at) values ("clients", ?, ?, 0, ?)', 'iss', [$clientId, '[Portal] ' . $text, date('Y-m-d H:i:s')]);
}

function tga_has_col(string $t, string $c): bool
{
    return function_exists('hasColumn') ? (bool) hasColumn($t, $c) : false;
}

/** a new CRM customer from a Google, Microsoft or Apple account: name and email (the mobile number is asked for next) */
function tga_client_create(string $name, string $email, string $method = 'google'): array
{
    $name = trim(preg_replace('/\s+/', ' ', $name) ?? '');
    if ($name === '')
        $name = $email;
    $parts = preg_split('/\s+/', $name, 2) ?: [$name];
    $cols = ['display_name' => $name, 'first_name' => $parts[0], 'last_name' => $parts[1] ?? '', 'mobile_code' => '+91', 'mobile' => '', 'email' => $email,
        'source_id' => '0', 'owner_id' => '0', 'status' => '1', 'created_by' => '0', 'created_at' => date('Y-m-d H:i:s')];
    if (tga_has_col('clients', 'client_code') && function_exists('crmClientCreateCode'))
        $cols = ['client_code' => (string) crmClientCreateCode()] + $cols;
    if (tga_has_col('clients', 'website_signup_method'))
        $cols['website_signup_method'] = $method;
    $names = implode(',', array_map(fn($k) => "`$k`", array_keys($cols)));
    $marks = implode(',', array_fill(0, count($cols), '?'));
    // the CRM's customer codes are made from the second: when two people sign up at the same moment, the next one gets extra digits
    $code = $cols['client_code'] ?? '';
    for ($try = 0, $ok = false; $ok === false && $try < 4; $try++) {
        if ($try > 0) {
            if ($code === '')
                return [];
            $cols['client_code'] = $code . random_int(10, 99);
        }
        try {
            $ok = tga_q("insert into clients ($names) values ($marks)", str_repeat('s', count($cols)), array_values(array_map('strval', $cols)));
        } catch (mysqli_sql_exception $e) {
            if ($e->getCode() !== 1062)
                throw $e;
        }
    }
    if ($ok === false)
        return [];
    return tga_client_row((int) tga_db()->insert_id);
}

/* ---- the website's calls ------------------------------------------------------------------- */

if ($tgaApi) {
    header('X-Content-Type-Options: nosniff');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST')
        tga_json(405, ['status' => 'error', 'message' => 'POST required']);
    tga_schema();
    tga_api_auth();
    $in = tga_body();
    $now = date('Y-m-d H:i:s');

    if ($tgaAction === 'ping') {
        $id = preg_replace('/[^A-Za-z0-9\-]/', '', (string) ($in['install_id'] ?? '')) ?? '';
        if (strlen($id) < 16 || strlen($id) > 64)
            tga_json(400, ['status' => 'error', 'message' => 'install_id']);
        $event = preg_replace('/[^a-z_]/', '', (string) ($in['event'] ?? 'open')) ?: 'open';
        $d = is_array($in['device'] ?? null) ? $in['device'] : [];
        $f = [
            'platform' => tga_str($in['platform'] ?? 'android', 20),
            'app_version' => tga_str($in['app_version'] ?? '', 20),
            'device_maker' => tga_str($d['maker'] ?? '', 80),
            'device_model' => tga_str($d['model'] ?? '', 120),
            'os_name' => tga_str($d['os'] ?? '', 40),
            'os_version' => tga_str($d['os_version'] ?? '', 40),
            'webview' => tga_str($d['webview'] ?? '', 40),
            'language' => tga_str($in['language'] ?? '', 20),
            'timezone' => tga_str($in['timezone'] ?? '', 60),
            'screen' => tga_str($in['screen'] ?? '', 20),
            'ip' => tga_str($in['ip'] ?? '', 45),
        ];
        $row = tga_one('select * from tg_app_installs where install_id=? limit 1', 's', [$id]);
        $isNew = !$row;
        if ($isNew) {
            $cols = $f + ['install_id' => $id, 'first_seen' => $now, 'last_seen' => $now, 'opens' => '0'];
            $names = implode(',', array_keys($cols));
            tga_q("insert ignore into tg_app_installs ($names) values (" . implode(',', array_fill(0, count($cols), '?')) . ')', str_repeat('s', count($cols)), array_values($cols));
            tga_q('insert into tg_app_events (install_id, event, detail, created_at) values (?, "install", ?, ?)', 'sss', [$id, trim($f['device_maker'] . ' ' . $f['device_model'] . ' · ' . $f['os_name'] . ' ' . $f['os_version']), $now]);
        } else {
            // keep what we knew when this ping leaves a field out
            $set = [];
            $vals = [];
            foreach ($f as $k => $v) {
                if ($v === '')
                    continue;
                $set[] = "$k=?";
                $vals[] = $v;
            }
            $set[] = 'last_seen=?';
            $vals[] = $now;
            $vals[] = $id;
            tga_q('update tg_app_installs set ' . implode(',', $set) . ' where install_id=?', str_repeat('s', count($vals)), $vals);
            if ($f['app_version'] !== '' && $f['app_version'] !== (string) $row['app_version'])
                tga_q('insert into tg_app_events (install_id, event, detail, created_at) values (?, "update", ?, ?)', 'sss', [$id, 'Version ' . $row['app_version'] . ' → ' . $f['app_version'], $now]);
        }
        if ($event === 'open' || $isNew) {
            tga_q('update tg_app_installs set opens=opens+1 where install_id=?', 's', [$id]);
            tga_q('insert into tg_app_days (install_id, day, opens) values (?, ?, 1) on duplicate key update opens=opens+1', 'ss', [$id, date('Y-m-d')]);
        }
        // the signed-in customer (checked against the CRM, never just taken from the phone)
        $cid = (int) ($in['client_id'] ?? 0);
        if ($cid > 0) {
            $c = tga_client_row($cid);
            if ($c) {
                $pub = tga_client_public($c);
                $prev = (int) ($row['client_id'] ?? 0);
                tga_q('update tg_app_installs set client_id=?, client_name=?, client_mobile=?, client_email=? where install_id=?', 'issss',
                    [$cid, $pub['name'], trim($pub['country_code'] . ' ' . $pub['mobile']), $pub['email'], $id]);
                if ($prev !== $cid)
                    tga_q('insert into tg_app_events (install_id, event, detail, created_at) values (?, "signin", ?, ?)', 'sss', [$id, $pub['name'] . ($pub['mobile'] ? ' · ' . $pub['mobile'] : ''), $now]);
            }
        }
        $perm = preg_replace('/[^a-z]/', '', (string) ($in['location_permission'] ?? ''));
        if ($perm !== '' && $perm !== (string) ($row['location_permission'] ?? '')) {
            tga_q('update tg_app_installs set location_permission=? where install_id=?', 'ss', [$perm, $id]);
            tga_q('insert into tg_app_events (install_id, event, detail, created_at) values (?, "permission", ?, ?)', 'sss', [$id, 'Location: ' . $perm, $now]);
        }
        $loc = is_array($in['location'] ?? null) ? $in['location'] : null;
        if ($loc && is_numeric($loc['lat'] ?? null) && is_numeric($loc['lng'] ?? null)) {
            $lat = max(-90, min(90, (float) $loc['lat']));
            $lng = max(-180, min(180, (float) $loc['lng']));
            $acc = is_numeric($loc['accuracy'] ?? null) ? (int) min(100000, max(0, (float) $loc['accuracy'])) : null;
            $moved = !$row || $row['lat'] === null || abs((float) $row['lat'] - $lat) > 0.02 || abs((float) $row['lng'] - $lng) > 0.02 || (string) ($row['city'] ?? '') === '';
            tga_q('update tg_app_installs set lat=?, lng=?, accuracy_m=?, location_at=?, location_permission="granted" where install_id=?', 'ddiss', [$lat, $lng, $acc, $now, $id]);
            if ($moved) {
                $place = tga_place($lat, $lng);
                if ($place) {
                    tga_q('update tg_app_installs set city=?, region=?, country=?, country_code=? where install_id=?', 'sssss', [$place['city'], $place['region'], $place['country'], $place['cc'], $id]);
                    tga_q('insert into tg_app_events (install_id, event, detail, created_at) values (?, "location", ?, ?)', 'sss', [$id, implode(', ', array_filter([$place['city'], $place['region'], $place['country']])), $now]);
                }
            }
        }
        if (mt_rand(1, 200) === 1)
            tga_q('delete from tg_app_events where created_at < ?', 's', [date('Y-m-d H:i:s', time() - TGA_EVENTS_KEEP_DAYS * 86400)]);
        tga_json(200, ['status' => 'success', 'new' => $isNew]);
    }

    if ($tgaAction === 'google' || $tgaAction === 'social') {
        // the website has checked the ID token (signature, audience, expiry, confirmed email)
        $by = $tgaAction === 'google' ? 'google' : (string) ($in['provider'] ?? '');
        if (!in_array($by, ['google', 'microsoft', 'apple'], true))
            tga_json(400, ['status' => 'error', 'message' => 'Unknown sign-in']);
        $byName = ucfirst($by);
        $sub = preg_replace($by === 'google' ? '/[^0-9]/' : '/[^A-Za-z0-9._:\-]/', '', (string) ($in['sub'] ?? '')) ?? '';
        if (strlen($sub) > 160)
            $sub = '';
        $email = strtolower(trim((string) ($in['email'] ?? '')));
        $name = tga_str($in['name'] ?? '', 120);
        if ($sub === '' || !filter_var($email, FILTER_VALIDATE_EMAIL))
            tga_json(400, ['status' => 'error', 'message' => $byName . ' account details missing']);
        $client = [];
        $link = $by === 'google' ? tga_one('select client_id from tg_app_google where google_sub=? limit 1', 's', [$sub])
            : tga_one('select client_id from tg_app_social where provider=? and sub=? limit 1', 'ss', [$by, $sub]);
        if ($link)
            $client = tga_client_row((int) $link['client_id']);
        // one customer per email: an account with the email of an existing customer signs in to that customer
        if (!$client)
            $client = tga_one('select * from clients where lower(email)=? and (deleted_at is null or deleted_at="0000-00-00 00:00:00") order by id desc limit 1', 's', [$email]);
        $isNew = false;
        if (!$client) {
            $client = tga_client_create($name, $email, $by);
            $isNew = true;
        }
        if (!$client)
            tga_json(500, ['status' => 'error', 'message' => 'Could not create your account. Please try again.']);
        $cid = (int) $client['id'];
        if ($by !== 'google')
            tga_q('insert into tg_app_social (provider, sub, client_id, email, created_at, last_login) values (?, ?, ?, ?, ?, ?) on duplicate key update client_id=values(client_id), email=values(email), last_login=values(last_login)', 'ssisss', [$by, $sub, $cid, $email, $now, $now]);
        else
            tga_q('insert into tg_app_google (google_sub, client_id, email, created_at, last_login) values (?, ?, ?, ?, ?) on duplicate key update client_id=values(client_id), email=values(email), last_login=values(last_login)', 'sisss', [$sub, $cid, $email, $now, $now]);
        if (tga_has_col('clients', 'website_last_login_at'))
            tga_q('update clients set website_last_login_at=? where id=?', 'si', [$now, $cid]);
        tga_note($cid, ($isNew ? 'Signed up with ' : 'Logged in with ') . $byName . ' — ' . $email);
        $client = tga_client_row($cid);
        tga_json(200, ['status' => 'success', 'client' => tga_client_public($client), 'token' => tga_crm_token($cid), 'is_new' => $isNew,
            'needs_mobile' => trim((string) ($client['mobile'] ?? '')) === '']);
    }

    if ($tgaAction === 'set_mobile') {
        $cid = (int) ($in['client_id'] ?? 0);
        $mobile = preg_replace('/\D+/', '', (string) ($in['mobile'] ?? '')) ?? '';
        $code = preg_replace('/[^0-9+]/', '', (string) ($in['country_code'] ?? '+91')) ?: '+91';
        $client = tga_client_row($cid);
        if (!$client)
            tga_json(404, ['status' => 'error', 'message' => 'Customer not found']);
        if (strlen($mobile) < 7 || strlen($mobile) > 15)
            tga_json(400, ['status' => 'error', 'message' => 'Please enter a valid mobile number.']);
        // the same match the CRM's own sign-in uses (digits only, with or without the country code)
        $withCode = preg_replace('/\D+/', '', $code . $mobile) ?? '';
        $taken = tga_one('select id from clients where id<>? and (replace(replace(replace(ifnull(mobile,""),"+","")," ",""),"-","")=? or replace(replace(replace(ifnull(mobile,""),"+","")," ",""),"-","")=?) and (deleted_at is null or deleted_at="0000-00-00 00:00:00") limit 1', 'iss', [$cid, $mobile, $withCode]);
        if ($taken)
            tga_json(409, ['status' => 'error', 'message' => 'This mobile number already has a TripGalileo account. Sign out and sign in with this number (we will send you a code).']);
        tga_q('update clients set mobile=?, mobile_code=? where id=?', 'ssi', [$mobile, $code, $cid]);
        tga_note($cid, 'Added mobile number ' . $code . ' ' . $mobile);
        tga_json(200, ['status' => 'success', 'client' => tga_client_public(tga_client_row($cid))]);
    }

    if ($tgaAction === 'remember_issue') {
        $cid = (int) ($in['client_id'] ?? 0);
        if (!tga_client_row($cid))
            tga_json(404, ['status' => 'error', 'message' => 'Customer not found']);
        $token = bin2hex(random_bytes(32));
        tga_q('insert into tg_app_logins (client_id, token_hash, install_id, device, method, created_at, last_used, expires_at) values (?, ?, ?, ?, ?, ?, ?, ?)', 'isssssss',
            [$cid, hash('sha256', $token), tga_str($in['install_id'] ?? '', 64), tga_str($in['device'] ?? '', 190), tga_str($in['method'] ?? '', 30), $now, $now, date('Y-m-d H:i:s', time() + TGA_TOKEN_DAYS * 86400)]);
        tga_json(200, ['status' => 'success', 'token' => $token, 'days' => TGA_TOKEN_DAYS]);
    }

    if ($tgaAction === 'remember_check') {
        $token = (string) ($in['token'] ?? '');
        if (!preg_match('/^[a-f0-9]{64}$/', $token))
            tga_json(401, ['status' => 'error', 'message' => 'Invalid']);
        $row = tga_one('select * from tg_app_logins where token_hash=? and revoked=0 and expires_at > ? limit 1', 'ss', [hash('sha256', $token), $now]);
        $client = $row ? tga_client_row((int) $row['client_id']) : [];
        if (!$client)
            tga_json(401, ['status' => 'error', 'message' => 'Expired']);
        // each use keeps it alive for another TGA_TOKEN_DAYS
        tga_q('update tg_app_logins set last_used=?, expires_at=? where id=?', 'ssi', [$now, date('Y-m-d H:i:s', time() + TGA_TOKEN_DAYS * 86400), (int) $row['id']]);
        if (tga_has_col('clients', 'website_last_login_at'))
            tga_q('update clients set website_last_login_at=? where id=?', 'si', [$now, (int) $client['id']]);
        tga_json(200, ['status' => 'success', 'client' => tga_client_public($client), 'token' => tga_crm_token((int) $client['id'])]);
    }

    if ($tgaAction === 'remember_revoke') {
        $token = (string) ($in['token'] ?? '');
        if (preg_match('/^[a-f0-9]{64}$/', $token))
            tga_q('update tg_app_logins set revoked=1 where token_hash=?', 's', [hash('sha256', $token)]);
        tga_json(200, ['status' => 'success']);
    }
}

/** latitude/longitude → town, state, country (OpenStreetMap), or [] */
function tga_place(float $lat, float $lng): array
{
    if (!function_exists('curl_init'))
        return [];
    $ch = curl_init('https://nominatim.openstreetmap.org/reverse?' . http_build_query(['format' => 'jsonv2', 'lat' => $lat, 'lon' => $lng, 'zoom' => 10, 'accept-language' => 'en']));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 5,
        CURLOPT_HTTPHEADER => ['User-Agent: TripGalileoCRM/1.0 (+https://tripgalileo.com)', 'Accept: application/json']]);
    $res = curl_exec($ch);
    curl_close($ch);
    $j = is_string($res) ? json_decode($res, true) : null;
    $a = is_array($j) && is_array($j['address'] ?? null) ? $j['address'] : null;
    if (!$a)
        return [];
    $city = $a['city'] ?? $a['town'] ?? $a['village'] ?? $a['suburb'] ?? $a['municipality'] ?? $a['county'] ?? $a['state_district'] ?? '';
    return ['city' => tga_str($city, 120), 'region' => tga_str($a['state'] ?? $a['region'] ?? '', 120), 'country' => tga_str($a['country'] ?? '', 80),
        'cc' => strtoupper(substr((string) ($a['country_code'] ?? ''), 0, 2))];
}

/* ---- CRM admins ---------------------------------------------------------------------------- */

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Cache-Control: private, no-store');
if (!function_exists('isLoggedIn') || !isLoggedIn()) {
    while (ob_get_level())
        ob_end_clean();
    header('Location: login');
    exit;
}
$tgaAdmin = !function_exists('crmIsAdminUser') || crmIsAdminUser();
tga_schema();

$today = date('Y-m-d');
$filter = preg_replace('/[^a-z]/', '', (string) ($_GET['f'] ?? 'all')) ?: 'all';
$search = tga_str($_GET['q'] ?? '', 80);
$page = max(1, (int) ($_GET['p'] ?? 1));
$per = 50;

$where = ['1=1'];
$types = '';
$args = [];
if ($filter === 'customers')
    $where[] = 'client_id is not null and client_id > 0';
elseif ($filter === 'guests')
    $where[] = '(client_id is null or client_id = 0)';
elseif ($filter === 'located')
    $where[] = 'lat is not null';
elseif ($filter === 'inactive')
    $where[] = 'last_seen < "' . date('Y-m-d H:i:s', time() - 30 * 86400) . '"';
if ($search !== '') {
    $where[] = '(client_name like ? or client_mobile like ? or client_email like ? or city like ? or region like ? or country like ? or device_model like ? or device_maker like ? or install_id like ?)';
    $like = '%' . $search . '%';
    $types .= str_repeat('s', 9);
    $args = array_merge($args, array_fill(0, 9, $like));
}
$whereSql = implode(' and ', $where);

if ($tgaAdmin && ($_GET['export'] ?? '') === 'csv') {
    $rows = tga_q("select * from tg_app_installs where $whereSql order by last_seen desc limit 20000", $types, $args) ?: [];
    while (ob_get_level())
        ob_end_clean();
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="tripgalileo-app-installs-' . $today . '.csv"');
    $o = fopen('php://output', 'w');
    fputcsv($o, ['Installed', 'Last opened', 'Opens', 'Customer', 'Mobile', 'Email', 'City', 'State', 'Country', 'Latitude', 'Longitude', 'Location permission', 'Device', 'Android / OS', 'App version', 'Language', 'Time zone', 'Install ID']);
    foreach ($rows as $r)
        fputcsv($o, [$r['first_seen'], $r['last_seen'], $r['opens'], $r['client_name'], $r['client_mobile'], $r['client_email'], $r['city'], $r['region'], $r['country'], $r['lat'], $r['lng'], $r['location_permission'],
            trim($r['device_maker'] . ' ' . $r['device_model']), trim($r['os_name'] . ' ' . $r['os_version']), $r['app_version'], $r['language'], $r['timezone'], $r['install_id']]);
    fclose($o);
    exit;
}

$one = [];
$events = [];
if ($tgaAdmin && isset($_GET['id'])) {
    $one = tga_one('select * from tg_app_installs where id=? limit 1', 'i', [(int) $_GET['id']]);
    if ($one)
        $events = tga_q('select * from tg_app_events where install_id=? order by id desc limit 150', 's', [$one['install_id']]) ?: [];
}

$k = [];
if ($tgaAdmin) {
    $k['installs'] = (int) (tga_one('select count(*) n from tg_app_installs')['n'] ?? 0);
    $k['today'] = (int) (tga_one('select count(*) n from tg_app_days where day=?', 's', [$today])['n'] ?? 0);
    $k['week'] = (int) (tga_one('select count(distinct install_id) n from tg_app_days where day>=?', 's', [date('Y-m-d', time() - 6 * 86400)])['n'] ?? 0);
    $k['month'] = (int) (tga_one('select count(distinct install_id) n from tg_app_days where day>=?', 's', [date('Y-m-d', time() - 29 * 86400)])['n'] ?? 0);
    $k['customers'] = (int) (tga_one('select count(distinct client_id) n from tg_app_installs where client_id>0')['n'] ?? 0);
    $k['located'] = (int) (tga_one('select count(*) n from tg_app_installs where lat is not null')['n'] ?? 0);
    $k['new_today'] = (int) (tga_one('select count(*) n from tg_app_installs where first_seen>=?', 's', [$today . ' 00:00:00'])['n'] ?? 0);
    $daily = [];
    foreach (tga_q('select date(first_seen) d, count(*) n from tg_app_installs where first_seen>=? group by date(first_seen)', 's', [date('Y-m-d', time() - 29 * 86400) . ' 00:00:00']) ?: [] as $r)
        $daily[$r['d']] = (int) $r['n'];
    $active = [];
    foreach (tga_q('select day d, count(*) n from tg_app_days where day>=? group by day', 's', [date('Y-m-d', time() - 29 * 86400)]) ?: [] as $r)
        $active[$r['d']] = (int) $r['n'];
    $places = tga_q('select city, region, country, count(*) n from tg_app_installs where city<>"" group by city, region, country order by n desc limit 8') ?: [];
    $models = tga_q('select trim(concat(device_maker," ",device_model)) m, count(*) n from tg_app_installs where device_model<>"" group by m order by n desc limit 6') ?: [];
    $pins = tga_q('select id, lat, lng, city, client_name, device_model from tg_app_installs where lat is not null order by last_seen desc limit 1000') ?: [];
    $total = (int) (tga_one("select count(*) n from tg_app_installs where $whereSql", $types, $args)['n'] ?? 0);
    $list = tga_q("select * from tg_app_installs where $whereSql order by last_seen desc limit " . (($page - 1) * $per) . ", $per", $types, $args) ?: [];
}

function tga_ago(?string $dt): string
{
    if (!$dt)
        return '—';
    $s = time() - strtotime($dt);
    if ($s < 90)
        return 'just now';
    if ($s < 3600)
        return floor($s / 60) . ' min ago';
    if ($s < 86400)
        return floor($s / 3600) . ' h ago';
    if ($s < 86400 * 30)
        return floor($s / 86400) . ' d ago';
    return date('j M Y', strtotime($dt));
}

function tga_url(array $p): string
{
    $base = ['f' => $_GET['f'] ?? null, 'q' => $_GET['q'] ?? null];
    return 'tg-app.php?' . http_build_query(array_filter($p + $base, fn($v) => $v !== null && $v !== ''));
}

$topPageName = 'Mobile app';
$activeModule = 'tg_app';
$_GET['ga'] = 'website_settings';   // the CRM menu shows no second panel for this page
while (ob_get_level())
    ob_end_clean();
header('Content-Type: text/html; charset=utf-8');
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title><?php echo tga_h(($crmTitle ?? 'CRM') . ' - Mobile app'); ?></title>
<?php include __DIR__ . '/headerinc.php'; ?>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
<style>
.tga{padding:22px 26px 40px;color:#26233A;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.tga a{color:#5D5699}
.tga-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:18px}
.tga-head h1{margin:0;font-size:24px;font-weight:700;letter-spacing:-.01em;display:flex;align-items:center;gap:10px}
.tga-head h1 i{width:38px;height:38px;border-radius:11px;background:#EFEDF8;color:#5D5699;display:grid;place-items:center;font-size:19px}
.tga-head p{margin:4px 0 0;color:#6B6880;font-size:14px}
.tga-btn{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px;border-radius:10px;border:1px solid #DDD9EE;background:#fff;color:#26233A!important;font-size:14px;font-weight:600;text-decoration:none}
.tga-btn.is-main{background:#5D5699;border-color:#5D5699;color:#fff!important}
.tga-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}
.tga-kpi{background:#fff;border:1px solid #E8E6F2;border-radius:14px;padding:14px 16px}
.tga-kpi span{display:block;font-size:12.5px;color:#6B6880;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.tga-kpi b{display:block;font-size:28px;line-height:1.15;margin-top:4px;font-weight:700}
.tga-kpi small{color:#6B6880;font-size:12.5px}
.tga-grid{display:grid;grid-template-columns:1.6fr 1fr;gap:12px;margin-bottom:16px}
@media(max-width:1000px){.tga-grid{grid-template-columns:1fr}}
.tga-card{background:#fff;border:1px solid #E8E6F2;border-radius:14px;padding:16px}
.tga-card h2{font-size:15px;font-weight:700;margin:0 0 12px;display:flex;justify-content:space-between;align-items:center}
.tga-card h2 small{font-weight:500;color:#6B6880;font-size:12.5px}
.tga-chart{display:flex;align-items:flex-end;gap:3px;height:120px;padding-top:6px}
.tga-chart div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;height:100%;position:relative}
.tga-chart i{display:block;border-radius:3px 3px 0 0;background:#C9C4E8;min-height:2px}
.tga-chart i.n{background:#5D5699}
.tga-chart div:hover::after{content:attr(data-t);position:absolute;bottom:100%;left:50%;transform:translateX(-50%);white-space:nowrap;background:#26233A;color:#fff;font-size:11.5px;padding:3px 7px;border-radius:6px;margin-bottom:4px;z-index:2}
.tga-legend{display:flex;gap:14px;font-size:12.5px;color:#6B6880;margin-top:8px}.tga-legend b{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.tga-list{list-style:none;margin:0;padding:0}.tga-list li{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #F1F0F7;font-size:14px}.tga-list li:last-child{border:0}.tga-list li b{font-weight:600}
#tga-map{height:340px;border-radius:12px;overflow:hidden;background:#F4F3FA}
.tga-tools{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin:4px 0 12px}
.tga-chips{display:flex;gap:6px;flex-wrap:wrap}.tga-chips a{padding:7px 12px;border-radius:999px;background:#F1F0F7;color:#26233A!important;text-decoration:none;font-size:13.5px;font-weight:600}.tga-chips a.on{background:#26233A;color:#fff!important}
.tga-search{display:flex;gap:8px}.tga-search input{height:38px;width:280px;max-width:60vw;border:1px solid #DDD9EE;border-radius:10px;padding:0 12px;font-size:14px}
.tga-table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #E8E6F2;border-radius:14px;overflow:hidden;font-size:14px}
.tga-table th{background:#F8F7FC;text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#6B6880;font-weight:700;padding:10px 12px;border-bottom:1px solid #E8E6F2;white-space:nowrap}
.tga-table td{padding:11px 12px;border-bottom:1px solid #F1F0F7;vertical-align:top}
.tga-table tr:last-child td{border-bottom:0}.tga-table tbody tr:hover td{background:#FBFAFE}
.tga-table td small{display:block;color:#6B6880;font-size:12.5px;margin-top:1px}
.tga-pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:600;background:#F1F0F7;color:#4B4866}
.tga-pill.on{background:#EFEDF8;color:#5D5699}.tga-pill.off{background:#F4F4F6;color:#8A8799}
.tga-empty{text-align:center;padding:40px 20px;color:#6B6880}
.tga-empty i{font-size:34px;color:#C9C4E8;display:block;margin-bottom:8px}
.tga-pager{display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:12px;font-size:14px;color:#6B6880}
.tga-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:12px}
.tga-dl{display:grid;grid-template-columns:130px 1fr;gap:7px 12px;font-size:14px;margin:0}.tga-dl dt{color:#6B6880;font-weight:500}.tga-dl dd{margin:0;font-weight:600;word-break:break-word}
.tga-tl{list-style:none;margin:0;padding:0}.tga-tl li{display:grid;grid-template-columns:150px 110px 1fr;gap:10px;padding:8px 0;border-bottom:1px solid #F1F0F7;font-size:14px}.tga-tl li:last-child{border:0}
.tga-note{background:#F8F7FC;border:1px solid #E8E6F2;border-radius:12px;padding:12px 14px;color:#4B4866;font-size:13.5px;margin-top:16px}
</style>
</head>
<?php $tbBodyClasses = []; if (function_exists('crmThemeBodyClass')) $tbBodyClasses[] = crmThemeBodyClass(); ?>
<body class="<?php echo tga_h(trim(implode(' ', $tbBodyClasses))); ?>">
<?php include __DIR__ . '/header.php'; ?>
<div class="crm-layout no-second-panel">
<?php
// the CRM's own left menu, with this page marked as the open one
ob_start();
include __DIR__ . '/left.php';
$menu = (string) ob_get_clean();
$menu = preg_replace('/(class="main-menu-item) active/', '$1', $menu) ?? $menu;
$menu = str_replace('href="tg-app.php" class="main-menu-item ', 'href="tg-app.php" class="main-menu-item active ', $menu);
echo $menu;
?>
<div class="content-area">
<div class="tga">
<?php if (!$tgaAdmin) { ?>
  <div class="tga-card tga-empty"><i class="bi bi-shield-lock"></i>Only CRM admins can see the mobile app's users and their locations.</div>
<?php } elseif ($one) { $r = $one; ?>
  <div class="tga-head">
    <div>
      <h1><i class="bi bi-phone"></i><?php echo tga_h($r['client_name'] !== '' ? $r['client_name'] : 'Guest (not signed in)'); ?></h1>
      <p><?php echo tga_h(trim($r['device_maker'] . ' ' . $r['device_model']) ?: 'Unknown device'); ?> · installed <?php echo tga_h(date('j M Y, g:i a', strtotime($r['first_seen']))); ?></p>
    </div>
    <a class="tga-btn" href="<?php echo tga_h(tga_url([])); ?>"><i class="bi bi-arrow-left"></i> All installs</a>
  </div>
  <div class="tga-two">
    <div class="tga-card"><h2>Customer</h2>
      <?php if ((int) $r['client_id'] > 0) { ?>
      <dl class="tga-dl"><dt>Name</dt><dd><a href="display?ga=clients&id=<?php echo (int) $r['client_id']; ?>"><?php echo tga_h($r['client_name']); ?></a></dd>
      <dt>Mobile</dt><dd><?php echo tga_h($r['client_mobile'] ?: '—'); ?></dd><dt>Email</dt><dd><?php echo tga_h($r['client_email'] ?: '—'); ?></dd></dl>
      <?php } else { ?><p class="tga-empty" style="padding:14px 0">Not signed in on this phone yet.</p><?php } ?>
    </div>
    <div class="tga-card"><h2>Device</h2>
      <dl class="tga-dl"><dt>Phone</dt><dd><?php echo tga_h(trim($r['device_maker'] . ' ' . $r['device_model']) ?: '—'); ?></dd>
      <dt>System</dt><dd><?php echo tga_h(trim($r['os_name'] . ' ' . $r['os_version']) ?: '—'); ?></dd>
      <dt>App version</dt><dd><?php echo tga_h($r['app_version'] ?: '—'); ?></dd>
      <dt>Language</dt><dd><?php echo tga_h($r['language'] ?: '—'); ?> · <?php echo tga_h($r['timezone'] ?: ''); ?></dd>
      <dt>Opened</dt><dd><?php echo (int) $r['opens'] === 1 ? 'once' : (int) $r['opens'] . ' times'; ?> · last <?php echo tga_h(tga_ago($r['last_seen'])); ?></dd></dl>
    </div>
    <div class="tga-card"><h2>Location</h2>
      <?php if ($r['lat'] !== null) { ?>
      <dl class="tga-dl"><dt>Place</dt><dd><?php echo tga_h(implode(', ', array_filter([$r['city'], $r['region'], $r['country']])) ?: 'Looking up…'); ?></dd>
      <dt>Coordinates</dt><dd><a href="https://www.google.com/maps?q=<?php echo tga_h($r['lat'] . ',' . $r['lng']); ?>" target="_blank" rel="noopener"><?php echo tga_h(round((float) $r['lat'], 4) . ', ' . round((float) $r['lng'], 4)); ?></a><?php echo $r['accuracy_m'] !== null ? ' <small>(±' . (int) $r['accuracy_m'] . ' m)</small>' : ''; ?></dd>
      <dt>Updated</dt><dd><?php echo tga_h(tga_ago($r['location_at'])); ?></dd></dl>
      <?php } else { ?><p class="tga-empty" style="padding:14px 0">Location <?php echo $r['location_permission'] === 'denied' ? 'not allowed by the customer' : 'not shared yet'; ?>.</p><?php } ?>
    </div>
  </div>
  <?php if ($r['lat'] !== null) { ?><div class="tga-card" style="margin-bottom:12px"><div id="tga-map" style="height:260px"></div></div><?php $pins = [['id' => $r['id'], 'lat' => $r['lat'], 'lng' => $r['lng'], 'city' => $r['city'], 'client_name' => $r['client_name'], 'device_model' => $r['device_model']]]; } else { $pins = []; } ?>
  <div class="tga-card"><h2>Activity <small>latest first</small></h2>
    <?php if ($events) { ?><ul class="tga-tl"><?php foreach ($events as $e) { ?><li><span><?php echo tga_h(date('j M Y, g:i a', strtotime($e['created_at']))); ?></span><span><span class="tga-pill"><?php echo tga_h(['install' => 'Installed', 'open' => 'Opened', 'signin' => 'Signed in', 'location' => 'Location', 'permission' => 'Permission', 'update' => 'Updated'][$e['event']] ?? ucfirst($e['event'])); ?></span></span><span><?php echo tga_h($e['detail']); ?></span></li><?php } ?></ul>
    <?php } else { ?><p class="tga-empty">No activity yet.</p><?php } ?>
  </div>
<?php } else { ?>
  <div class="tga-head">
    <div>
      <h1><i class="bi bi-phone"></i>Mobile app</h1>
      <p>Everyone who installed the TripGalileo app: their phone, where they use it (when they allow it) and who signed in.</p>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <a class="tga-btn" href="<?php echo tga_h(tga_url(['export' => 'csv'])); ?>"><i class="bi bi-download"></i> Export</a>
      <a class="tga-btn is-main" href="https://tripgalileo.com/app" target="_blank" rel="noopener"><i class="bi bi-android2"></i> App download page</a>
    </div>
  </div>
  <div class="tga-kpis">
    <div class="tga-kpi"><span>Installs</span><b><?php echo number_format($k['installs']); ?></b><small><?php echo (int) $k['new_today']; ?> new today</small></div>
    <div class="tga-kpi"><span>Active today</span><b><?php echo number_format($k['today']); ?></b><small>opened the app today</small></div>
    <div class="tga-kpi"><span>Active this week</span><b><?php echo number_format($k['week']); ?></b><small><?php echo number_format($k['month']); ?> in 30 days</small></div>
    <div class="tga-kpi"><span>Signed-in customers</span><b><?php echo number_format($k['customers']); ?></b><small><?php echo $k['installs'] ? round($k['customers'] * 100 / $k['installs']) : 0; ?>% of installs</small></div>
    <div class="tga-kpi"><span>Location shared</span><b><?php echo number_format($k['located']); ?></b><small><?php echo $k['installs'] ? round($k['located'] * 100 / $k['installs']) : 0; ?>% of installs</small></div>
  </div>
  <div class="tga-grid">
    <div class="tga-card"><h2>Last 30 days <small>new installs and active users per day</small></h2>
      <?php $max = max(1, max(array_merge([1], array_values($daily), array_values($active)))); ?>
      <div class="tga-chart"><?php for ($i = 29; $i >= 0; $i--) { $d = date('Y-m-d', time() - $i * 86400); $a = $active[$d] ?? 0; $n = $daily[$d] ?? 0; ?>
        <div data-t="<?php echo tga_h(date('j M', strtotime($d)) . ': ' . $n . ' new, ' . $a . ' active'); ?>"><i style="height:<?php echo round(max(0, $a - $n) * 100 / $max); ?>%"></i><i class="n" style="height:<?php echo round($n * 100 / $max); ?>%"></i></div>
      <?php } ?></div>
      <div class="tga-legend"><span><b style="background:#5D5699"></b>New installs</span><span><b style="background:#C9C4E8"></b>Returning users</span></div>
    </div>
    <div class="tga-card"><h2>Top places</h2>
      <?php if ($places) { ?><ul class="tga-list"><?php foreach ($places as $p) { ?><li><span><?php echo tga_h(implode(', ', array_filter([$p['city'], $p['region'], $p['country']]))); ?></span><b><?php echo (int) $p['n']; ?></b></li><?php } ?></ul>
      <?php } else { ?><p class="tga-empty" style="padding:20px 0">Places appear when customers allow the app to use their location.</p><?php } ?>
      <?php if ($models) { ?><h2 style="margin-top:16px">Top phones</h2><ul class="tga-list"><?php foreach ($models as $m) { ?><li><span><?php echo tga_h($m['m']); ?></span><b><?php echo (int) $m['n']; ?></b></li><?php } ?></ul><?php } ?>
    </div>
  </div>
  <div class="tga-card" style="margin-bottom:16px"><h2>Where the app is used <small><?php echo count($pins); ?> phones with location</small></h2><div id="tga-map"></div></div>

  <div class="tga-tools">
    <div class="tga-chips">
      <?php foreach (['all' => 'All', 'customers' => 'Signed in', 'guests' => 'Guests', 'located' => 'With location', 'inactive' => 'Not opened in 30 days'] as $fk => $fl) { ?>
        <a class="<?php echo $filter === $fk ? 'on' : ''; ?>" href="<?php echo tga_h(tga_url(['f' => $fk, 'p' => null])); ?>"><?php echo tga_h($fl); ?></a>
      <?php } ?>
    </div>
    <form class="tga-search" method="get" action="tg-app.php">
      <?php if ($filter !== 'all') { ?><input type="hidden" name="f" value="<?php echo tga_h($filter); ?>"><?php } ?>
      <input type="search" name="q" value="<?php echo tga_h($search); ?>" placeholder="Search name, mobile, email, city, phone">
      <button class="tga-btn" type="submit"><i class="bi bi-search"></i></button>
    </form>
  </div>
  <?php if ($list) { ?>
  <table class="tga-table">
    <thead><tr><th>Customer</th><th>Location</th><th>Phone</th><th>App</th><th>Installed</th><th>Last opened</th></tr></thead>
    <tbody>
    <?php foreach ($list as $r) { ?>
      <tr onclick="if(!event.target.closest('a'))location.href='tg-app.php?id=<?php echo (int) $r['id']; ?>'" style="cursor:pointer">
        <td><?php if ((int) $r['client_id'] > 0) { ?><a href="tg-app.php?id=<?php echo (int) $r['id']; ?>"><b><?php echo tga_h($r['client_name']); ?></b></a><small><?php echo tga_h(implode(' · ', array_filter([$r['client_mobile'], $r['client_email']]))); ?></small><?php } else { ?><a href="tg-app.php?id=<?php echo (int) $r['id']; ?>">Guest</a><small>not signed in</small><?php } ?></td>
        <td><?php if ($r['lat'] !== null) { ?><?php echo tga_h(implode(', ', array_filter([$r['city'], $r['region']])) ?: 'Located'); ?><small><?php echo tga_h($r['country']); ?></small><?php } else { ?><span class="tga-pill off"><?php echo $r['location_permission'] === 'denied' ? 'Not allowed' : 'Not shared'; ?></span><?php } ?></td>
        <td><?php echo tga_h(trim($r['device_maker'] . ' ' . $r['device_model']) ?: '—'); ?><small><?php echo tga_h(trim($r['os_name'] . ' ' . $r['os_version'])); ?></small></td>
        <td><span class="tga-pill on"><?php echo tga_h($r['app_version'] ?: '—'); ?></span><small><?php echo (int) $r['opens'] === 1 ? '1 open' : (int) $r['opens'] . ' opens'; ?></small></td>
        <td><?php echo tga_h(date('j M Y', strtotime($r['first_seen']))); ?><small><?php echo tga_h(date('g:i a', strtotime($r['first_seen']))); ?></small></td>
        <td><?php echo tga_h(tga_ago($r['last_seen'])); ?></td>
      </tr>
    <?php } ?>
    </tbody>
  </table>
  <div class="tga-pager"><?php echo number_format($total); ?> installs<?php if ($total > $per) { ?> ·
    <?php if ($page > 1) { ?><a class="tga-btn" href="<?php echo tga_h(tga_url(['p' => $page - 1])); ?>">Previous</a><?php } ?>
    page <?php echo $page; ?> of <?php echo (int) ceil($total / $per); ?>
    <?php if ($page * $per < $total) { ?><a class="tga-btn" href="<?php echo tga_h(tga_url(['p' => $page + 1])); ?>">Next</a><?php } ?><?php } ?></div>
  <?php } else { ?>
  <div class="tga-card tga-empty"><i class="bi bi-phone"></i><?php echo $search !== '' || $filter !== 'all' ? 'Nothing matches this search.' : 'No installs yet. They appear here as soon as someone opens the app.'; ?></div>
  <?php } ?>
  <p class="tga-note"><i class="bi bi-shield-check"></i> Location is collected only after the customer allows it on their phone, and is used to understand where our customers are. Only CRM admins can see this page.</p>
<?php } ?>
</div>
</div>
</div>
<?php include __DIR__ . '/footerinc.php'; ?>
<?php if (!empty($pins)) { ?>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
<script>
(function () {
  var el = document.getElementById('tga-map');
  if (!el || !window.L) return;
  var pins = <?php echo json_encode(array_map(fn($p) => ['id' => (int) $p['id'], 'lat' => (float) $p['lat'], 'lng' => (float) $p['lng'], 't' => trim(($p['client_name'] ?: 'Guest') . ' · ' . ($p['city'] ?: '') . ' · ' . ($p['device_model'] ?: ''), ' ·')], $pins), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP); ?>;
  var map = L.map(el, { scrollWheelZoom: false });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap' }).addTo(map);
  var b = [];
  pins.forEach(function (p) {
    var m = L.circleMarker([p.lat, p.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#5D5699', fillOpacity: 0.9 }).addTo(map);
    var a = document.createElement('a'); a.href = 'tg-app.php?id=' + p.id; a.textContent = p.t;
    m.bindPopup(a);
    b.push([p.lat, p.lng]);
  });
  if (b.length === 1) map.setView(b[0], 11); else map.fitBounds(b, { padding: [30, 30], maxZoom: 11 });
})();
</script>
<?php } ?>
</body>
</html>
