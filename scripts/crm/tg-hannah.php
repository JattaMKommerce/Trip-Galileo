<?php
/**
 * Hannah (the website's live avatar) inside the CRM: visitors' voice recordings, and what she learns.
 *
 * Copied to crm/tg-hannah.php by the website deploy (.github/workflows/deploy.yml). It uses the CRM's
 * own login and database, and adds two tables of its own (tg_hannah_audio, tg_hannah_questions).
 *
 * For CRM staff (must be logged in to the CRM):
 *   tg-hannah.php                    "Hannah learning": questions visitors asked, approve answers, recordings
 *   tg-hannah.php?a=play&c=…&n=…     one voice recording (linked from each chat transcript)
 *
 * For the website (needs the website's CRM API key in the X-CRM-API-Key header):
 *   POST ?a=audio&c=<conversation>&n=<number>   body = the recording (audio/webm, audio/ogg or audio/mp4)
 *   POST ?a=collect   {"pairs":[{"q":"…","a":"…","unsure":true}]}   questions and Hannah's answers
 *   GET  ?a=learned   the answers staff approved; Hannah uses them in every conversation
 *
 * Recordings are kept outside public_html (never reachable by a web address, only through this page
 * after logging in), for KEEP_DAYS days and at most MAX_STORAGE bytes in all (the oldest go first).
 * Nothing a visitor says is used by Hannah until a member of staff approves an answer.
 */

const TGH_MAX_AUDIO = 1048576;               // one recording: 1 MB (a minute of speech is about 200 KB)
const TGH_KEEP_DAYS = 180;
const TGH_MAX_STORAGE = 15 * 1073741824;     // 15 GB of recordings in all
const TGH_MAX_PAIRS = 60;
const TGH_LEARNED_LIMIT = 100;               // approved answers sent to Hannah
const TGH_TYPES = ['audio/webm' => 'webm', 'audio/ogg' => 'ogg', 'audio/mp4' => 'm4a'];

$tghAction = isset($_GET['a']) ? preg_replace('/[^a-z]/', '', (string) $_GET['a']) : 'learn';
$tghApi = in_array($tghAction, ['audio', 'collect', 'learned'], true);

include __DIR__ . '/inc.php';
if ($tghApi)
    ini_set('display_errors', '0');

/* ---- helpers ------------------------------------------------------------------------------- */

function tgh_db(): mysqli
{
    $c = function_exists('db') ? db() : null;
    if (!$c instanceof mysqli)
        tgh_json(500, ['status' => 'error', 'message' => 'no database']);
    return $c;
}

function tgh_q(string $sql, string $types = '', array $args = [])
{
    $st = tgh_db()->prepare($sql);
    if (!$st)
        return false;
    if ($types !== '')
        $st->bind_param($types, ...$args);
    if (!$st->execute())
        return false;
    $res = $st->get_result();
    return $res === false ? true : $res->fetch_all(MYSQLI_ASSOC);
}

function tgh_json(int $code, array $body): void
{
    while (ob_get_level())
        ob_end_clean();
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

function h($s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
}

// recordings live outside public_html when possible (domains/<site>/tg-hannah-audio)
function tgh_dir(): string
{
    $out = dirname(__DIR__, 2) . '/tg-hannah-audio';
    if ((is_dir($out) || @mkdir($out, 0750, true)) && is_writable($out))
        return $out;
    $in = __DIR__ . '/uploads/tg-hannah-audio';
    if (!is_dir($in))
        @mkdir($in, 0750, true);
    if (!is_file($in . '/.htaccess'))
        @file_put_contents($in . '/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
    return $in;
}

function tgh_schema(): void
{
    $mark = tgh_dir() . '/.schema-1';
    if (is_file($mark))
        return;
    $db = tgh_db();
    $ok = $db->query("CREATE TABLE IF NOT EXISTS `tg_hannah_audio` (
        `id` bigint unsigned NOT NULL AUTO_INCREMENT,
        `conversation` varchar(40) NOT NULL,
        `turn` smallint unsigned NOT NULL,
        `file` varchar(120) NOT NULL,
        `mime` varchar(20) NOT NULL,
        `bytes` int unsigned NOT NULL,
        `created_at` datetime NOT NULL,
        PRIMARY KEY (`id`),
        UNIQUE KEY `conversation_turn` (`conversation`,`turn`),
        KEY `created_at` (`created_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci")
        && $db->query("CREATE TABLE IF NOT EXISTS `tg_hannah_questions` (
        `id` bigint unsigned NOT NULL AUTO_INCREMENT,
        `qkey` char(40) NOT NULL,
        `question` varchar(500) NOT NULL,
        `last_answer` text NOT NULL,
        `asked` int unsigned NOT NULL DEFAULT '1',
        `unsure` int unsigned NOT NULL DEFAULT '0',
        `status` varchar(10) NOT NULL DEFAULT 'new',
        `approved_question` varchar(500) NOT NULL DEFAULT '',
        `approved_answer` text NOT NULL,
        `approved_by` bigint unsigned NOT NULL DEFAULT '0',
        `approved_at` datetime DEFAULT NULL,
        `first_at` datetime NOT NULL,
        `last_at` datetime NOT NULL,
        PRIMARY KEY (`id`),
        UNIQUE KEY `qkey` (`qkey`),
        KEY `status_asked` (`status`,`asked`),
        KEY `last_at` (`last_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    if ($ok)
        @touch($mark);
}

// the website's CRM API key, checked the same way as the CRM's own API (crm/api)
function tgh_api_auth(): void
{
    $key = trim((string) ($_SERVER['HTTP_X_CRM_API_KEY'] ?? ''));
    if ($key === '')
        tgh_json(401, ['status' => 'error', 'message' => 'API key missing']);
    $rows = tgh_q('select id from crm_api_keys where key_hash=? and status=1 limit 1', 's', [hash('sha256', $key)]);
    if (!is_array($rows) || !$rows)
        tgh_json(401, ['status' => 'error', 'message' => 'Invalid API key']);
}

function tgh_staff(): bool
{
    return function_exists('isLoggedIn') && isLoggedIn();
}

// approving answers changes what Hannah tells every visitor: CRM admins only
function tgh_can_edit(): bool
{
    return tgh_staff() && (!function_exists('crmIsAdminUser') || crmIsAdminUser());
}

function tgh_user_id(): int
{
    return function_exists('currentUserId') ? (int) currentUserId() : 0;
}

// one wording of a question, however it was typed or heard: lower case, letters and digits only
function tgh_key(string $q): string
{
    $q = mb_strtolower($q, 'UTF-8');
    $q = preg_replace('/[^\p{L}\p{N}]+/u', ' ', $q) ?? $q;
    return sha1(trim($q));
}

// personal details never go into the learning list: numbers and emails are masked
function tgh_mask(string $s): string
{
    $s = preg_replace('/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i', '[email]', $s) ?? $s;
    $s = preg_replace('/\+?\d[\d\s-]{5,}\d/', '[number]', $s) ?? $s;
    return $s;
}

function tgh_text($s, int $max): string
{
    $s = trim(preg_replace('/\s+/u', ' ', strip_tags((string) $s)) ?? '');
    return mb_substr($s, 0, $max, 'UTF-8');
}

// old recordings go after KEEP_DAYS days; if they still take more than MAX_STORAGE, the oldest days go
function tgh_prune(): void
{
    $dir = tgh_dir();
    $cut = date('Ymd', strtotime('-' . TGH_KEEP_DAYS . ' days'));
    $days = glob($dir . '/[0-9]*', GLOB_ONLYDIR) ?: [];
    sort($days);
    $total = 0;
    foreach (tgh_q('select coalesce(sum(bytes),0) as b from tg_hannah_audio') ?: [] as $r)
        $total = (int) $r['b'];
    foreach ($days as $d) {
        $day = basename($d);
        if ($day >= $cut && $total <= TGH_MAX_STORAGE)
            break;
        foreach (glob($d . '/*') ?: [] as $f)
            @unlink($f);
        @rmdir($d);
        $from = substr($day, 0, 4) . '-' . substr($day, 4, 2) . '-' . substr($day, 6, 2);
        $gone = tgh_q('select coalesce(sum(bytes),0) as b from tg_hannah_audio where created_at>=? and created_at<date_add(?, interval 1 day)', 'ss', [$from, $from]);
        $total -= is_array($gone) && $gone ? (int) $gone[0]['b'] : 0;
        tgh_q('delete from tg_hannah_audio where created_at>=? and created_at<date_add(?, interval 1 day)', 'ss', [$from, $from]);
    }
    // questions asked once and never looked at are forgotten after 90 days
    tgh_q("delete from tg_hannah_questions where status='new' and asked<=1 and last_at<date_sub(now(), interval 90 day)");
}

function tgh_valid_ids(): array
{
    $c = strtolower((string) ($_GET['c'] ?? ''));
    $n = (int) ($_GET['n'] ?? 0);
    if (!preg_match('/^[a-z0-9]{8,40}$/', $c) || $n < 1 || $n > 999)
        return ['', 0];
    return [$c, $n];
}

/* ---- the website's calls ------------------------------------------------------------------- */

if ($tghApi) {
    header('X-Content-Type-Options: nosniff');
    tgh_api_auth();
    tgh_schema();

    if ($tghAction === 'learned') {
        $rows = tgh_q("select approved_question as q, approved_answer as a from tg_hannah_questions where status='approved' order by asked desc, id asc limit " . TGH_LEARNED_LIMIT);
        tgh_json(200, ['status' => 'success', 'data' => is_array($rows) ? $rows : []]);
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST')
        tgh_json(405, ['status' => 'error', 'message' => 'POST only']);

    if ($tghAction === 'audio') {
        [$c, $n] = tgh_valid_ids();
        if ($c === '')
            tgh_json(400, ['status' => 'error', 'message' => 'bad conversation or number']);
        $type = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
        if (!isset(TGH_TYPES[$type]))
            tgh_json(415, ['status' => 'error', 'message' => 'not a supported recording']);
        $body = (string) file_get_contents('php://input', false, null, 0, TGH_MAX_AUDIO + 1);
        if (strlen($body) > TGH_MAX_AUDIO)
            tgh_json(413, ['status' => 'error', 'message' => 'too large']);
        $magic = ['webm' => "\x1A\x45\xDF\xA3", 'ogg' => 'OggS'];
        $ext = TGH_TYPES[$type];
        $real = $ext === 'm4a' ? substr($body, 4, 4) === 'ftyp' : strncmp($body, $magic[$ext], 4) === 0;
        if (strlen($body) < 500 || !$real)
            tgh_json(415, ['status' => 'error', 'message' => 'not a recording']);
        $have = tgh_q('select id from tg_hannah_audio where conversation=? and turn=?', 'si', [$c, $n]);
        if (is_array($have) && $have)
            tgh_json(200, ['status' => 'success', 'duplicate' => true]);
        $day = date('Ymd');
        $dir = tgh_dir() . '/' . $day;
        if (!is_dir($dir))
            @mkdir($dir, 0750, true);
        $file = $day . '/' . $c . '-' . $n . '.' . $ext;
        if (@file_put_contents(tgh_dir() . '/' . $file, $body, LOCK_EX) !== strlen($body))
            tgh_json(500, ['status' => 'error', 'message' => 'could not save']);
        $now = date('Y-m-d H:i:s');
        if (tgh_q('insert ignore into tg_hannah_audio (conversation, turn, file, mime, bytes, created_at) values (?,?,?,?,?,?)', 'sissis', [$c, $n, $file, $type, strlen($body), $now]) === false)
            tgh_json(500, ['status' => 'error', 'message' => 'could not save']);
        if (mt_rand(1, 200) === 1)
            tgh_prune();
        tgh_json(200, ['status' => 'success']);
    }

    if ($tghAction === 'collect') {
        $in = json_decode((string) file_get_contents('php://input', false, null, 0, 200000), true);
        $pairs = is_array($in['pairs'] ?? null) ? array_slice($in['pairs'], 0, TGH_MAX_PAIRS) : [];
        $now = date('Y-m-d H:i:s');
        $saved = 0;
        foreach ($pairs as $p) {
            if (!is_array($p))
                continue;
            $q = tgh_mask(tgh_text($p['q'] ?? '', 500));
            $a = tgh_mask(tgh_text($p['a'] ?? '', 1500));
            if (mb_strlen($q, 'UTF-8') < 4 || !preg_match('/\p{L}/u', $q))
                continue;
            $unsure = !empty($p['unsure']) ? 1 : 0;
            $ok = tgh_q("insert into tg_hannah_questions (qkey, question, last_answer, asked, unsure, approved_answer, first_at, last_at)
                values (?,?,?,1,?, '', ?, ?)
                on duplicate key update asked=asked+1, unsure=unsure+values(unsure), last_at=values(last_at),
                last_answer=if(values(last_answer)<>'', values(last_answer), last_answer)",
                'sssiss', [tgh_key($q), $q, $a, $unsure, $now, $now]);
            if ($ok !== false)
                $saved++;
        }
        tgh_json(200, ['status' => 'success', 'saved' => $saved]);
    }
    tgh_json(404, ['status' => 'error', 'message' => 'unknown action']);
}

/* ---- CRM staff ----------------------------------------------------------------------------- */

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Cache-Control: private, no-store');
if (!tgh_staff()) {
    while (ob_get_level())
        ob_end_clean();
    header('Location: login');
    exit;
}
tgh_schema();

// the recording itself (with range requests, so it can be played from any point)
if ($tghAction === 'file') {
    [$c, $n] = tgh_valid_ids();
    $row = $c !== '' ? tgh_q('select file, mime, bytes from tg_hannah_audio where conversation=? and turn=?', 'si', [$c, $n]) : [];
    $path = is_array($row) && $row ? tgh_dir() . '/' . $row[0]['file'] : '';
    while (ob_get_level())
        ob_end_clean();
    if ($path === '' || !is_file($path)) {
        http_response_code(404);
        exit;
    }
    $size = filesize($path);
    $from = 0;
    $to = $size - 1;
    header('Content-Type: ' . $row[0]['mime']);
    header('Accept-Ranges: bytes');
    header('Content-Disposition: inline; filename="hannah-' . $c . '-' . $n . '.' . pathinfo($path, PATHINFO_EXTENSION) . '"');
    if (preg_match('/^bytes=(\d*)-(\d*)$/', (string) ($_SERVER['HTTP_RANGE'] ?? ''), $m)) {
        if ($m[1] === '' && $m[2] !== '') { $from = max(0, $size - (int) $m[2]); }
        else { $from = (int) $m[1]; if ($m[2] !== '') $to = min($to, (int) $m[2]); }
        if ($from > $to || $from >= $size) {
            http_response_code(416);
            header('Content-Range: bytes */' . $size);
            exit;
        }
        http_response_code(206);
        header('Content-Range: bytes ' . $from . '-' . $to . '/' . $size);
    }
    header('Content-Length: ' . ($to - $from + 1));
    $fh = fopen($path, 'rb');
    fseek($fh, $from);
    echo fread($fh, $to - $from + 1);
    fclose($fh);
    exit;
}

if (empty($_SESSION['tgh_csrf']))
    $_SESSION['tgh_csrf'] = bin2hex(random_bytes(16));
$csrf = (string) $_SESSION['tgh_csrf'];
$notice = '';

// approve / edit / ignore / reset / teach something new
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    if (!hash_equals($csrf, (string) ($_POST['csrf'] ?? '')))
        $notice = 'The page had expired, so nothing was changed. Please try again.';
    elseif (!tgh_can_edit())
        $notice = 'Only CRM admins can change what Hannah says.';
    else {
        $do = (string) ($_POST['do'] ?? '');
        $id = (int) ($_POST['id'] ?? 0);
        $q = tgh_text($_POST['question'] ?? '', 500);
        $ans = trim(mb_substr(strip_tags(str_replace("\r", '', (string) ($_POST['answer'] ?? ''))), 0, 1500, 'UTF-8'));
        $now = date('Y-m-d H:i:s');
        if (($do === 'approve' || $do === 'teach') && ($q === '' || $ans === ''))
            $notice = 'Please fill in both the question and the answer.';
        elseif ($do === 'approve' && $id > 0) {
            tgh_q("update tg_hannah_questions set status='approved', approved_question=?, approved_answer=?, approved_by=?, approved_at=? where id=?", 'ssisi', [$q, $ans, tgh_user_id(), $now, $id]);
            $notice = 'Approved. Hannah uses this answer from now on (within 10 minutes).';
        } elseif ($do === 'teach') {
            tgh_q("insert into tg_hannah_questions (qkey, question, last_answer, asked, unsure, status, approved_question, approved_answer, approved_by, approved_at, first_at, last_at)
                values (?,?,'',0,0,'approved',?,?,?,?,?,?)
                on duplicate key update status='approved', approved_question=values(approved_question), approved_answer=values(approved_answer), approved_by=values(approved_by), approved_at=values(approved_at)",
                'ssssisss', [tgh_key($q), $q, $q, $ans, tgh_user_id(), $now, $now, $now]);
            $notice = 'Saved. Hannah uses this answer from now on (within 10 minutes).';
        } elseif ($do === 'ignore' && $id > 0) {
            tgh_q("update tg_hannah_questions set status='ignored' where id=?", 'i', [$id]);
            $notice = 'Ignored. It will not be suggested again.';
        } elseif ($do === 'reset' && $id > 0) {
            tgh_q("update tg_hannah_questions set status='new' where id=?", 'i', [$id]);
            $notice = 'Moved back to "To review". Hannah no longer uses this answer.';
        }
    }
}

$tab = in_array($_GET['tab'] ?? '', ['approved', 'ignored', 'recordings'], true) ? (string) $_GET['tab'] : 'review';
$search = tgh_text($_GET['s'] ?? '', 100);
$like = '%' . $search . '%';
$canEdit = tgh_can_edit();
$counts = [];
foreach (tgh_q('select status, count(*) as n from tg_hannah_questions group by status') ?: [] as $r)
    $counts[$r['status']] = (int) $r['n'];
$audioCount = (int) ((tgh_q('select count(*) as n from tg_hannah_audio') ?: [['n' => 0]])[0]['n']);

if ($tab === 'recordings') {
    $rows = $search !== ''
        ? tgh_q('select * from tg_hannah_audio where conversation like ? order by id desc limit 200', 's', [$like])
        : tgh_q('select * from tg_hannah_audio order by id desc limit 200');
} else {
    $status = $tab === 'review' ? 'new' : $tab;
    $order = $tab === 'review' ? 'unsure>0 desc, asked desc, last_at desc' : 'asked desc, id desc';
    $rows = tgh_q("select * from tg_hannah_questions where status=? and (question like ? or approved_question like ?) order by $order limit 200", 'sss', [$status, $like, $like]);
}
$rows = is_array($rows) ? $rows : [];

if ($tghAction === 'play') {
    [$c, $n] = tgh_valid_ids();
    $one = $c !== '' ? tgh_q('select * from tg_hannah_audio where conversation=? and turn=?', 'si', [$c, $n]) : [];
}
while (ob_get_level())
    ob_end_clean();
header('Content-Type: text/html; charset=utf-8');
$tabs = ['review' => 'To review (' . ($counts['new'] ?? 0) . ')', 'approved' => 'Approved (' . ($counts['approved'] ?? 0) . ')', 'ignored' => 'Ignored (' . ($counts['ignored'] ?? 0) . ')', 'recordings' => 'Voice recordings (' . $audioCount . ')'];
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Hannah learning</title>
<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f2933;background:#f4f6f8}
.wrap{max-width:1100px;margin:0 auto;padding:20px}a{color:#0b5cad}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:6px}
h1{font-size:22px;margin:0}p.lead{margin:0 0 16px;color:#52606d}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}.tabs a{padding:7px 12px;border-radius:8px;text-decoration:none;background:#e4e7eb;color:#1f2933}.tabs a.on{background:#0b5cad;color:#fff}
.card{background:#fff;border:1px solid #d9e2ec;border-radius:10px;padding:14px;margin-bottom:12px}
.meta{font-size:13px;color:#52606d;display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.badge{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;background:#fde8e8;color:#9b1c1c}
label{display:block;font-size:13px;font-weight:600;margin:8px 0 3px}
input[type=text],textarea{width:100%;padding:8px 10px;border:1px solid #bcccdc;border-radius:7px;font:inherit}textarea{min-height:74px;resize:vertical}
.row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
button{font:inherit;padding:7px 14px;border-radius:7px;border:1px solid #bcccdc;background:#fff;cursor:pointer}button.go{background:#0b5cad;border-color:#0b5cad;color:#fff}
.notice{background:#e3f8ec;border:1px solid #9fe3bb;padding:10px 12px;border-radius:8px;margin:10px 0}
.empty{color:#52606d;padding:24px;text-align:center}
.said{white-space:pre-wrap;background:#f4f6f8;border-radius:7px;padding:8px 10px;margin:0}
audio{width:100%;max-width:420px}
form.search{display:flex;gap:8px;max-width:420px}
</style>
</head>
<body>
<div class="wrap">
<header>
  <h1>Hannah learning</h1>
  <a href="display?ga=queries">&larr; Back to the CRM</a>
</header>
<p class="lead">Everything visitors ask Hannah on the website collects here. Approve an answer and Hannah gives it from then on. She never learns anything that was not approved here.</p>
<?php if ($notice !== '') { ?><div class="notice"><?php echo h($notice); ?></div><?php } ?>

<?php if ($tghAction === 'play') { ?>
  <div class="card">
  <?php if (!empty($one)) { $r = $one[0]; ?>
    <div class="meta"><span><?php echo h($r['created_at']); ?></span><span>Conversation <?php echo h($r['conversation']); ?>, question <?php echo (int) $r['turn']; ?></span></div>
    <audio controls autoplay preload="auto" src="tg-hannah.php?a=file&amp;c=<?php echo h($r['conversation']); ?>&amp;n=<?php echo (int) $r['turn']; ?>"></audio>
    <p><a href="tg-hannah.php?a=file&amp;c=<?php echo h($r['conversation']); ?>&amp;n=<?php echo (int) $r['turn']; ?>" download>Download the recording</a></p>
  <?php } else { ?>
    <p>No recording was saved for this question. It may have been too short, or the visitor's device could not record while it was listening, or it was removed after <?php echo TGH_KEEP_DAYS; ?> days. What they said is always in the chat transcript.</p>
  <?php } ?>
  </div>
<?php } ?>

<nav class="tabs">
<?php foreach ($tabs as $k => $label) { ?><a class="<?php echo $tab === $k ? 'on' : ''; ?>" href="tg-hannah.php?tab=<?php echo h($k); ?>"><?php echo h($label); ?></a><?php } ?>
</nav>

<form class="search" method="get" action="tg-hannah.php">
  <input type="hidden" name="tab" value="<?php echo h($tab); ?>">
  <input type="text" name="s" value="<?php echo h($search); ?>" placeholder="<?php echo $tab === 'recordings' ? 'Conversation number' : 'Search questions'; ?>">
  <button type="submit">Search</button>
</form>

<?php if ($tab === 'review' && $canEdit) { ?>
  <details class="card" style="margin-top:12px">
    <summary><strong>Teach Hannah something new</strong></summary>
    <form method="post" action="tg-hannah.php?tab=approved">
      <input type="hidden" name="csrf" value="<?php echo h($csrf); ?>"><input type="hidden" name="do" value="teach">
      <label>Question</label><input type="text" name="question" maxlength="500" required>
      <label>Hannah's answer (spoken aloud: one or two short sentences)</label><textarea name="answer" maxlength="1500" required></textarea>
      <div class="row"><button class="go" type="submit">Save</button></div>
    </form>
  </details>
<?php } ?>
<?php if (!$canEdit) { ?><p class="notice">You can see what visitors ask. Only CRM admins can approve answers.</p><?php } ?>

<?php if (!$rows) { ?><div class="empty">Nothing here yet.</div><?php } ?>

<?php if ($tab === 'recordings') { foreach ($rows as $r) { ?>
  <div class="card">
    <div class="meta"><span><?php echo h($r['created_at']); ?></span><span>Conversation <?php echo h($r['conversation']); ?>, question <?php echo (int) $r['turn']; ?></span><span><?php echo round($r['bytes'] / 1024); ?> KB</span></div>
    <audio controls preload="none" src="tg-hannah.php?a=file&amp;c=<?php echo h($r['conversation']); ?>&amp;n=<?php echo (int) $r['turn']; ?>"></audio>
  </div>
<?php } } else { foreach ($rows as $r) { $approved = $r['status'] === 'approved'; ?>
  <div class="card">
    <div class="meta">
      <span>Asked <?php echo (int) $r['asked']; ?> time<?php echo (int) $r['asked'] === 1 ? '' : 's'; ?></span>
      <?php if ((int) $r['unsure'] > 0 && !$approved) { ?><span class="badge">Hannah could not fully answer this</span><?php } ?>
      <span>Last asked <?php echo h($r['last_at']); ?></span>
    </div>
    <?php if ($canEdit && $r['status'] !== 'ignored') { ?>
    <form method="post" action="tg-hannah.php?tab=<?php echo h($tab); ?>">
      <input type="hidden" name="csrf" value="<?php echo h($csrf); ?>"><input type="hidden" name="id" value="<?php echo (int) $r['id']; ?>">
      <label>Question</label><input type="text" name="question" maxlength="500" value="<?php echo h($approved ? $r['approved_question'] : $r['question']); ?>">
      <label><?php echo $approved ? 'Approved answer' : 'Answer (Hannah\'s last reply, edit it before approving)'; ?></label>
      <textarea name="answer" maxlength="1500"><?php echo h($approved ? $r['approved_answer'] : $r['last_answer']); ?></textarea>
      <div class="row">
        <button class="go" type="submit" name="do" value="approve"><?php echo $approved ? 'Save changes' : 'Approve'; ?></button>
        <?php if ($approved) { ?><button type="submit" name="do" value="reset">Stop using this answer</button>
        <?php } else { ?><button type="submit" name="do" value="ignore">Ignore</button><?php } ?>
      </div>
    </form>
    <?php } else { ?>
      <p><strong><?php echo h($approved ? $r['approved_question'] : $r['question']); ?></strong></p>
      <p class="said"><?php echo h($approved ? $r['approved_answer'] : $r['last_answer']); ?></p>
      <?php if ($canEdit) { ?><form method="post" action="tg-hannah.php?tab=ignored"><input type="hidden" name="csrf" value="<?php echo h($csrf); ?>"><input type="hidden" name="id" value="<?php echo (int) $r['id']; ?>"><div class="row"><button type="submit" name="do" value="reset">Move back to review</button></div></form><?php } ?>
    <?php } ?>
  </div>
<?php } } ?>
</div>
</body>
</html>
