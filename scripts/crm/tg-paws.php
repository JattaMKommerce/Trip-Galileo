<?php
/**
 * CRM → Paws: requests to travel with a pet, sent from the website (/pet-friendly): pets, papers, the transport
 * company's answer, and the travel rules.
 *
 * Copied to crm/tg-paws.php by the website deploy; the menu item is added by tg-paws-menu.php. This page only checks who
 * is signed in and gives the browser a pass for four hours (table pet_staff_passes, only its hash is kept). Everything
 * else is TripGalileo_Platform (server/src/pets/admin.ts), which checks the pass and what the person may do each time.
 *
 *   Who: everyone who may view Queries sees Paws; who may edit Queries works on it; only an admin changes the rules.
 *   tg-paws.php#<id> opens one request, tg-paws.php#rules the travel rules
 */
include __DIR__ . '/inc.php';
function tgw_h($s): string { return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8'); }

header('X-Frame-Options: SAMEORIGIN');
if (!isLoggedIn()) { while (ob_get_level()) ob_end_clean(); header('Location: login'); exit; }
$tgwAdmin = function_exists('crmIsAdminUser') && crmIsAdminUser();
$tgwCan = function (string $a) use ($tgwAdmin) { return $tgwAdmin || (function_exists('crmCanModuleAction') && crmCanModuleAction('opportunities', $a)); };
$tgwView = $tgwCan('view');
$tgwPass = '';
if ($tgwView && (!function_exists('tableExists') || tableExists('pet_staff_passes'))) {
    try {
        $c = db();
        $uid = (int) crmUserId();
        $st = $c->prepare('select display_name, email from users where id=?');
        $st->bind_param('i', $uid);
        $st->execute();
        $u = $st->get_result()->fetch_assoc() ?: [];
        $name = mb_substr((string) (($u['display_name'] ?? '') ?: ($u['email'] ?? '')), 0, 120);
        $pass = bin2hex(random_bytes(32));
        $hash = hash('sha256', $pass);
        // the platform keeps Indian time
        $now = new DateTime('now', new DateTimeZone('Asia/Kolkata'));
        $old = $now->format('Y-m-d H:i:s');
        $until = $now->modify('+4 hours')->format('Y-m-d H:i:s');
        $edit = $tgwCan('edit') ? 1 : 0;
        $adm = $tgwAdmin ? 1 : 0;
        $st = $c->prepare('delete from pet_staff_passes where expires_at < ?');
        $st->bind_param('s', $old);
        $st->execute();
        $st = $c->prepare('insert into pet_staff_passes (token_hash, user_id, name, can_edit, is_admin, expires_at) values (?,?,?,?,?,?)');
        $st->bind_param('sisiis', $hash, $uid, $name, $edit, $adm, $until);
        if ($st->execute()) $tgwPass = $pass;
    } catch (\Throwable $e) { error_log('tg-paws: ' . $e->getMessage()); }
}

$topPageName = 'Paws';
$activeModule = 'tg_paws';
$_GET['ga'] = 'website_settings';   // the CRM menu shows no second panel for this page
while (ob_get_level()) ob_end_clean();
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: private, no-store');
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
.tgw-two{columns:330px;column-gap:12px}.tgw-two>.tgw-card{break-inside:avoid;margin-bottom:12px}
.tgw-card{background:#fff;border:1px solid #E8E6F2;border-radius:14px;padding:16px}.tgw-card h2{font-size:15px;font-weight:700;margin:0 0 12px}
.tgw-dl{display:grid;grid-template-columns:110px 1fr;gap:7px 12px;font-size:14px;margin:0}.tgw-dl dt{color:#6B6880;font-weight:500}.tgw-dl dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.tgw-pet+.tgw-pet{border-top:1px solid #F1F0F7;margin-top:10px;padding-top:10px}
.tgw-papers{list-style:none;margin:0;padding:0}.tgw-papers li{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:9px 0;border-bottom:1px solid #F1F0F7;font-size:14px}.tgw-papers li:last-child{border:0}.tgw-papers a{display:block;font-size:13px;overflow-wrap:anywhere}.tgw-papers a i{margin-right:4px}
.tgw textarea,.tgw select{width:100%;border:1px solid #DDD9EE;border-radius:10px;padding:9px 12px;font-size:14px;font-family:inherit;background:#fff}.tgw textarea{min-height:90px;margin:10px 0}
.tgw-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.tgw-say{background:#E2F5EA;color:#17653A;border-radius:10px;padding:10px 14px;font-size:14px;font-weight:600;margin-bottom:14px}
.tgw-empty{text-align:center;padding:40px 20px;color:#6B6880}
@media(max-width:700px){.tgw{padding:16px 12px 32px}}
.tgw-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:10px 0}.tgw-form label{font-size:12.5px;color:#6B6880;font-weight:600}.tgw-form .wide{grid-column:1/-1}
.tgw input[type=text],.tgw input[type=date],.tgw input[type=number]{width:100%;height:38px;border:1px solid #DDD9EE;border-radius:10px;padding:0 10px;font-size:14px;background:#fff;color:#26233A}
.tgw-form textarea{margin:0;min-height:60px}.tgw .is-bad{border-color:#D92D20!important;outline:1px solid #D92D20}
.tgw-tools select,.tgw-tools input[type=date]{width:auto;height:38px}.tgw-tick{display:flex!important;gap:8px;align-items:flex-start;color:#26233A!important}
.tgw-red{color:#B3261E!important}.tgw-say.is-err{background:#FDE9E7;color:#9B231B}.tgw-say:empty{display:none}
.tgw-pill.docs_pending,.tgw-pill.rejected,.tgw-pill.replace,.tgw-pill.expired,.tgw-pill.missing,.tgw-pill.stop{background:#FDE9E7;color:#9B231B}.tgw-pill.submitted,.tgw-pill.uploaded,.tgw-pill.review,.tgw-pill.verifying,.tgw-pill.awaiting{background:#FFF1D6;color:#7A4B00}.tgw-pill.verified,.tgw-pill.docs_verified,.tgw-pill.approved,.tgw-pill.confirmed,.tgw-pill.completed,.tgw-pill.ok{background:#E2F5EA;color:#17653A}
.tgw-photos{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.tgw-photos button{border:0;padding:0!important;background:#F1F0F7;border-radius:10px!important;width:84px;height:84px;overflow:hidden;cursor:pointer}.tgw-photos img{width:100%;height:100%;object-fit:cover;display:block;border-radius:10px!important}
.tgw-doc{padding:10px 0;border-bottom:1px solid #F1F0F7;font-size:14px}.tgw-doc:last-child{border:0}.tgw-doc small,.tgw-log small{display:block;color:#6B6880;font-size:12.5px;margin-top:2px}.tgw-log>div{padding:7px 0;border-bottom:1px solid #F1F0F7;font-size:13.5px;overflow-wrap:anywhere}
.tgw-lnk{background:none;border:0;padding:0;color:#5D5699;text-decoration:underline;cursor:pointer;font-size:13.5px;text-align:left;overflow-wrap:anywhere}.tgw-span{grid-column:1/-1}
.tgw-next{border:2px solid #5D5699;margin-bottom:14px}.tgw-next h2{font-size:18px;margin:0 0 4px}.tgw-next>p{margin:0 0 10px;color:#6B6880;font-size:14px}
.tgw-task{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;padding:10px 0;border-top:1px solid #F1F0F7;font-size:14px}.tgw-task>div:first-child{flex:1;min-width:220px}.tgw-task [data-form]{flex-basis:100%}.tgw-task .tgw-photos{margin-top:6px}
.tgw-btn.is-ok{background:#17653A;border-color:#17653A;color:#fff!important}.tgw-foot{border-top:1px solid #F1F0F7;padding-top:12px;margin-top:4px}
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
<div class="tgw" id="tgw">
<?php if (!$tgwView) { ?>
  <div class="tgw-card tgw-empty">You do not have access to Paws. It opens for everyone who can view Queries.</div>
<?php } elseif ($tgwPass === '') { ?>
  <div class="tgw-card tgw-empty">Paws is being set up. Please try again in a few minutes.</div>
<?php } else { ?>
  <div class="tgw-say" id="tgw-say" role="status"></div><div id="tgw-main"><div class="tgw-card tgw-empty">Opening…</div></div>
<?php } ?>
</div>
</div>
</div>
<?php if ($tgwPass !== '') { ?>
<script>
(function () {
'use strict';
var PASS = <?php echo json_encode($tgwPass); ?>, EDIT = <?php echo $edit ? 'true' : 'false'; ?>, ADMIN = <?php echo $adm ? 'true' : 'false'; ?>, PAW = <?php echo json_encode($paw, JSON_HEX_TAG); ?>;
var API = '/cab-api/pets', main = document.getElementById('tgw-main'), sayBox = document.getElementById('tgw-say'), opt = null, F = {q: '', method: '', status: '', from: '', to: '', page: 1}, turn = 0;
function h(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
function day(d, time) { if (!d) return '—'; var x = new Date(String(d).replace(' ', 'T') + (String(d).length < 11 ? 'T00:00:00' : '')); return isNaN(x) ? h(d) : x.toLocaleString('en-IN', time ? {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'} : {day: 'numeric', month: 'short', year: 'numeric'}); }
function say(t, err) { sayBox.textContent = t || ''; sayBox.className = 'tgw-say' + (err ? ' is-err' : ''); if (t) sayBox.scrollIntoView({block: 'nearest'}); }
function pill(k, t) { return '<span class="tgw-pill ' + h(k) + '">' + h(t) + '</span>'; }
function call(path, body) {
  var o = {headers: {'X-Paws-Pass': PASS}, credentials: 'same-origin'};
  if (body) { o.method = 'POST'; if (body instanceof FormData) o.body = body; else { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); } }
  return fetch(API + path, o).catch(function () { throw {message: 'No connection. Please try again.'}; }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw {message: d.error || 'Something went wrong. Please try again.', fields: d.fields || {}}; return d; });
  });
}
function blob(path) { return fetch(API + path, {headers: {'X-Paws-Pass': PASS}, credentials: 'same-origin'}).then(function (r) { if (!r.ok) throw {message: 'This file could not be opened. Please reload the page.'}; return r.blob(); }); }
function openFile(path, save) {
  var w = save ? null : window.open('', '_blank');
  blob(path).then(function (b) { var u = URL.createObjectURL(b); if (w) w.location = u; else { var a = document.createElement('a'); a.href = u; a.download = save || 'file'; document.body.appendChild(a); a.click(); a.remove(); } setTimeout(function () { URL.revokeObjectURL(u); }, 60000); }, function (e) { if (w) w.close(); say(e.message, true); });
}
function values(box) { var o = {}; box.querySelectorAll('[name]').forEach(function (e) { o[e.name] = e.type === 'checkbox' ? e.checked : e.value; }); return o; }
/** sends one box of the page; marks what the server did not accept */
function send(btn, path, body, done, box) {
  btn.disabled = true; if (box) box.querySelectorAll('.is-bad').forEach(function (e) { e.classList.remove('is-bad'); });
  call(path, body).then(function (d) { say('Saved.'); done(d); }, function (e) { btn.disabled = false; say(e.message, true); if (box) Object.keys(e.fields || {}).forEach(function (k) { var x = box.querySelector('[name="' + k + '"]'); if (x) { x.classList.add('is-bad'); x.title = e.fields[k]; } }); });
}
function inp(name, label, value, type, extra) { return '<label>' + h(label) + '<input type="' + (type || 'text') + '" name="' + name + '" value="' + h(value) + '" ' + (extra || '') + '></label>'; }
function options(map, on) { return Object.keys(map).map(function (k) { return '<option value="' + h(k) + '"' + (k === on ? ' selected' : '') + '>' + h(map[k]) + '</option>'; }).join(''); }
function dl(rows) { return '<dl class="tgw-dl">' + rows.filter(function (r) { return r && r[1] !== '' && r[1] !== null && r[1] !== undefined; }).map(function (r) { return '<dt>' + h(r[0]) + '</dt><dd>' + (r[2] ? r[1] : h(r[1])) + '</dd>'; }).join('') + '</dl>'; }
function method(k) { return opt.methods.filter(function (m) { return m.key === k; })[0] || {label: k, subs: [], fields: []}; }
function paper(k) { return k === 'confirmation' ? 'Booking confirmation' : (opt.papers.filter(function (p) { return p.key === k; })[0] || {label: k}).label.replace(/^Your (.)/, function (m, c) { return c.toUpperCase(); }); }
function wa(m) { var d = String(m).replace(/\D/g, ''); return d.length === 10 ? '91' + d : d; }

// ---------------------------------------------------------------- the list
function list() {
  var t = ++turn, q = Object.keys(F).filter(function (k) { return F[k]; }).map(function (k) { return k + '=' + encodeURIComponent(F[k]); }).join('&');
  call('/admin/requests?' + q).then(function (d) {
    if (t !== turn) return;
    var all = 0, st = Object.assign({}, opt.status); delete st.draft; Object.keys(d.counts).forEach(function (k) { all += d.counts[k]; });
    var ms = {'': 'All ways to travel'}; opt.methods.forEach(function (m) { ms[m.key] = m.label; });
    main.innerHTML = '<div class="tgw-head"><div><h1>' + PAW + 'Paws</h1><p>People who want to travel with their pet, from the form on the website.</p></div><div class="tgw-row"><button class="tgw-btn" data-csv><i class="bi bi-download"></i> Download list</button><a class="tgw-btn" href="#rules"><i class="bi bi-list-check"></i> Travel rules</a><a class="tgw-btn" href="/pet-friendly" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right"></i> Open the form</a></div></div>'
      + '<div class="tgw-tools"><div class="tgw-chips"><a href="#" data-st="" class="' + (F.status ? '' : 'on') + '">All ' + all + '</a>' + Object.keys(st).filter(function (k) { return d.counts[k] || k === F.status; }).map(function (k) { return '<a href="#" data-st="' + k + '" class="' + (F.status === k ? 'on' : '') + '">' + h(st[k]) + ' ' + (d.counts[k] || 0) + '</a>'; }).join('') + '</div></div>'
      + '<form class="tgw-tools" id="tgw-find" style="justify-content:flex-start"><input type="text" name="q" value="' + h(F.q) + '" placeholder="Name, number, city, pet or PAT number" aria-label="Search" style="width:290px;max-width:100%"><select name="method" aria-label="Way to travel">' + options(ms, F.method) + '</select><select name="status" aria-label="Status">' + options(Object.assign({'': 'All statuses'}, st), F.status) + '</select><label>Travel from <input type="date" name="from" value="' + h(F.from) + '"></label><label>to <input type="date" name="to" value="' + h(F.to) + '"></label><button class="tgw-btn" type="submit"><i class="bi bi-search"></i> Search</button></form>'
      + (d.items.length ? '<div class="tgw-wrap"><table class="tgw-table"><thead><tr><th>Owner</th><th>Pets</th><th>Trip</th><th>Travel date</th><th>Papers</th><th>Status</th><th>Sent</th></tr></thead><tbody>' + d.items.map(function (r) {
        return '<tr data-id="' + r.id + '"><td><a href="#' + r.id + '"><b>' + h(r.owner) + '</b></a><small>' + h(r.mobile) + '</small></td><td>' + h(r.pets.join(', ')) + '<small>' + h(r.breeds) + '</small></td><td>' + h(r.from) + ' to ' + h(r.to) + '<small>' + h(method(r.method).label) + '</small></td><td>' + day(r.depart) + '</td><td>' + (r.missing.length ? pill('missing', r.missing.length + ' missing') : r.waiting ? pill('review', r.waiting + ' to check') : pill('ok', 'All in')) + (r.stops ? '<small>Against a travel rule</small>' : '') + '</td><td>' + pill(r.status, r.statusLabel) + '</td><td>' + day(r.at) + '<small>' + h(r.ref) + '</small></td></tr>';
      }).join('') + '</tbody></table></div>' + (d.total > d.per ? '<div class="tgw-row" style="justify-content:flex-end;margin-top:12px">' + (d.page > 1 ? '<button class="tgw-btn" data-pg="' + (d.page - 1) + '">Previous</button>' : '') + 'page ' + d.page + ' of ' + Math.ceil(d.total / d.per) + (d.page * d.per < d.total ? '<button class="tgw-btn" data-pg="' + (d.page + 1) + '">Next</button>' : '') + '</div>' : '')
        : '<div class="tgw-card tgw-empty">' + (F.q || F.method || F.status || F.from || F.to ? 'Nothing matches.' : 'No requests yet. They appear here as soon as someone sends the form.') + '</div>');
    main.querySelector('#tgw-find').onsubmit = function (e) { e.preventDefault(); Object.assign(F, values(this), {page: 1}); list(); };
    main.querySelectorAll('[data-st]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); F.status = a.dataset.st; F.page = 1; list(); }; });
    main.querySelectorAll('[data-pg]').forEach(function (b) { b.onclick = function () { F.page = Number(b.dataset.pg); list(); }; });
    main.querySelectorAll('tr[data-id]').forEach(function (r) { r.onclick = function (e) { if (!e.target.closest('a')) location.hash = r.dataset.id; }; });
    main.querySelector('[data-csv]').onclick = function () { openFile('/admin/requests.csv?' + q, 'pet-travel-requests.csv'); };
  }, function (e) { say(e.message, true); });
}

// ---------------------------------------------------------------- one request
function vetBoxes(d) { var c = d.cert; return inp('vet_name', "Vet's name", c && c.vet_name) + inp('reg_no', 'Vet registration number', c && c.reg_no) + inp('clinic', 'Clinic and address', c && c.clinic) + inp('exam_date', 'Pet seen on', c && String(c.exam_date).slice(0, 10), 'date') + inp('restrictions', 'Limits the vet wrote', c && c.restrictions) + '<label class="tgw-tick wide"><input type="checkbox" name="fit"> The vet says this pet is fit to travel</label><label class="tgw-tick wide"><input type="checkbox" name="signed"> It has the vet\'s own signature and stamp</label>'; }
function pending(x) { return ['uploaded', 'review'].indexOf(x.status) >= 0 && x.kind !== 'confirmation'; }
/** the box on top: what our team does now, with its buttons */
function nextBox(d) {
  var who = d.journey.provider || 'the transport company', jobs = [], t = '', p = '', body = '', foot = '';
  var bad = function (ask) { return '<div data-form="bad" hidden><div class="tgw-form"><label class="wide">What is wrong? The customer gets this by email<input type="text" name="remarks" maxlength="500"></label></div><div class="tgw-row"><button class="tgw-btn is-main" data-do="replace">Ask for a new one</button>' + (ask ? '' : '<button class="tgw-btn is-red" data-do="rejected">Reject it</button>') + '</div></div>'; };
  if (['submitted', 'docs_pending', 'verifying'].indexOf(d.status) >= 0) {
    d.allPets.forEach(function (pet) {
      var ph = d.docs.filter(function (x) { return x.kind === 'photo' && Number(x.pet) === Number(pet.id) && pending(x); });
      if (ph.length) jobs.push({ids: ph.map(function (x) { return x.id; }), label: 'Photos of ' + pet.name, photos: ph});
    });
    d.docs.filter(function (x) { return x.kind !== 'photo' && pending(x); }).forEach(function (x) { var pet = d.allPets.filter(function (y) { return Number(y.id) === Number(x.pet); })[0]; jobs.push({ids: [x.id], label: paper(x.kind) + (pet ? ' of ' + pet.name : ''), doc: x}); });
    var easy = jobs.filter(function (j) { return !j.doc || j.doc.kind !== 'health'; });
    t = jobs.length ? 'Check the papers' : 'Waiting for the customer';
    p = (jobs.length ? 'Open each one, then approve it or ask for a new one.' : 'Nothing to check now.') + (d.missing.length ? ' Still missing: ' + d.missing.map(function (x) { return x.label; }).join(', ') + '.' : ' When all are approved, you can approve the request.');
    body = jobs.map(function (j) {
      return '<div class="tgw-task" data-job="' + j.ids.join(',') + '"><div><b>' + h(j.label) + '</b>' + (j.doc ? '<br><button class="tgw-lnk" data-open="' + j.doc.id + '"><i class="bi bi-file-earmark-text"></i> Open ' + h(j.doc.name) + '</button>' : '<div class="tgw-photos">' + j.photos.map(function (x) { return '<button data-open="' + x.id + '" data-img="' + x.id + '" aria-label="Open this photo"></button>'; }).join('') + '</div>') + '</div>'
        + (EDIT ? '<button class="tgw-btn is-ok" data-yes' + (j.doc && j.doc.kind === 'health' ? '="vet"' : '') + '><i class="bi bi-check-lg"></i> Approve</button><button class="tgw-btn is-red" data-no>Not OK</button>' + (j.doc && j.doc.kind === 'health' ? '<div data-form="vet" hidden><div class="tgw-form">' + inp('expiry_date', 'Valid until', j.doc.expiry, 'date') + vetBoxes(j.doc) + '</div><button class="tgw-btn is-ok" data-do="verified">Approve the certificate</button></div>' : '') + bad(!!j.photos) : '') + '</div>';
    }).join('');
    if (EDIT && easy.length > 1) foot += '<button class="tgw-btn is-ok" data-all="' + easy.map(function (j) { return j.ids.join(','); }).join(',') + '"><i class="bi bi-check-all"></i> Approve all' + (easy.length < jobs.length ? ' except the vet certificate' : '') + '</button>';
    if (EDIT && d.missing.length) foot += '<button class="tgw-btn is-main" data-mail>Ask for the missing papers by email</button>';
  } else if (d.status === 'docs_verified') {
    t = 'All papers are fine. Approve the request?'; p = 'After you approve, ask ' + who + ' if they can take the pet.';
    foot = '<button class="tgw-btn is-ok" data-st2="awaiting"><i class="bi bi-check-lg"></i> Approve request</button>';
  } else if (d.status === 'awaiting') {
    t = 'What did ' + who + ' say?'; p = 'Contact them, then save their answer here.';
    body = '<div data-prov><div class="tgw-form">' + inp('provider', 'Company', d.journey.provider) + '<label>Note (needed if they said no; the customer sees it)<input type="text" name="note" maxlength="500"></label></div><div class="tgw-row"><button class="tgw-btn is-ok" data-ans="yes"><i class="bi bi-check-lg"></i> They approved</button><button class="tgw-btn is-red" data-ans="no">They refused</button></div></div>';
  } else if (d.status === 'approved') {
    t = 'Make the booking'; p = 'Enter the booking number. Only then the customer sees "Booking confirmed".';
    body = '<div data-prov><div class="tgw-form">' + inp('provider', 'Company', (d.approvals.filter(function (x) { return x.decision === 'yes'; })[0] || {}).provider || d.journey.provider) + inp('reference', 'Booking number', '') + '</div><button class="tgw-btn is-ok" data-ans="yes"><i class="bi bi-check-lg"></i> Confirm booking</button></div>';
  } else if (d.status === 'confirmed') { t = 'Booking confirmed'; p = 'After the journey, press the button to close the request.'; foot = '<button class="tgw-btn is-ok" data-st2="completed">Journey completed</button>';
  } else { t = d.statusLabel; p = 'Nothing more to do.'; }
  if (!EDIT) { body = body.indexOf('data-prov') >= 0 ? '' : body; foot = ''; p += ' You can look, but not change this.'; }
  else if (d.next.indexOf('rejected') >= 0) foot += '<button class="tgw-btn is-red" data-rej>Reject request</button>';
  return '<div class="tgw-card tgw-next" id="tgw-next"><h2>' + h(t) + '</h2><p>' + h(p) + '</p>' + body + (foot ? '<div class="tgw-row tgw-foot">' + foot + '</div>' : '') + '<div data-rejbox hidden><div class="tgw-form"><label class="wide">Why? The customer gets this by email<input type="text" name="note" maxlength="500"></label></div><button class="tgw-btn is-red" data-rejgo>Reject this request</button></div></div>';
}
function nextWire(d, base) {
  var box = document.getElementById('tgw-next'), on = function (sel, fn) { box.querySelectorAll(sel).forEach(function (e) { e.onclick = function () { fn(e); }; }); };
  var again = function () { one(d.id); };
  /** the same answer for one paper or several, one after the other */
  var answer = function (btn, ids, v, area) {
    btn.disabled = true; var i = 0;
    var step = function () { if (i >= ids.length) { say('Saved.'); again(); return; } call('/admin/docs/' + ids[i++], v).then(step, function (e) { btn.disabled = false; say(e.message, true); if (area) Object.keys(e.fields || {}).forEach(function (k) { var x = area.querySelector('[name="' + k + '"]'); if (x) { x.classList.add('is-bad'); if (x.type === 'checkbox') x.parentNode.classList.add('tgw-red'); } }); if (i > 1) again(); }); };
    if (area) area.querySelectorAll('.is-bad,.tgw-red').forEach(function (x) { x.classList.remove('is-bad', 'tgw-red'); });
    step();
  };
  var ids = function (e) { return e.closest('[data-job]').dataset.job.split(','); };
  var open = function (e, k) { e.closest('[data-job]').querySelectorAll('[data-form]').forEach(function (f) { f.hidden = f.dataset.form !== k || !f.hidden; }); };
  on('[data-yes]', function (e) { if (e.dataset.yes === 'vet') open(e, 'vet'); else answer(e, ids(e), {status: 'verified'}); });
  on('[data-no]', function (e) { open(e, 'bad'); });
  on('[data-do]', function (e) { var f = e.closest('[data-form]'), v = values(f); v.status = e.dataset.do; answer(e, ids(e), v, f); });
  on('[data-all]', function (e) { answer(e, e.dataset.all.split(','), {status: 'verified'}); });
  on('[data-mail]', function (e) { send(e, base + '/ask', {}, show); });
  on('[data-st2]', function (e) { send(e, base + '/status', {status: e.dataset.st2}, show); });
  on('[data-ans]', function (e) { var f = e.closest('[data-prov]'), v = values(f); v.step = d.status === 'awaiting' ? 'approval' : 'booking'; v.decision = e.dataset.ans; send(e, base + '/provider', v, show, f); });
  on('[data-rej]', function () { var f = box.querySelector('[data-rejbox]'); f.hidden = !f.hidden; });
  on('[data-rejgo]', function (e) { var f = box.querySelector('[data-rejbox]'), v = values(f); v.status = 'rejected'; send(e, base + '/status', v, show, f); });
}
function docHtml(d) {
  var c = d.cert;
  return '<div class="tgw-doc" data-doc="' + d.id + '"><div class="tgw-row" style="justify-content:space-between"><b>' + h(paper(d.kind)) + '</b>' + pill(d.status, opt.docStatus[d.status] || d.status) + '</div><button class="tgw-lnk" data-open="' + d.id + '"><i class="bi bi-file-earmark-text"></i> ' + h(d.name) + '</button><small>Sent ' + day(d.at, true) + (d.issue ? ' · issued ' + day(d.issue) : '') + (d.expiry ? ' · valid until ' + day(d.expiry) : '') + (d.checked_by ? ' · checked by ' + h(d.checked_by) : '') + '</small>' + (d.remarks ? '<small>' + h(d.remarks) + '</small>' : '') + (c ? '<small>Vet: ' + h(c.vet_name) + ', ' + h(c.reg_no) + ', ' + h(c.clinic) + ', seen ' + day(c.exam_date) + (c.restrictions ? '. ' + h(c.restrictions) : '') + '</small>' : '')
    + (EDIT && d.kind !== 'confirmation' ? '<button class="tgw-lnk" data-check="' + d.id + '">Change dates or answer</button><div hidden data-box><div class="tgw-form">' + inp('issue_date', 'Issued on', d.issue, 'date') + inp('expiry_date', 'Valid until', d.expiry, 'date')
      + (d.kind === 'health' ? vetBoxes(d) : '')
      + '<label class="wide">Remarks (the customer sees them)<input type="text" name="remarks" maxlength="500"></label></div><div class="tgw-row"><button class="tgw-btn is-main" data-to="verified">Approve</button><button class="tgw-btn" data-to="review">Under review</button><button class="tgw-btn" data-to="replace">Ask for a new one</button><button class="tgw-btn is-red" data-to="rejected">Reject</button></div></div>' : '') + '</div>';
}
function one(id) {
  var t = ++turn;
  call('/admin/requests/' + id).then(function (d) { if (t === turn) show(d); }, function (e) { if (t === turn) { main.innerHTML = '<div class="tgw-card tgw-empty"><a href="#">See all requests</a></div>'; say(e.message, true); } });
}
function show(d) {
  var J = d.journey, m = method(d.method), sub = (m.subs.filter(function (s) { return s.key === d.sub; })[0] || {}).label, o = d.owner, first = String(o.name).split(' ')[0], base = '/admin/requests/' + d.id;
  var place = function (a) { return [J[a + '_city'], J[a + '_state'], J[a + '_country']].filter(Boolean).join(', '); };
  var miss = d.missing.map(function (x) { return x.label + (x.petName ? ' (' + x.petName + ')' : ''); });
  var msg = 'Hi ' + first + ', this is TripGalileo about your pet travel request ' + d.ref + '.' + (miss.length ? '\n\nWe still need:\n- ' + miss.join('\n- ') + '\n\nPlease sign in and add them here:\n' + location.origin + '/account/pets?request=' + d.id : '');
  var next = d.next || [], work = '';
  if (EDIT) {
    if (next.length) work += '<h2>Change the status</h2><div data-stat><div class="tgw-form"><label>New status<select name="status">' + options(next.reduce(function (a, k) { a[k] = opt.status[k]; return a; }, {}), '') + '</select></label><label>Reason (the customer sees it)<input type="text" name="note" maxlength="500"></label></div><button class="tgw-btn" data-statgo>Change status</button></div><hr>';
    work += '<h2>Ask for papers by email</h2><div data-ask><input type="text" name="note" maxlength="500" placeholder="Anything else you need (optional)" aria-label="Anything else you need"><p></p><button class="tgw-btn" data-askgo>Send the email</button></div><hr><h2>Booking confirmation</h2><label class="tgw-btn"><i class="bi bi-upload"></i> Add the file<input type="file" data-conf accept="application/pdf,image/jpeg,image/png" hidden></label><hr><h2>Notes for the team</h2><div data-note><textarea name="note" maxlength="2000" aria-label="Notes" placeholder="The customer does not see them">' + h(d.staff_note) + '</textarea><button class="tgw-btn" data-notego>Save note</button></div>';
  }
  var petCard = function (p) {
    var docs = d.docs.filter(function (x) { return Number(x.pet) === Number(p.id); }), photos = docs.filter(function (x) { return x.kind === 'photo'; });
    return '<div class="tgw-card"><h2>' + h(p.name) + '</h2>' + dl([['Pet', [p.kind, p.breed, p.sex].filter(Boolean).join(', ')], ['Born', day(p.dob) + ' (' + p.age + ' on the day)'], ['Weight', p.weight + ' kg'], ['Colour', p.colour], ['Microchip', p.microchip || 'None'], ['Rabies vaccine', day(p.rabies_date)], ['Vaccines', p.vaccines], ['Allergies', p.allergies], ['Health', p.conditions], ['Medicines', p.medication], ['Temperament', p.temperament], ['Languages', p.languages], ['Crate', p.crate_trained], ['Special needs', p.special]])
      + '<div class="tgw-photos">' + photos.map(function (x) { return '<button data-open="' + x.id + '" data-img="' + x.id + '" aria-label="Photo of ' + h(p.name) + '"></button>'; }).join('') + '</div>' + docs.filter(function (x) { return x.kind !== 'photo'; }).map(docHtml).join('') + '</div>';
  };
  var other = d.docs.filter(function (x) { return !x.pet; });
  main.innerHTML = '<div class="tgw-head"><div><h1>' + PAW + h(o.name) + '</h1><p>' + h(d.ref) + ' · signed ' + day(d.signedAt, true) + ' · ' + pill(d.status, d.statusLabel) + '</p></div><div class="tgw-row"><a class="tgw-btn" href="#"><i class="bi bi-arrow-left"></i> All requests</a><button class="tgw-btn" data-pdf="summary"><i class="bi bi-download"></i> Summary</button><button class="tgw-btn" data-pdf="declaration"><i class="bi bi-download"></i> Declaration</button><a class="tgw-btn is-main" target="_blank" rel="noopener" href="https://wa.me/' + wa(o.mobile) + '?text=' + encodeURIComponent(msg) + '"><i class="bi bi-whatsapp"></i> ' + (miss.length ? 'Ask for missing papers' : 'WhatsApp') + '</a></div></div>'
    + nextBox(d) + '<div class="tgw-two"><div class="tgw-card"><h2>Trip</h2>' + dl([['Travel by', m.label + (sub ? ', ' + sub : '')], ['From', place('from')], ['To', place('to')], ['Travel date', day(J.depart_date)], ['Return', J.return_date ? day(J.return_date) : 'One way'], ['People', J.passengers], ['Reason', J.purpose], ['Company', J.provider || 'Not decided'], ['Number', J.service_no], ['PNR', J.pnr], ['On the way', J.transit]].concat(m.fields.map(function (f) { return [f.label, d.details[f.key]]; })))
    + (d.booking ? '<p style="margin:12px 0 0">Booked with <b>' + h(d.booking.provider) + '</b>, number <b>' + h(d.booking.reference) + '</b></p>' : '') + '</div>'
    + '<div class="tgw-card"><h2>Owner</h2>' + dl([['Name', o.name], ['Mobile', '<a href="tel:' + h(o.mobile) + '">' + h(o.mobile) + '</a>', 1], ['Email', '<a href="mailto:' + h(o.email) + '">' + h(o.email) + '</a>', 1], ['Address', o.address], ['ID', [o.id_type, o.id_number].filter(Boolean).join(', ')], ['Emergency', [o.emergency_name, o.emergency_phone].filter(Boolean).join(', ')]]) + '</div>'
    + '<div class="tgw-card"><h2>Travel rules</h2>' + (d.checks.map(function (c) { return '<div class="tgw-doc">' + pill(c.level === 'ask' ? 'review' : c.level, c.level === 'ok' ? 'Fine' : c.level === 'stop' ? 'Not allowed' : 'Please confirm') + ' ' + (c.pet ? '<b>' + h(c.pet) + ': </b>' : '') + h(c.text) + '</div>'; }).join('') || 'Nothing to check.') + '</div>'
    + d.allPets.map(petCard).join('')
    + '<div class="tgw-card"><h2>Papers of the owner and trip</h2>' + (other.map(docHtml).join('') || '<p>None yet.</p>') + (miss.length ? '<p style="margin:12px 0 0"><b>Missing:</b> ' + h(miss.join(', ')) + '</p>' : '') + '</div>'
    + (work ? '<div class="tgw-card">' + work + '</div>' : '')
    + '<div class="tgw-card tgw-log"><h2>What happened</h2>' + d.history.map(function (x) { return '<div>' + h([x.to_status ? opt.status[x.to_status] : '', x.detail].filter(Boolean).join(': ') || x.action) + '<small>' + h(x.by_name) + (Number(x.staff) ? ' (team)' : '') + ', ' + day(x.created_at, true) + '</small></div>'; }).join('') + '</div></div>';
  var on = function (sel, fn) { main.querySelectorAll(sel).forEach(function (e) { e.onclick = function () { fn(e); }; }); };
  on('[data-open]', function (b) { openFile('/admin/docs/' + b.dataset.open); });
  on('[data-pdf]', function (b) { openFile(base + '/' + b.dataset.pdf + '.pdf', d.ref + '-' + b.dataset.pdf + '.pdf'); });
  nextWire(d, base);
  on('[data-check]', function (b) { var x = b.parentNode.querySelector('[data-box]'); x.hidden = !x.hidden; });
  on('[data-to]', function (b) { var doc = b.closest('[data-doc]'), v = values(doc); v.status = b.dataset.to; send(b, '/admin/docs/' + doc.dataset.doc, v, function () { one(d.id); }, doc); });
  var go = function (box, path, extra) { on('[data-' + box + 'go]', function (b) { var x = main.querySelector('[data-' + box + ']'); send(b, base + '/' + path, Object.assign(values(x), extra || {}), show, x); }); };
  go('stat', 'status'); go('ask', 'ask'); go('note', 'note');
  var conf = main.querySelector('[data-conf]'); if (conf) conf.onchange = function () { if (!conf.files[0]) return; var f = new FormData(); f.append('file', conf.files[0]); send(conf, base + '/confirmation', f, show); };
  main.querySelectorAll('[data-img]').forEach(function (b) { blob('/admin/docs/' + b.dataset.img).then(function (x) { var i = new Image(); i.alt = ''; i.onload = function () { URL.revokeObjectURL(i.src); }; i.src = URL.createObjectURL(x); b.appendChild(i); }, function () {}); });
}

// ---------------------------------------------------------------- the travel rules
var NUMS = [['min_age_days', 'Youngest age (days)'], ['max_pet_kg', 'Heaviest pet (kg)'], ['max_cabin_kg', 'Cabin: pet + carrier (kg)'], ['max_hold_kg', 'Hold: pet + carrier (kg)'], ['max_l', 'Carrier length (cm)'], ['max_w', 'Carrier width (cm)'], ['max_h', 'Carrier height (cm)'], ['rabies_min_days', 'Rabies vaccine at least (days before)'], ['rabies_max_days', 'Rabies vaccine at most (days before)'], ['health_days', 'Vet certificate at most (days old)']];
var ROUTE = {any: 'Any route', domestic: 'Within India', international: 'International'};
function rules() { var t = ++turn; call('/admin/policies').then(function (d) { if (t === turn) rulesShow(d.list); }, function (e) { say(e.message, true); }); }
function rulesShow(l) {
  main.innerHTML = '<div class="tgw-head"><div><h1>' + PAW + 'Travel rules</h1><p>What each airline, the railways and each country allow. Until a rule is checked at its source, customers are told that our team will confirm.</p></div><div class="tgw-row"><a class="tgw-btn" href="#"><i class="bi bi-arrow-left"></i> All requests</a>' + (ADMIN ? '<button class="tgw-btn is-main" data-rule="new"><i class="bi bi-plus"></i> Add a rule</button>' : '') + '</div></div><div id="tgw-rule"></div>'
    + '<div class="tgw-wrap"><table class="tgw-table"><thead><tr><th>Name</th><th>For</th><th>Limits</th><th>Last checked</th><th>In use</th></tr></thead><tbody>' + l.map(function (p, i) { return '<tr data-rule="' + i + '"><td><b>' + h(p.name) + '</b><small>' + (/^https:/.test(p.source_url) ? '<a href="' + h(p.source_url) + '" target="_blank" rel="noopener noreferrer">Source</a>' : '') + '</small></td><td>' + h(p.scope === 'country' ? 'Country' : method(p.method).label) + '<small>' + h(ROUTE[p.route]) + '</small></td><td>' + (NUMS.filter(function (n) { return p[n[0]] !== null; }).map(function (n) { return h(n[1] + ': ' + Number(p[n[0]])); }).join('<br>') || 'None entered') + '</td><td>' + (p.verified_date ? day(p.verified_date) : pill('review', 'Not checked')) + '</td><td>' + (Number(p.active) ? 'Yes' : 'No') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  if (!ADMIN) return;
  main.querySelectorAll('[data-rule]').forEach(function (b) { b.onclick = function (e) {
    if (e.target.closest('a')) return;
    var p = b.dataset.rule === 'new' ? {scope: 'operator', route: 'any', active: 1} : l[Number(b.dataset.rule)], box = document.getElementById('tgw-rule'), ms = {'': 'Choose'}, has = String(p.papers || '').split(',');
    opt.methods.forEach(function (m) { ms[m.key] = m.label; });
    box.innerHTML = '<div class="tgw-card" style="margin-bottom:12px"><h2>' + (p.id ? 'Change ' + h(p.name) : 'Add a rule') + '</h2><div class="tgw-form"><label>Rule of<select name="scope">' + options({operator: 'A transport company', country: 'A country'}, p.scope) + '</select></label>' + inp('name', 'Name', p.name) + '<label>Way to travel (company)<select name="method">' + options(ms, p.method) + '</select></label><label>Route<select name="route">' + options(ROUTE, p.route) + '</select></label>'
      + NUMS.map(function (n) { return inp(n[0], n[1], p[n[0]] === null || p[n[0]] === undefined ? '' : Number(p[n[0]]), 'number', 'step="0.1" min="0"'); }).join('') + inp('effective_date', 'In force from', String(p.effective_date || '').slice(0, 10), 'date') + inp('verified_date', 'You checked it on', String(p.verified_date || '').slice(0, 10), 'date')
      + '<label class="wide">Web address where the rule is written' + '<input type="text" name="source_url" value="' + h(p.source_url) + '"></label><label class="wide">Breeds not accepted (with commas)<input type="text" name="breeds" value="' + h(p.breeds) + '"></label><label class="wide">What they ask for<textarea name="requirements">' + h(p.requirements) + '</textarea></label><label class="wide">What they do not allow<textarea name="restrictions">' + h(p.restrictions) + '</textarea></label><div class="wide"><label>Extra papers for each pet</label><div class="tgw-row">' + opt.papers.filter(function (x) { return x.whose === 'pet' && x.key !== 'photo'; }).map(function (x) { return '<label class="tgw-tick"><input type="checkbox" data-paper="' + x.key + '"' + (has.indexOf(x.key) >= 0 ? ' checked' : '') + '> ' + h(x.label) + '</label>'; }).join('') + '</div></div><label class="tgw-tick wide"><input type="checkbox" name="active"' + (Number(p.active) ? ' checked' : '') + '> Use this rule</label></div><div class="tgw-row"><button class="tgw-btn is-main" data-save>Save</button><button class="tgw-btn" data-close>Close</button></div></div>';
    box.scrollIntoView({block: 'nearest'});
    box.querySelector('[data-close]').onclick = function () { box.innerHTML = ''; };
    box.querySelector('[data-save]').onclick = function () { var v = values(box); v.id = p.id; v.papers = Array.prototype.map.call(box.querySelectorAll('[data-paper]:checked'), function (x) { return x.dataset.paper; }).join(','); send(this, '/admin/policies', v, function (r) { rulesShow(r.list); }, box); };
  }; });
}

function route() { say(''); var k = location.hash.slice(1); if (/^\d+$/.test(k)) one(k); else if (k === 'rules') rules(); else list(); }
window.addEventListener('hashchange', route);
call('/options').then(function (o) { opt = o; route(); }, function (e) { main.innerHTML = ''; say(e.message, true); });
})();
</script>
<?php } ?>
<?php include __DIR__ . '/footerinc.php'; ?>
</body>
</html>
