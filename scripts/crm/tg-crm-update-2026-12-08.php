<?php
/**
 * TripGalileo CRM update (2026-12-08): testing report of 2026-12-08.
 *
 * Run on the server by the website deploy:  php tg-crm-update-2026-12-08.php <crm folder> <backup folder>
 * The deploy first copies two new files into crm/: tg-remember.php and tg-mail-brand.php.
 *
 *  1. Sending an email (Itinerary > Preview > Send Email, and every other "Send Email" box):
 *       headerinc.php  shows "Please wait, email is being sent" while it goes;
 *       footerinc.php  takes that away once the server has answered;
 *       action.php     says "Email sent" / "Email not sent: why" on the page (it used to be an alert
 *                      inside a hidden frame, which browsers often do not show);
 *       config/function.php  crmSendMail() gives up on a mail server that does not answer within 30 s
 *                      (PHPMailer waits 5 minutes by default).
 *  2. Mail page (email_inbox/email_inbox.php): it used to ask the mail server for each of 100 emails one
 *     by one, twice (and for every email in the mailbox when searching), so it loaded for minutes.
 *     Now 50 a page in one request, time limits on the mail server, and searching the newest 1,500.
 *  3. "Remember me" on the login page: inc.php loads tg-remember.php; login.php remembers the browser
 *     for 30 days when the box is ticked (ticked by default).
 *  4. Every email from the CRM goes out in the TripGalileo business layout with the company's details
 *     (config/function.php crmSendMail() → tgMailBrand() in tg-mail-brand.php).
 *
 * Safe to run on every deploy: each change has a marker and is skipped once made; each change looks for
 * exact text and is skipped (with a warning) if the file is not as expected; every changed PHP file must
 * pass a syntax check before it replaces the old one; the original of every changed file is kept once in
 * the backup folder (outside public_html).
 */

$crm = rtrim($argv[1] ?? '', '/');
$backupDir = rtrim($argv[2] ?? '', '/');
if ($crm === '' || !is_file("$crm/inc.php")) { fwrite(STDERR, "crm update: CRM not found at '$crm', nothing changed\n"); exit(0); }
if ($backupDir === '') { fwrite(STDERR, "crm update: no backup folder given, nothing changed\n"); exit(0); }
if (!is_dir($backupDir) && !@mkdir($backupDir, 0700, true)) { fwrite(STDERR, "crm update: could not make $backupDir, nothing changed\n"); exit(0); }

$disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));
$canLint = function_exists('exec') && !in_array('exec', $disabled, true);

function tg_save(string $crm, string $backupDir, bool $canLint, string $rel, string $src, string $out, string $what): void
{
    if ($out === $src) { echo "crm update: $rel: nothing to change ($what)\n"; return; }
    if (substr($rel, -4) === '.php') {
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
    echo "crm update: done: $rel: $what (original kept in " . basename($backupDir) . ")\n";
}

function tg_read(string $crm, string $rel): ?string
{
    if (!is_file("$crm/$rel")) { fwrite(STDERR, "crm update: $rel not found, skipped\n"); return null; }
    return (string) file_get_contents("$crm/$rel");
}

/** replaces $old with $new when $old is there exactly $want times (0 = any number, at least once) */
function tg_swap(string $s, string $old, string $new, int $want, string $rel, string $what, bool &$ok): string
{
    $n = substr_count($s, $old);
    if ($n === 0 || ($want > 0 && $n !== $want)) {
        fwrite(STDERR, "crm update: $rel is not as expected ($what: found $n), not changed\n");
        $ok = false;
        return $s;
    }
    return str_replace($old, $new, $s);
}

$q = function ($t) { return str_replace(['\\', '$'], ['\\\\', '\\$'], $t); };

/* ---- 1 + 4. crmSendMail: business layout and a 30 s limit ---------------------------------- */
if (($src = tg_read($crm, 'config/function.php')) !== null) {
    if (strpos($src, 'tgMailBrand') !== false) echo "crm update: config/function.php: email layout already in place\n";
    else {
        $re = '/^([ \t]*)\$mail->isHTML\(true\);(\s*)\$mail->Subject = \$subject;\s*\$mail->Body = \$htmlBody;/m';
        if (preg_match_all($re, $src) === 1) {
            $add = function ($m) {
                $i = $m[1];
                $nl = strpos($m[2], "\r\n") !== false ? "\r\n" : "\n";
                return $i . '// TripGalileo business layout (company details on every email) and a 30 s limit per step' . $nl
                    . $i . "if (!function_exists('tgMailBrand')) { \$tgBrandFile = (defined('CRM_ROOT') ? CRM_ROOT : dirname(__DIR__)) . '/tg-mail-brand.php'; if (is_file(\$tgBrandFile)) { require_once \$tgBrandFile; } }" . $nl
                    . $i . "if (function_exists('tgMailBrand') && empty(\$options['no_brand'])) { \$htmlBody = tgMailBrand(\$htmlBody); }" . $nl
                    . $i . '$mail->Timeout = 30;' . $nl
                    . $m[0];
            };
            tg_save($crm, $backupDir, $canLint, 'config/function.php', $src, preg_replace_callback($re, $add, $src, 1), 'email layout and send time limit added');
        } else {
            // the live crmSendMail is written differently: put the same lines just before its ->send(),
            // where the message body is already set, using whatever the mailer variable is called
            $start = strpos($src, 'function crmSendMail');
            $seg = '';
            if ($start !== false) {
                $end = preg_match('/\n[ \t]*(?:if\s*\(\s*!\s*function_exists|function\s+\w+\s*\()/', $src, $mm, PREG_OFFSET_CAPTURE, $start + 25) ? $mm[0][1] : strlen($src);
                $seg = substr($src, $start, $end - $start);
            }
            if ($seg !== '' && preg_match('/^([ \t]*)[^\n]*?\$(\w+)->send\(\s*\)/m', $seg, $sm, PREG_OFFSET_CAPTURE)) {
                $i = $sm[1][0];
                $v = '$' . $sm[2][0];
                $nl = strpos($seg, "\r\n") !== false ? "\r\n" : "\n";
                $lines = $i . '// TripGalileo business layout (company details on every email) and a 30 s limit per step' . $nl
                    . $i . "if (!function_exists('tgMailBrand')) { \$tgBrandFile = (defined('CRM_ROOT') ? CRM_ROOT : dirname(__DIR__)) . '/tg-mail-brand.php'; if (is_file(\$tgBrandFile)) { require_once \$tgBrandFile; } }" . $nl
                    . $i . "if (function_exists('tgMailBrand') && empty(\$options['no_brand'])) { " . $v . '->Body = tgMailBrand(' . $v . '->Body); }' . $nl
                    . $i . $v . '->Timeout = 30;' . $nl;
                $at = $start + $sm[0][1];
                tg_save($crm, $backupDir, $canLint, 'config/function.php', $src, substr($src, 0, $at) . $lines . substr($src, $at), 'email layout and send time limit added (before send)');
            } else {
                // counts only (no code), so the deploy log says how the live file differs
                fwrite(STDERR, 'crm update: config/function.php is not as expected (crmSendMail: functions ' . substr_count($src, 'function crmSendMail')
                    . ', isHTML ' . substr_count($src, 'isHTML(') . ', send calls in it ' . preg_match_all('/->send\(/', $seg) . ', file bytes ' . strlen($src) . "), email layout not added\n");
            }
        }
    }
}

/* ---- 1. "Please wait, email is being sent" for every Send Email box ------------------------ */
if (($src = tg_read($crm, 'headerinc.php')) !== null) {
    $new = "if(action==='sendcommonemail'){return true;}";
    if (strpos($src, $new) !== false) echo "crm update: headerinc.php: sending notice already on every Send Email\n";
    else {
        $ok = true;
        $out = tg_swap($src, "if(action==='sendcommonemail' && fieldValue(form,'module_key')==='opportunities'){return true;}", $new, 1, 'headerinc.php', 'Send Email notice', $ok);
        if ($ok) tg_save($crm, $backupDir, $canLint, 'headerinc.php', $src, $out, 'sending notice on every Send Email');
    }
}

if (($src = tg_read($crm, 'footerinc.php')) !== null) {
    if (strpos($src, 'tg-mail-frame') !== false) echo "crm update: footerinc.php: sending notice already closes itself\n";
    else {
        $ok = true;
        $out = tg_swap($src, '<iframe name="actoinfrm" id="actoinfrm" ', '<iframe name="actoinfrm" id="actoinfrm" data-tg-mail-frame="1" onload="try{if(window.tbAlert&&tbAlert.hideMailLoader){setTimeout(tbAlert.hideMailLoader,600);}}catch(e){}" ', 1, 'footerinc.php', 'action frame', $ok);
        if ($ok) tg_save($crm, $backupDir, $canLint, 'footerinc.php', $src, $out, 'sending notice closes when the server answers');
    }
}

/* ---- 1. "Email sent" / "Email not sent" on the page ---------------------------------------- */
if (($src = tg_read($crm, 'action.php')) !== null) {
    if (strpos($src, 'tg-mail-result') !== false) echo "crm update: action.php: email results already shown on the page\n";
    else {
        $ok = true;
        $out = tg_swap($src,
            "<script>alert('Email sent successfully');parent.closepop2();",
            "<script>/*tg-mail-result*/try{parent.tbAlert.deferToast('Email sent successfully',{type:'success',title:'Email sent'});}catch(e){alert('Email sent successfully');}parent.closepop2();",
            0, 'action.php', 'email sent message', $ok);
        $n = 0;
        $out = preg_replace_callback(
            "/<script>alert\\('Email failed: <\\?php echo htmlout\\(\\$(\\w+)\\); \\?>'\\);<\\/script>/",
            function ($m) { return "<script>/*tg-mail-result*/var tgMsg=<?php echo json_encode('Email failed: '.\$" . $m[1] . ",JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT); ?>;try{parent.tbAlert.hideMailLoader();parent.tbAlert.info(tgMsg,{type:'error',title:'Email not sent'});}catch(e){alert(tgMsg);}</script>"; },
            $out, -1, $n);
        if ($n === 0) { fwrite(STDERR, "crm update: action.php is not as expected (email failed message: found 0), not changed\n"); $ok = false; }
        $out = str_replace(
            "<script>alert('Please enter email and subject');</script>",
            "<script>/*tg-mail-result*/try{parent.tbAlert.hideMailLoader();parent.tbAlert.toast('Please enter email and subject',{type:'warning'});}catch(e){alert('Please enter email and subject');}</script>",
            $out);
        if ($ok) tg_save($crm, $backupDir, $canLint, 'action.php', $src, $out, "email sent / not sent shown on the page ($n failure messages)");
    }
}

/* ---- 1b. "Email not sent" also when the reason has characters that are not valid UTF-8 -------
 * (json_encode() then returns false, the script tag becomes "var tgMsg=;" and no message shows) */
if (($src = tg_read($crm, 'action.php')) !== null && strpos($src, 'tg-mail-result') !== false) {
    $old = <<<'TXT'
JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT); ?>;try{parent.tbAlert.hideMailLoader();parent.tbAlert.info(tgMsg
TXT;
    $new = <<<'TXT'
JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|(defined('JSON_INVALID_UTF8_SUBSTITUTE')?JSON_INVALID_UTF8_SUBSTITUTE:0)) ?: '"Email not sent"'; ?>;try{parent.tbAlert.hideMailLoader();parent.tbAlert.info(tgMsg
TXT;
    if (strpos($src, $new) !== false) echo "crm update: action.php: email failure message already safe for any characters\n";
    else {
        $ok = true;
        $n = substr_count($src, $old);
        $out = tg_swap($src, $old, $new, 0, 'action.php', 'email failure message', $ok);
        if ($ok) tg_save($crm, $backupDir, $canLint, 'action.php', $src, $out, "email failure message safe for any characters ($n places)");
    }
}

/* ---- 2. the Mail page ---------------------------------------------------------------------- */
$rel = 'email_inbox/email_inbox.php';
if (($src = tg_read($crm, $rel)) !== null) {
    if (strpos($src, 'tg-mail-fast') !== false) echo "crm update: $rel: mail page already quick\n";
    else {
        $ok = true;
        $out = tg_swap($src, '$limit=100;', '$limit=50;', 1, $rel, 'page size', $ok);
        $out = tg_swap($out, "\$imapError='';\n\$imapOpenFlag=",
            "// tg-mail-fast: never wait minutes for the mail server\n"
            . "if(function_exists('imap_timeout')){@imap_timeout(IMAP_OPENTIMEOUT,15);@imap_timeout(IMAP_READTIMEOUT,25);@imap_timeout(IMAP_WRITETIMEOUT,25);@imap_timeout(IMAP_CLOSETIMEOUT,5);}\n"
            . "@set_time_limit(120);\n"
            . "\$imapError='';\n\$imapOpenFlag=", 1, $rel, 'mail server connection', $ok);
        // the page: all its emails in one request instead of one by one
        $out = tg_swap($out,
            "foreach(\$pageUids as \$mailUid){\n\$overview=@imap_fetch_overview(\$imap,\$mailUid,FT_UID);\nif(!is_array(\$overview) || count(\$overview)==0){continue;}\n\$o=\$overview[0];",
            "\$tgOverviews=array();\n"
            . "if(count(\$pageUids)>0){\$tgList=@imap_fetch_overview(\$imap,implode(',',array_map('intval',\$pageUids)),FT_UID);if(is_array(\$tgList)){foreach(\$tgList as \$tgO){if(isset(\$tgO->uid)){\$tgOverviews[(int)\$tgO->uid]=\$tgO;}}}}\n"
            . "\$tgAttachChecks=0;\n"
            . "foreach(\$pageUids as \$mailUid){\n"
            . "if(!isset(\$tgOverviews[(int)\$mailUid])){continue;}\n"
            . "\$o=\$tgOverviews[(int)\$mailUid];",
            1, $rel, 'mail list', $ok);
        $out = tg_swap($out, "'has_attachment'=>tbMailHasAttachment(\$imap,\$mailUid)", "'has_attachment'=>(\$tgAttachChecks++<20?tbMailHasAttachment(\$imap,\$mailUid):false)", 1, $rel, 'attachment check', $ok);
        // search: the newest 1,500 emails, 300 per request
        $out = tg_swap($out,
            "foreach(\$uids as \$mailUid){\n\$overview=@imap_fetch_overview(\$imap,\$mailUid,FT_UID);\nif(!is_array(\$overview) || count(\$overview)==0){continue;}\n\$o=\$overview[0];",
            "\$tgSearchUids=array_slice(\$uids,0,1500);\n"
            . "\$tgSearch=array();\n"
            . "foreach(array_chunk(\$tgSearchUids,300) as \$tgChunk){\$tgList=@imap_fetch_overview(\$imap,implode(',',array_map('intval',\$tgChunk)),FT_UID);if(is_array(\$tgList)){foreach(\$tgList as \$tgO){if(isset(\$tgO->uid)){\$tgSearch[(int)\$tgO->uid]=\$tgO;}}}}\n"
            . "foreach(\$tgSearchUids as \$mailUid){\n"
            . "if(!isset(\$tgSearch[(int)\$mailUid])){continue;}\n"
            . "\$o=\$tgSearch[(int)\$mailUid];",
            1, $rel, 'mail search', $ok);
        if ($ok) tg_save($crm, $backupDir, $canLint, $rel, $src, $out, 'mail page loads 50 at a time in one request, with time limits');
    }
}

/* ---- 3. Remember me ------------------------------------------------------------------------ */
if (!is_file("$crm/tg-remember.php")) fwrite(STDERR, "crm update: tg-remember.php not found, remember me not added\n");
else {
    if (($src = tg_read($crm, 'inc.php')) !== null) {
        if (strpos($src, 'tg-remember.php') !== false) echo "crm update: inc.php: remember me already loaded\n";
        else {
            $re = '/^require_once __DIR__\.\'\/config\/setting\.php\';[ \t]*\r?\n/m';
            if (preg_match_all($re, $src) === 1) {
                $nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";
                $line = "if(is_file(__DIR__.'/tg-remember.php')){require_once __DIR__.'/tg-remember.php';}" . $nl;
                tg_save($crm, $backupDir, $canLint, 'inc.php', $src, preg_replace($re, '$0' . $q($line), $src, 1), 'remember me loaded');
            } else fwrite(STDERR, "crm update: inc.php is not as expected, remember me not added\n");
        }
    }
    if (($src = tg_read($crm, 'login.php')) !== null) {
        if (strpos($src, 'tgCrmRememberAfterLogin') !== false) echo "crm update: login.php: remember me already wired\n";
        else {
            $ok = true;
            $out = tg_swap($src, "if(\$loginStatus=='yes'){\nredirect('display?ga=dashboard');",
                "if(\$loginStatus=='yes'){\nif(function_exists('tgCrmRememberAfterLogin')){tgCrmRememberAfterLogin(!empty(\$_POST['remember']));}\nredirect('display?ga=dashboard');",
                1, 'login.php', 'sign-in', $ok);
            $out = tg_swap($out, '<input type="checkbox" name="remember" value="1"> Remember me', '<input type="checkbox" name="remember" value="1" checked> Remember me', 1, 'login.php', 'remember box', $ok);
            if ($ok) tg_save($crm, $backupDir, $canLint, 'login.php', $src, $out, 'remember me works (ticked by default)');
        }
    }
    // signing out forgets the browser (tg-remember.php also does this when it sees logout.php)
    if (($src = tg_read($crm, 'logout.php')) !== null) {
        if (strpos($src, 'tgCrmRememberForget') !== false) echo "crm update: logout.php: sign-out already forgets the browser\n";
        else {
            $re = '/^\$_SESSION = \[\];[ \t]*\r?$/m';
            if (preg_match_all($re, $src) === 1) {
                $out = preg_replace($re, "if(function_exists('tgCrmRememberForget')){tgCrmRememberForget();}\n\$0", $src, 1);
                tg_save($crm, $backupDir, $canLint, 'logout.php', $src, $out, 'sign-out forgets the remembered browser');
            } else fwrite(STDERR, "crm update: logout.php is not as expected, sign-out relies on tg-remember.php alone\n");
        }
    }
}
