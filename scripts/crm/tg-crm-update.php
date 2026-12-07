<?php
/**
 * TripGalileo CRM update (2026-12-07): tester feedback + the business-page look.
 *
 * Run on the server by the website deploy:  php tg-crm-update.php <path to crm folder> <backup folder>
 * The deploy copies these new files into crm/ first: css/tg-business.css, css/lexi-crm.css, js/lexi-crm.js.
 *
 *  1. headerinc.php  loads css/tg-business.css: the CRM in the business page's colours (purple accent,
 *                    ink text, lavender highlights) instead of the old green.
 *  2. footerinc.php  "Ask Hannah" taken out, Lexi (draggable chat assistant) added on every page.
 *     index.php      Hannah taken out of the dashboard.
 *  3. popup.php      Edit Query: Priority removed from Query Setup (the query keeps its priority);
 *                    Comment / Description shows what was saved, from query_comment or description.
 *  4. owner.php, settings/marketplace.php, settings/partner_agencies.php: orange → TripGalileo purple.
 *
 * Safe to run on every deploy:
 *  - each change has a marker, so a change already made is skipped;
 *  - each change looks for exact text; if a file is not as expected, that change is skipped;
 *  - every changed PHP file must pass `php -l` before it replaces the old one;
 *  - the original of every file it changes is kept once in the backup folder (outside public_html).
 */

$crm = rtrim($argv[1] ?? '', '/');
$backupDir = rtrim($argv[2] ?? '', '/');
if ($crm === '' || !is_file("$crm/inc.php")) { fwrite(STDERR, "crm update: CRM not found at '$crm', nothing changed\n"); exit(0); }
if ($backupDir === '') { fwrite(STDERR, "crm update: no backup folder given, nothing changed\n"); exit(0); }
if (!is_dir($backupDir) && !@mkdir($backupDir, 0700, true)) { fwrite(STDERR, "crm update: could not make $backupDir, nothing changed\n"); exit(0); }

$disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));
$canLint = function_exists('exec') && !in_array('exec', $disabled, true);

/** writes $out over $rel (after php -l and a one-time backup); returns a short status */
function tg_save(string $crm, string $backupDir, bool $canLint, string $rel, string $src, string $out, string $what): void
{
    if ($out === $src) { echo "crm update: $rel: nothing to change ($what)\n"; return; }
    if (substr($rel, -4) === '.php') {
        // syntax check: `php -l` where the server allows it, otherwise PHP's own parser
        // (Hostinger turns exec() off; token_get_all with TOKEN_PARSE stops on any syntax error)
        if ($canLint) {
            $tmp = tempnam(sys_get_temp_dir(), 'tgcrm');
            file_put_contents($tmp, $out);
            exec('php -l ' . escapeshellarg($tmp) . ' 2>&1', $lint, $code);
            @unlink($tmp);
            if ($code !== 0) { fwrite(STDERR, "crm update: $rel: result failed php -l, skipped ($what)\n" . implode("\n", $lint) . "\n"); return; }
        } else {
            try { token_get_all($out, TOKEN_PARSE); }
            catch (\Throwable $e) { fwrite(STDERR, "crm update: $rel: result failed the syntax check, skipped ($what): " . $e->getMessage() . "\n"); return; }
        }
    }
    $bk = $backupDir . '/' . str_replace('/', '__', $rel);
    if (!is_file($bk) && !copy("$crm/$rel", $bk)) { fwrite(STDERR, "crm update: $rel: could not keep a backup, skipped\n"); return; }
    if (file_put_contents("$crm/$rel", $out) === false) { fwrite(STDERR, "crm update: $rel: could not write\n"); return; }
    echo "crm update: $rel: $what (original kept in " . basename($backupDir) . ")\n";
}

function tg_read(string $crm, string $rel): ?string
{
    if (!is_file("$crm/$rel")) { fwrite(STDERR, "crm update: $rel not found, skipped\n"); return null; }
    return (string) file_get_contents("$crm/$rel");
}

$q = function ($t) { return str_replace(['\\', '$'], ['\\\\', '\\$'], $t); };

/* ---- 1. the business-page look ------------------------------------------------------------- */
if (($src = tg_read($crm, 'headerinc.php')) !== null) {
    if (strpos($src, 'tg-business.css') !== false) echo "crm update: headerinc.php: business look already loaded\n";
    else {
        $nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";
        $line = '<link href="css/tg-business.css?v=<?php echo @filemtime(__DIR__.\'/css/tg-business.css\'); ?>" rel="stylesheet" type="text/css"><!-- tg-business-look -->';
        $re = '/^[^\n]*css\/resposive_main\.css[^\n]*\r?\n/m';
        if (preg_match_all($re, $src) === 1) {
            tg_save($crm, $backupDir, $canLint, 'headerinc.php', $src, preg_replace($re, '$0' . $q($line . $nl), $src, 1), 'business look added');
        } else fwrite(STDERR, "crm update: headerinc.php is not as expected, business look not added\n");
    }
}

/* ---- 2. Hannah out, Lexi in ---------------------------------------------------------------- */
$noHannah = function (string $s): string {
    $s = (string) preg_replace('/<\?php\s*\r?\n\$tgHannahBase[\s\S]*?\?>\s*/', '', $s);                 // index.php's settings
    $s = (string) preg_replace('/^[ \t]*<!--[^\n]*Hannah[^\n]*-->[ \t]*\r?\n/mi', '', $s);                 // the comment line
    $s = (string) preg_replace('/<script>\s*window\.HANNAH_[\s\S]*?<\/script>[ \t]*\r?\n?/', '', $s);       // her config
    $s = (string) preg_replace('/^[ \t]*<style>\s*\.hn-launch[^\n]*<\/style>[ \t]*\r?\n/m', '', $s);      // her button's position
    $s = (string) preg_replace('/^[ \t]*(<link\b[^\n]*hannah[^\n]*>|<script\b[^\n]*hannah[^\n]*<\/script>)[ \t]*\r?\n/mi', '', $s); // her files
    return $s;
};
if (($src = tg_read($crm, 'index.php')) !== null) {
    tg_save($crm, $backupDir, $canLint, 'index.php', $src, $noHannah($src), 'Hannah removed from the dashboard');
}
if (($src = tg_read($crm, 'footerinc.php')) !== null) {
    $out = $noHannah($src);
    if (strpos($out, 'lexi-crm.js') === false) {
        $nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";
        $out = rtrim($out) . $nl . $nl . implode($nl, [
            '<!-- tg-lexi-crm: Lexi, TripGalileo\'s AI chat assistant (drag the round button to move it). Added by the website deploy. -->',
            '<link rel="stylesheet" href="css/lexi-crm.css?v=<?php echo @filemtime(__DIR__.\'/css/lexi-crm.css\'); ?>">',
            '<script src="js/lexi-crm.js?v=<?php echo @filemtime(__DIR__.\'/js/lexi-crm.js\'); ?>" defer></script>',
            ''
        ]);
    }
    tg_save($crm, $backupDir, $canLint, 'footerinc.php', $src, $out, 'Hannah removed, Lexi added');
}

/* ---- 3. Edit Query: no Priority, the saved comment shows ----------------------------------- */
if (($src = tg_read($crm, 'popup.php')) !== null) {
    $out = $src;
    $nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";
    $pri = implode($nl, [
        '<div class="form-row">',
        '<label>Priority</label>',
        '<select name="priority_id">',
        '<option value="">Select priority</option>',
        '<?php foreach($priorityRows as $p){ ?>',
        '<option value="<?php echo (int)$p[\'id\']; ?>" <?php if($priorityId==(int)$p[\'id\']){echo \'selected\';} ?>><?php echo htmlout($p[\'priority_name\']); ?></option>',
        '<?php } ?>',
        '</select>',
        '</div>',
        ''
    ]);
    if (strpos($out, 'tg-no-priority') !== false) echo "crm update: popup.php: Priority already removed\n";
    elseif (substr_count($out, $pri) === 1) {
        $out = str_replace($pri, '<?php /* tg-no-priority: removed from the form; the query keeps its priority */ ?>' . $nl
            . '<input type="hidden" name="priority_id" value="<?php echo (int)$priorityId; ?>">' . $nl, $out);
    } else fwrite(STDERR, "crm update: popup.php: Priority field not as expected, left as it is\n");

    $old = '<textarea name="query_comment" class="query-comment" placeholder="Describe requirement, hotel preference, transport note, special request, etc."><?php echo isset($query[\'query_comment\'])?htmlout($query[\'query_comment\']):\'\'; ?></textarea>';
    $new = '<textarea name="query_comment" class="query-comment" placeholder="Describe requirement, hotel preference, transport note, special request, etc."><?php /* tg-comment-fix: query_comment, or description on older databases */ echo htmlout(isset($query[\'query_comment\']) && trim((string)$query[\'query_comment\'])!=\'\'?$query[\'query_comment\']:(isset($query[\'description\'])?$query[\'description\']:\'\')); ?></textarea>';
    if (strpos($out, 'tg-comment-fix') !== false) echo "crm update: popup.php: comment fix already there\n";
    elseif (substr_count($out, $old) === 1) $out = str_replace($old, $new, $out);
    else fwrite(STDERR, "crm update: popup.php: Comment field not as expected, left as it is\n");

    tg_save($crm, $backupDir, $canLint, 'popup.php', $src, $out, 'Edit Query: Priority removed / comment fix');
}

/* ---- 4. owner portal: orange → TripGalileo purple ------------------------------------------ */
foreach (['owner.php', 'settings/marketplace.php', 'settings/partner_agencies.php'] as $rel) {
    if (!is_file("$crm/$rel")) continue;
    $src = (string) file_get_contents("$crm/$rel");
    $out = str_ireplace(['#E8590C', '#C2410C', '232,89,12', '232, 89, 12'], ['#5D5699', '#4A447F', '93,86,153', '93, 86, 153'], $src);
    tg_save($crm, $backupDir, $canLint, $rel, $src, $out, 'orange → TripGalileo purple');
}

/* ---- 5. Notes tab: the query's Comment / Description pinned above the notes ---------------- */
// The Edit Query comment is saved on the query itself; the Notes tab only listed separate notes.
if (($src = tg_read($crm, 'opportunities/query-detail-notes.php')) !== null) {
    if (strpos($src, 'tg-query-description') !== false) echo "crm update: query-detail-notes.php: description already pinned\n";
    else {
        $nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";
        $anchor = '<div class="bigin-notes-list">' . $nl;
        $pin = implode($nl, [
            '<?php /* tg-query-description: the Comment / Description from Edit Query, pinned above the notes */ $tgQueryDesc=isset($description)?trim((string)$description):\'\'; if($tgQueryDesc!==\'\'){ ?>',
            '<div class="bigin-note-item tg-query-desc">',
            '<div class="owner-dot"><i class="bi bi-pin-angle"></i></div>',
            '<div class="bigin-note-content">',
            '<div class="bigin-note-meta"><b>Query description</b><span>From Edit Query</span></div>',
            '<p><?php echo nl2br(htmlout($tgQueryDesc)); ?></p>',
            '</div>',
            '</div>',
            '<?php } ?>',
            ''
        ]);
        if (substr_count($src, $anchor) === 1) {
            tg_save($crm, $backupDir, $canLint, 'opportunities/query-detail-notes.php', $src, str_replace($anchor, $anchor . $pin, $src), 'query description pinned in Notes');
        } else fwrite(STDERR, "crm update: query-detail-notes.php is not as expected, description not pinned\n");
    }
}

/* ---- 6. Queries list, "Notes" column: the query's Comment / Description when it has no note -- */
// The column showed only the latest separate note, so a comment typed in Edit Query never appeared ("--").
if (($src = tg_read($crm, 'config/function.php')) !== null) {
    if (strpos($src, 'tg-notes-fallback') !== false) echo "crm update: config/function.php: Notes column fallback already there\n";
    else {
        $full = '$noteFull=trim($noteTitle.($noteTitle!=\'\' && $noteText!=\'\'?\' - \':\'\').$noteText);';
        $badge = '$html=\'<span class="query-last-note-badge" title="\'.htmlout($noteFull).\'"><i class="bi bi-sticky"></i><span>\'.htmlout($notePreview).\'</span></span>\';';
        if (substr_count($src, $full) === 1 && substr_count($src, $badge) === 1) {
            $out = str_replace($full, $full
                . ' /* tg-notes-fallback: no note yet → the Comment / Description from Edit Query */ $tgNoteIcon=\'bi-sticky\';'
                . ' if($noteFull===\'\'){$tgDesc=isset($row[\'query_comment\']) && trim((string)$row[\'query_comment\'])!=\'\'?$row[\'query_comment\']:(isset($row[\'description\'])?$row[\'description\']:\'\');'
                . '$noteFull=trim(strip((string)$tgDesc));$tgNoteIcon=\'bi-chat-left-text\';}', $src);
            $out = str_replace($badge, str_replace('<i class="bi bi-sticky"></i>', '<i class="bi \'.$tgNoteIcon.\'"></i>', $badge), $out);
            tg_save($crm, $backupDir, $canLint, 'config/function.php', $src, $out, 'Notes column shows the query description');
        } else fwrite(STDERR, "crm update: config/function.php: Notes column code not as expected, left as it is\n");
    }
}

echo "crm update: done\n";
