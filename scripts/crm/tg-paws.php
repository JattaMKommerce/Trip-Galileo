<?php
/**
 * CRM → Paws: requests to travel with a pet, sent from the website's form (/pet-friendly), with the pet's papers.
 *
 * Copied to crm/tg-paws.php by the website deploy; the menu item is added by tg-paws-menu.php. The requests and
 * papers are saved by TripGalileo_Platform (server/src/paws/service.ts): tables tg_paws and tg_paw_papers, files in
 * its private upload folder outside public_html. They are only ever shown here, to signed-in CRM users.
 *
 *   Who: everyone who may view Queries sees Paws; who may edit Queries changes it; only an admin deletes a request.
 *   tg-paws.php          the list      ?id=<n> one request      ?paper=<n> one paper (the file)
 */
include __DIR__ . '/inc.php';

const TGW_STATUS = ['new' => 'New', 'contacted' => 'Contacted', 'papers' => 'Waiting for papers', 'booked' => 'Booked', 'closed' => 'Closed'];
const TGW_TRIP = ['in' => 'Within India', 'out' => 'From India to abroad', 'to' => 'From abroad to India'];
const TGW_NEED = ['flight' => 'Flight', 'cab' => 'Cab', 'stay' => 'Pet-friendly stay', 'papers' => 'Help with papers'];
const TGW_SEAT = ['cabin' => 'With the owner in the cabin', 'hold' => 'In the hold', 'advise' => 'Wants our advice'];
const TGW_PAPER = ['vaccination' => 'Vaccination record (rabies)', 'health' => 'Vet health / fit-to-fly certificate', 'photo' => 'Photo of the pet', 'owner_id' => "Owner's ID or passport",
    'ticket' => 'Ticket or booking', 'microchip' => 'Microchip certificate', 'titre' => 'Rabies titre test', 'permit' => 'Import permit of the country', 'aqcs' => 'AQCS certificate or NOC', 'other' => 'Other'];

function tgw_h($s): string { return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8'); }
/** prepared query → rows (select), true (other statements) or false */
function tgw_q(string $sql, string $types = '', array $args = [])
{
    $c = function_exists('db') ? db() : null;
    $st = $c instanceof mysqli ? $c->prepare($sql) : false;
    if (!$st) return false;
    if ($types !== '') $st->bind_param($types, ...$args);
    if (!$st->execute()) return false;
    $res = $st->get_result();
    return $res === false ? true : $res->fetch_all(MYSQLI_ASSOC);
}
function tgw_file(string $stored): string
{
    if (!preg_match('/^[\w-]+\.(pdf|jpg|png|webp)$/', $stored)) return '';
    $dir = getenv('TG_PAWS_FILES') ?: dirname(__DIR__, 4) . '/tg-platform-data/uploads';
    return $dir . '/' . $stored;
}
/** which papers this trip needs; the same list as the website's form (src/data/pawPapers.ts) */
function tgw_must(array $r): array
{
    $fly = in_array('flight', explode(',', $r['needs']), true);
    $k = ['vaccination', 'photo'];
    if ($fly || $r['trip'] !== 'in') array_push($k, 'health', 'owner_id');
    if ($r['trip'] !== 'in') array_push($k, 'microchip', 'aqcs');
    return $k;
}
function tgw_wa(string $m): string { $d = preg_replace('/\D/', '', $m); return strlen($d) === 11 && $d[0] === '0' ? '91' . substr($d, 1) : (strlen($d) === 10 && $m[0] !== '+' ? '91' . $d : $d); }
function tgw_date(?string $d, bool $time = false): string { return $d ? date($time ? 'j M Y, g:i a' : 'j M Y', strtotime($d)) : '—'; }

header('X-Frame-Options: SAMEORIGIN');
if (!isLoggedIn()) { while (ob_get_level()) ob_end_clean(); header('Location: login'); exit; }
$tgwAdmin = function_exists('crmIsAdminUser') && crmIsAdminUser();
$tgwCan = function (string $a) use ($tgwAdmin) { return $tgwAdmin || (function_exists('crmCanModuleAction') && crmCanModuleAction('opportunities', $a)); };
$tgwView = $tgwCan('view');
$tgwEdit = $tgwCan('edit');

if (isset($_GET['paper'])) {
    $p = $tgwView ? (tgw_q('select * from tg_paw_papers where id=?', 'i', [(int) $_GET['paper']]) ?: []) : [];
    $path = $p ? tgw_file($p[0]['stored_name']) : '';
    while (ob_get_level()) ob_end_clean();
    if ($path === '' || !is_file($path)) { http_response_code(404); header('Content-Type: text/plain'); echo 'This paper was not found.'; exit; }
    header('Content-Type: ' . $p[0]['mime']);
    header('Content-Length: ' . filesize($path));
    header('Content-Disposition: ' . (isset($_GET['save']) ? 'attachment' : 'inline') . '; filename="' . preg_replace('/[^\w.\- ()]/', '_', $p[0]['original_name']) . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    readfile($path);
    exit;
}

if (empty($_SESSION['tg_paws_csrf'])) $_SESSION['tg_paws_csrf'] = bin2hex(random_bytes(16));
$tgwCsrf = $_SESSION['tg_paws_csrf'];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $id = (int) ($_POST['id'] ?? 0);
    $go = 'tg-paws.php?id=' . $id;
    if (!hash_equals($tgwCsrf, (string) ($_POST['csrf'] ?? ''))) $go .= '&m=old';
    elseif (($_POST['do'] ?? '') === 'delete' && $tgwAdmin) {
        $files = tgw_q('select stored_name from tg_paw_papers where paw_id=?', 'i', [$id]);
        if (is_array($files) && tgw_q('delete from tg_paws where id=?', 'i', [$id])) {
            foreach ($files as $f) { $path = tgw_file($f['stored_name']); if ($path !== '' && is_file($path)) @unlink($path); }
            $go = 'tg-paws.php?m=deleted';
        }
    } elseif (($_POST['do'] ?? '') === 'save' && $tgwEdit && isset(TGW_STATUS[$_POST['status'] ?? ''])) {
        $u = tgw_q('select display_name, email from users where id=?', 'i', [(int) crmUserId()]) ?: [];
        $by = $u ? (string) ($u[0]['display_name'] ?: $u[0]['email']) : '';
        $ok = tgw_q('update tg_paws set status=?, staff_note=?, updated_by=?, updated_at=? where id=?', 'ssssi', [$_POST['status'], mb_substr(trim((string) ($_POST['note'] ?? '')), 0, 2000), mb_substr($by, 0, 120), date('Y-m-d H:i:s'), $id]);
        $go .= $ok ? '&m=saved' : '&m=fail';
    } else $go .= '&m=no';
    while (ob_get_level()) ob_end_clean();
    header('Location: ' . $go);
    exit;
}

$tgwSay = ['saved' => 'Saved.', 'deleted' => 'The request and its papers were deleted.', 'old' => 'This page was open too long. Please try again.', 'fail' => 'Could not save. Please try again.', 'no' => 'You do not have access to do this.'][$_GET['m'] ?? ''] ?? '';
$one = [];
$papers = [];
$list = [];
$count = [];
$ready = function_exists('tableExists') ? tableExists('tg_paws') : true;
$filter = isset(TGW_STATUS[$_GET['f'] ?? '']) ? $_GET['f'] : '';
$search = mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 80);
$page = max(1, (int) ($_GET['p'] ?? 1));
$per = 50;
$total = 0;
if ($tgwView && $ready) {
    if (isset($_GET['id'])) {
        $one = (tgw_q('select * from tg_paws where id=?', 'i', [(int) $_GET['id']]) ?: [])[0] ?? [];
        if ($one) $papers = tgw_q('select * from tg_paw_papers where paw_id=? order by id', 'i', [(int) $one['id']]) ?: [];
    } else {
        foreach (tgw_q('select status, count(*) n from tg_paws group by status') ?: [] as $r) $count[$r['status']] = (int) $r['n'];
        $w = '1=1'; $t = ''; $a = [];
        if ($filter !== '') { $w .= ' and status=?'; $t .= 's'; $a[] = $filter; }
        if ($search !== '') {
            $w .= ' and (name like ? or mobile like ? or email like ? or from_place like ? or to_place like ? or pets like ? or concat("PAW", lpad(id,5,"0")) = ?)';
            $like = '%' . addcslashes($search, '%_\\') . '%'; $t .= 'sssssss'; array_push($a, $like, $like, $like, $like, $like, $like, strtoupper($search));
        }
        $total = (int) ((tgw_q("select count(*) n from tg_paws where $w", $t, $a) ?: [['n' => 0]])[0]['n']);
        $list = tgw_q("select p.*, (select group_concat(distinct d.kind) from tg_paw_papers d where d.paw_id=p.id) as have from tg_paws p where $w order by id desc limit " . (($page - 1) * $per) . ", $per", $t, $a) ?: [];
    }
}
$tgwRef = fn($r) => 'PAW' . str_pad((string) $r['id'], 5, '0', STR_PAD_LEFT);
$tgwPets = fn($r) => array_filter((array) json_decode((string) $r['pets'], true), 'is_array');
$tgwUrl = fn(array $p) => 'tg-paws.php?' . http_build_query(array_filter($p + ['f' => $filter, 'q' => $search], fn($v) => $v !== '' && $v !== null));

$topPageName = 'Paws';
$activeModule = 'tg_paws';
$_GET['ga'] = 'website_settings';   // the CRM menu shows no second panel for this page
while (ob_get_level()) ob_end_clean();
header('Content-Type: text/html; charset=utf-8');
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="same-origin">
<title><?php echo tgw_h(($crmTitle ?? 'CRM') . ' - Paws'); ?></title>
<?php include __DIR__ . '/headerinc.php'; ?>
<style>
.tgw{padding:22px 26px 40px;color:#26233A;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.tgw a{color:#5D5699}
.tgw-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:18px}
.tgw-head h1{margin:0;font-size:24px;font-weight:700;display:flex;align-items:center;gap:10px}
.tgw-head h1 svg{width:38px;height:38px;padding:9px;border-radius:11px;background:#EFEDF8;color:#5D5699}
.tgw-head p{margin:4px 0 0;color:#6B6880;font-size:14px}
.tgw-btn{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px;border-radius:10px;border:1px solid #DDD9EE;background:#fff;color:#26233A!important;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer}
.tgw-btn.is-main{background:#5D5699;border-color:#5D5699;color:#fff!important}
.tgw-btn.is-red{color:#B3261E!important}
.tgw-tools{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin:4px 0 12px}
.tgw-chips{display:flex;gap:6px;flex-wrap:wrap}.tgw-chips a{padding:7px 12px;border-radius:999px;background:#F1F0F7;color:#26233A!important;text-decoration:none;font-size:13.5px;font-weight:600}.tgw-chips a.on{background:#26233A;color:#fff!important}
.tgw-search{display:flex;gap:8px}.tgw-search input{height:38px;width:270px;max-width:60vw;border:1px solid #DDD9EE;border-radius:10px;padding:0 12px;font-size:14px}
.tgw-wrap{overflow-x:auto;border:1px solid #E8E6F2;border-radius:14px;background:#fff}
.tgw-table{width:100%;border-collapse:collapse;font-size:14px}
.tgw-table th{background:#F8F7FC;text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#6B6880;font-weight:700;padding:10px 12px;border-bottom:1px solid #E8E6F2;white-space:nowrap}
.tgw-table td{padding:11px 12px;border-bottom:1px solid #F1F0F7;vertical-align:top}.tgw-table tr:last-child td{border-bottom:0}.tgw-table tbody tr{cursor:pointer}.tgw-table tbody tr:hover td{background:#FBFAFE}
.tgw-table small{display:block;color:#6B6880;font-size:12.5px;margin-top:1px}
.tgw-pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#F1F0F7;color:#4B4866;white-space:nowrap}
.tgw-pill.new{background:#FFF1D6;color:#7A4B00}.tgw-pill.papers{background:#E6F0FF;color:#1C4B8F}.tgw-pill.booked,.tgw-pill.in{background:#E2F5EA;color:#17653A}.tgw-pill.need{background:#FDE9E7;color:#9B231B}
.tgw-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-bottom:12px}
.tgw-card{background:#fff;border:1px solid #E8E6F2;border-radius:14px;padding:16px}.tgw-card h2{font-size:15px;font-weight:700;margin:0 0 12px}
.tgw-dl{display:grid;grid-template-columns:110px 1fr;gap:7px 12px;font-size:14px;margin:0}.tgw-dl dt{color:#6B6880;font-weight:500}.tgw-dl dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.tgw-pet+.tgw-pet{border-top:1px solid #F1F0F7;margin-top:10px;padding-top:10px}
.tgw-papers{list-style:none;margin:0;padding:0}.tgw-papers li{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:9px 0;border-bottom:1px solid #F1F0F7;font-size:14px}.tgw-papers li:last-child{border:0}.tgw-papers a{display:block;font-size:13px;overflow-wrap:anywhere}.tgw-papers a i{margin-right:4px}
.tgw textarea,.tgw select{width:100%;border:1px solid #DDD9EE;border-radius:10px;padding:9px 12px;font-size:14px;font-family:inherit;background:#fff}.tgw textarea{min-height:90px;margin:10px 0}
.tgw-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.tgw-say{background:#E2F5EA;color:#17653A;border-radius:10px;padding:10px 14px;font-size:14px;font-weight:600;margin-bottom:14px}
.tgw-empty{text-align:center;padding:40px 20px;color:#6B6880}
@media(max-width:700px){.tgw{padding:16px 12px 32px}}
</style>
</head>
<body class="<?php echo tgw_h(function_exists('crmThemeBodyClass') ? crmThemeBodyClass() : ''); ?>">
<?php include __DIR__ . '/header.php'; ?>
<div class="crm-layout no-second-panel">
<?php
// the CRM's own left menu, with this page marked as the open one
ob_start();
include __DIR__ . '/left.php';
$menu = (string) ob_get_clean();
$menu = preg_replace('/(class="main-menu-item) active/', '$1 ', $menu) ?? $menu;
echo str_replace('href="tg-paws.php" class="main-menu-item ', 'href="tg-paws.php" class="main-menu-item active ', $menu);
$paw = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><ellipse cx="3" cy="7" rx="1.5" ry="2"/><ellipse cx="6.1" cy="3.6" rx="1.6" ry="2.2"/><ellipse cx="9.9" cy="3.6" rx="1.6" ry="2.2"/><ellipse cx="13" cy="7" rx="1.5" ry="2"/><path d="M8 7.2c-2.2 0-4.3 2.5-4.3 4.6 0 1.4 1 2.2 2.2 2.2.8 0 1.3-.4 2.1-.4s1.3.4 2.1.4c1.2 0 2.2-.8 2.2-2.2 0-2.1-2.1-4.6-4.3-4.6z"/></svg>';
?>
<div class="content-area">
<div class="tgw">
<?php if ($tgwSay !== '') { ?><div class="tgw-say" role="status"><?php echo tgw_h($tgwSay); ?></div><?php } ?>
<?php if (!$tgwView) { ?>
  <div class="tgw-card tgw-empty">You do not have access to Paws. It opens for everyone who can view Queries.</div>
<?php } elseif (!$ready) { ?>
  <div class="tgw-card tgw-empty">Paws is being set up. Please try again in a few minutes.</div>
<?php } elseif (isset($_GET['id']) && !$one) { ?>
  <div class="tgw-card tgw-empty">This request was not found. <a href="tg-paws.php">See all requests</a></div>
<?php } elseif ($one) { $r = $one; $by = []; foreach ($papers as $p) $by[$p['kind']][] = $p; $must = tgw_must($r); $miss = array_values(array_diff($must, array_keys($by)));
  $link = 'https://' . preg_replace('/[^A-Za-z0-9.:\-]/', '', (string) ($_SERVER['HTTP_HOST'] ?? 'tripgalileo.com')) . '/pet-friendly#papers=' . $r['token'];
  $first = explode(' ', $r['name'])[0];
  $msg = "Hi $first, this is TripGalileo about your trip with your pet to {$r['to_place']} (" . $tgwRef($r) . ').'
      . ($miss ? "\n\nWe still need:\n" . implode("\n", array_map(fn($k) => '- ' . TGW_PAPER[$k], $miss)) . "\n\nYou can add them here, it is private:\n$link" : ''); ?>
  <div class="tgw-head">
    <div><h1><?php echo $paw; ?><?php echo tgw_h($r['name']); ?></h1>
      <p><?php echo tgw_h($tgwRef($r)); ?> · sent <?php echo tgw_h(tgw_date($r['created_at'], true)); ?> · <span class="tgw-pill <?php echo tgw_h($r['status']); ?>"><?php echo tgw_h(TGW_STATUS[$r['status']] ?? $r['status']); ?></span></p></div>
    <div class="tgw-row"><a class="tgw-btn" href="tg-paws.php"><i class="bi bi-arrow-left"></i> All requests</a>
      <a class="tgw-btn is-main" target="_blank" rel="noopener" href="https://wa.me/<?php echo tgw_h(tgw_wa($r['mobile'])); ?>?text=<?php echo tgw_h(rawurlencode($msg)); ?>"><i class="bi bi-whatsapp"></i> <?php echo $miss ? 'Ask for missing papers' : 'WhatsApp'; ?></a></div>
  </div>
  <div class="tgw-two">
    <div class="tgw-card"><h2>Owner and trip</h2><dl class="tgw-dl">
      <dt>WhatsApp</dt><dd><a href="tel:<?php echo tgw_h($r['mobile']); ?>"><?php echo tgw_h($r['mobile']); ?></a></dd>
      <dt>Email</dt><dd><?php echo $r['email'] !== '' ? '<a href="mailto:' . tgw_h($r['email']) . '">' . tgw_h($r['email']) . '</a>' : '—'; ?></dd>
      <dt>Trip</dt><dd><?php echo tgw_h(TGW_TRIP[$r['trip']] ?? ''); ?></dd>
      <dt>From, to</dt><dd><?php echo tgw_h($r['from_place'] . ' to ' . $r['to_place']); ?></dd>
      <dt>Travel date</dt><dd><?php echo tgw_h(tgw_date($r['travel_date'])); ?></dd>
      <dt>Return</dt><dd><?php echo tgw_h(tgw_date($r['return_date'])); ?></dd>
      <dt>People</dt><dd><?php echo (int) $r['people']; ?></dd>
      <dt>Needs</dt><dd><?php echo tgw_h(implode(', ', array_map(fn($n) => TGW_NEED[$n] ?? $n, array_filter(explode(',', $r['needs']))))); ?></dd>
      <?php if ($r['seat'] !== '') { ?><dt>Pet flies</dt><dd><?php echo tgw_h(TGW_SEAT[$r['seat']] ?? ''); ?></dd><?php } ?>
      <?php if ($r['carrier'] !== '') { ?><dt>Carrier</dt><dd><?php echo $r['carrier'] === 'yes' ? 'Has one' : 'Does not have one yet'; ?></dd><?php } ?>
      <?php if ($r['notes'] !== '') { ?><dt>Notes</dt><dd><?php echo tgw_h($r['notes']); ?></dd><?php } ?>
    </dl></div>
    <div class="tgw-card"><h2>Pet</h2>
      <?php foreach ($tgwPets($r) as $p) { ?><div class="tgw-pet"><dl class="tgw-dl">
        <dt>Name</dt><dd><?php echo tgw_h(($p['name'] ?? '') ?: '—'); ?></dd><dt>Pet</dt><dd><?php echo tgw_h(($p['kind'] ?? '') . ', ' . ($p['breed'] ?? '')); ?></dd>
        <dt>Age</dt><dd><?php echo tgw_h($p['age'] ?? ''); ?></dd><dt>Sex</dt><dd><?php echo tgw_h(($p['sex'] ?? '') ?: '—'); ?></dd><dt>Weight</dt><dd><?php echo tgw_h($p['weight'] ?? ''); ?> kg</dd></dl></div><?php } ?>
    </div>
    <div class="tgw-card"><h2>Papers</h2><ul class="tgw-papers">
      <?php foreach (TGW_PAPER as $k => $label) { $need = in_array($k, $must, true); if (empty($by[$k]) && !$need) continue; ?>
        <li><div><b><?php echo tgw_h($label); ?></b><?php foreach ($by[$k] ?? [] as $p) { ?><a href="tg-paws.php?paper=<?php echo (int) $p['id']; ?>" target="_blank" rel="noopener"><i class="bi bi-file-earmark-text"></i><?php echo tgw_h($p['original_name']); ?></a><?php } ?></div>
        <span class="tgw-pill <?php echo empty($by[$k]) ? 'need' : 'in'; ?>"><?php echo empty($by[$k]) ? 'Missing' : 'Received'; ?></span></li>
      <?php } ?></ul></div>
    <?php if ($tgwEdit) { ?>
    <div class="tgw-card"><h2>Our work on it</h2><form method="post" action="tg-paws.php">
      <input type="hidden" name="csrf" value="<?php echo tgw_h($tgwCsrf); ?>"><input type="hidden" name="id" value="<?php echo (int) $r['id']; ?>"><input type="hidden" name="do" value="save">
      <select name="status" aria-label="Status"><?php foreach (TGW_STATUS as $k => $l) { ?><option value="<?php echo $k; ?>"<?php echo $k === $r['status'] ? ' selected' : ''; ?>><?php echo tgw_h($l); ?></option><?php } ?></select>
      <textarea name="note" maxlength="2000" placeholder="Notes for the team (the customer does not see them)"><?php echo tgw_h($r['staff_note']); ?></textarea>
      <button class="tgw-btn is-main" type="submit">Save</button>
      <?php if ($r['updated_by'] !== '') { ?><small style="color:#6B6880;margin-left:8px">Last changed by <?php echo tgw_h($r['updated_by']); ?></small><?php } ?>
    </form>
    <?php if ($tgwAdmin) { ?><form method="post" action="tg-paws.php" style="margin-top:14px" onsubmit="return confirm('Delete this request and all its papers? This cannot be undone.')">
      <input type="hidden" name="csrf" value="<?php echo tgw_h($tgwCsrf); ?>"><input type="hidden" name="id" value="<?php echo (int) $r['id']; ?>"><input type="hidden" name="do" value="delete"><button class="tgw-btn is-red" type="submit"><i class="bi bi-trash"></i> Delete request</button></form><?php } ?>
    </div><?php } ?>
  </div>
<?php } else { ?>
  <div class="tgw-head"><div><h1><?php echo $paw; ?>Paws</h1><p>People who want to travel with their pet, from the form on the website.</p></div>
    <a class="tgw-btn" href="/pet-friendly" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> Open the form</a></div>
  <div class="tgw-tools">
    <div class="tgw-chips"><a class="<?php echo $filter === '' ? 'on' : ''; ?>" href="<?php echo tgw_h($tgwUrl(['f' => ''])); ?>">All <?php echo array_sum($count); ?></a>
      <?php foreach (TGW_STATUS as $k => $l) { ?><a class="<?php echo $filter === $k ? 'on' : ''; ?>" href="<?php echo tgw_h($tgwUrl(['f' => $k])); ?>"><?php echo tgw_h($l . ' ' . ($count[$k] ?? 0)); ?></a><?php } ?></div>
    <form class="tgw-search" method="get" action="tg-paws.php"><?php if ($filter !== '') { ?><input type="hidden" name="f" value="<?php echo tgw_h($filter); ?>"><?php } ?>
      <input type="search" name="q" value="<?php echo tgw_h($search); ?>" placeholder="Name, number, city, breed or PAW number" aria-label="Search"><button class="tgw-btn" type="submit" aria-label="Search"><i class="bi bi-search"></i></button></form>
  </div>
  <?php if ($list) { ?>
  <div class="tgw-wrap"><table class="tgw-table"><thead><tr><th>Owner</th><th>Pet</th><th>Trip</th><th>Travel date</th><th>Papers</th><th>Status</th><th>Sent</th></tr></thead><tbody>
    <?php foreach ($list as $r) { $have = array_filter(explode(',', (string) $r['have'])); $must = tgw_must($r); $in = count(array_intersect($must, $have)); $pets = $tgwPets($r); $p = $pets[0] ?? []; ?>
    <tr onclick="if(!event.target.closest('a'))location.href='tg-paws.php?id=<?php echo (int) $r['id']; ?>'">
      <td><a href="tg-paws.php?id=<?php echo (int) $r['id']; ?>"><b><?php echo tgw_h($r['name']); ?></b></a><small><?php echo tgw_h($r['mobile']); ?></small></td>
      <td><?php echo tgw_h(($p['breed'] ?? '') . (count($pets) > 1 ? ' + ' . (count($pets) - 1) . ' more' : '')); ?><small><?php echo tgw_h(($p['kind'] ?? '') . ', ' . ($p['weight'] ?? '') . ' kg'); ?></small></td>
      <td><?php echo tgw_h($r['from_place'] . ' to ' . $r['to_place']); ?><small><?php echo tgw_h(TGW_TRIP[$r['trip']] ?? ''); ?></small></td>
      <td><?php echo tgw_h(tgw_date($r['travel_date'])); ?></td>
      <td><span class="tgw-pill <?php echo $in >= count($must) ? 'in' : 'need'; ?>"><?php echo $in . ' of ' . count($must); ?></span></td>
      <td><span class="tgw-pill <?php echo tgw_h($r['status']); ?>"><?php echo tgw_h(TGW_STATUS[$r['status']] ?? $r['status']); ?></span></td>
      <td><?php echo tgw_h(tgw_date($r['created_at'])); ?><small><?php echo tgw_h($tgwRef($r)); ?></small></td>
    </tr><?php } ?></tbody></table></div>
  <?php if ($total > $per) { ?><div class="tgw-row" style="justify-content:flex-end;margin-top:12px"><?php if ($page > 1) { ?><a class="tgw-btn" href="<?php echo tgw_h($tgwUrl(['p' => $page - 1])); ?>">Previous</a><?php } ?>
    page <?php echo $page; ?> of <?php echo (int) ceil($total / $per); ?><?php if ($page * $per < $total) { ?><a class="tgw-btn" href="<?php echo tgw_h($tgwUrl(['p' => $page + 1])); ?>">Next</a><?php } ?></div><?php } ?>
  <?php } else { ?><div class="tgw-card tgw-empty"><?php echo $filter !== '' || $search !== '' ? 'Nothing matches.' : 'No requests yet. They appear here as soon as someone fills in the form.'; ?></div><?php } ?>
<?php } ?>
</div>
</div>
</div>
<?php include __DIR__ . '/footerinc.php'; ?>
</body>
</html>
