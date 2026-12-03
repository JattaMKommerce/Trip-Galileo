<?php
/**
 * Adds a "Visa" item to the CRM's left menu, right under Queries. It opens the Queries list
 * showing only visa queries (the website's visa form creates them as "Name - Visa - Country"
 * with the service type Visa).
 *
 * Run on the server by the website deploy:  php add-visa-menu.php <path to crm/left.php>
 *
 * Safe to run on every deploy:
 *  - if the menu item is already there, it does nothing;
 *  - it keeps one copy of the original file (left.php.before-visa-menu);
 *  - if left.php does not look as expected, or the result fails `php -l`, it changes nothing.
 */

$file = $argv[1] ?? '';
if ($file === '' || !is_file($file)) { fwrite(STDERR, "visa menu: $file not found, nothing changed\n"); exit(0); }

$src = (string) file_get_contents($file);
if (strpos($src, 'tg-visa-menu') !== false) { echo "visa menu: already there\n"; exit(0); }

// 1) where each menu item decides if it is the active one; 2) the end of each main menu link
$where = '/(\$menuActive=\$menuKey==\$activeModuleKey\?\'active\':\'\';\r?\n)/';
$anchor = '/(<span><\?php echo htmlout\(\$menuName\); \?><\/span>\r?\n<\/a>\r?\n)(<\?php if\(\$menuKey==\'companies\')/';
if (preg_match_all($where, $src) !== 1 || preg_match_all($anchor, $src) !== 1) { fwrite(STDERR, "visa menu: left.php is not as expected, nothing changed\n"); exit(0); }
$nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";

// works out the Visa link (and keeps Queries from also looking selected while Visa is open)
$prep = implode($nl, [
    '/* tg-visa-menu: visa enquiries from the website (added by the TripGalileo website deploy) */',
    'if($menuKey==\'opportunities\'){',
    '$tgVisaId=0;',
    '$tgSvc=tableExists(\'query_service_types\')?\'query_service_types\':(tableExists(\'travel_query_service_types\')?\'travel_query_service_types\':\'\');',
    'if($tgSvc!==\'\' && hasColumn($tgSvc,\'service_name\')){',
    '$tgRow=crmRow(\'select id from \'.$tgSvc.\' where \'.(hasColumn($tgSvc,\'service_key\')?\'service_key="visa" or \':\'\').\'lower(service_name) like "%visa%" order by id asc limit 1\');',
    '$tgVisaId=isset($tgRow[\'id\'])?(int)$tgRow[\'id\']:0;',
    '}',
    'if($tgVisaId>0){',
    '$tgVisaHref=\'display?ga=queries&adv_service_type_id=\'.$tgVisaId;',
    '$tgVisaOn=isset($_GET[\'adv_service_type_id\']) && (int)$_GET[\'adv_service_type_id\']===$tgVisaId;',
    '}else{',
    '$tgVisaHref=\'display?ga=queries&keyword=\'.rawurlencode(\'- Visa -\');',
    '$tgVisaOn=isset($_GET[\'keyword\']) && trim((string)$_GET[\'keyword\'])===\'- Visa -\';',
    '}',
    'if($tgVisaOn){$menuActive=\'\';}',
    '}',
    ''
]);
// the link itself, right under Queries
$link = implode($nl, [
    '<?php /* tg-visa-menu */ if($menuKey==\'opportunities\'){ ?>',
    '<a href="<?php echo htmlout($tgVisaHref); ?>" class="main-menu-item <?php echo $tgVisaOn?\'active\':\'\'; ?>" title="Visa">',
    '<i class="bi bi-passport"></i>',
    '<span>Visa</span>',
    '</a>',
    '<?php } ?>',
    ''
]);
$q = function ($t) { return str_replace(['\\', '$'], ['\\\\', '\\$'], $t); };
$out = preg_replace($where, '$1' . $q($prep), $src, 1);
$out = is_string($out) ? preg_replace($anchor, '$1' . $q($link) . '$2', $out, 1) : null;
if (!is_string($out) || $out === $src) { fwrite(STDERR, "visa menu: could not insert, nothing changed\n"); exit(0); }

// check the new file (in a private temp folder, not on the website) before it replaces the old one
$disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));
if (!function_exists('exec') || in_array('exec', $disabled, true)) { fwrite(STDERR, "visa menu: cannot check the result here, nothing changed\n"); exit(0); }
$tmp = tempnam(sys_get_temp_dir(), 'tgvisa');
file_put_contents($tmp, $out);
exec('php -l ' . escapeshellarg($tmp) . ' 2>&1', $lint, $code);
@unlink($tmp);
if ($code !== 0) { fwrite(STDERR, "visa menu: result failed php -l, nothing changed\n" . implode("\n", $lint) . "\n"); exit(0); }

$backup = $file . '.before-visa-menu';
if (!is_file($backup) && !copy($file, $backup)) { fwrite(STDERR, "visa menu: could not keep a backup, nothing changed\n"); exit(0); }
if (file_put_contents($file, $out) === false) { fwrite(STDERR, "visa menu: could not write left.php\n"); exit(0); }
echo "visa menu: added (original kept as " . basename($backup) . ")\n";
