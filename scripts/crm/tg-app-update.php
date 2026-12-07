<?php
/**
 * Adds "Mobile app" to the CRM's left menu (CRM admins only), right under Queries. It opens
 * crm/tg-app.php: everyone who installed the TripGalileo app, their phone, location and account.
 *
 * Run on the server by the website deploy:  php tg-app-update.php <path to crm/left.php> <backup folder>
 *
 * Safe to run on every deploy: does nothing when the item is there; changes nothing when left.php is
 * not as expected or the result does not pass PHP's syntax check; keeps the original once in the
 * backup folder (outside public_html).
 */

$file = $argv[1] ?? '';
$backupDir = rtrim($argv[2] ?? '', '/');
if ($file === '' || !is_file($file)) { fwrite(STDERR, "app menu: $file not found, nothing changed\n"); exit(0); }

$src = (string) file_get_contents($file);
if (strpos($src, 'tg-app-menu') !== false) { echo "app menu: already there\n"; exit(0); }

// the extra items that follow a main menu link start here (exactly once in left.php)
$anchor = '/^(<\?php if\(\$menuKey==\'companies\' && function_exists\(\'crmPaymentsCanAny\'\))/m';
if (preg_match_all($anchor, $src) !== 1) { fwrite(STDERR, "app menu: left.php is not as expected, nothing changed\n"); exit(0); }
$nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";

$link = implode($nl, [
    '<?php /* tg-app-menu: Mobile app (added by the TripGalileo website deploy) */ if($menuKey==\'opportunities\' && (!function_exists(\'crmIsAdminUser\') || crmIsAdminUser())){ ?>',
    '<a href="tg-app.php" class="main-menu-item <?php echo basename((string)($_SERVER[\'SCRIPT_NAME\'] ?? \'\'))===\'tg-app.php\'?\'active\':\'\'; ?>" title="Mobile app">',
    '<i class="bi bi-phone"></i>',
    '<span>Mobile app</span>',
    '</a>',
    '<?php } ?>',
    ''
]);
$out = preg_replace($anchor, str_replace(['\\', '$'], ['\\\\', '\\$'], $link) . '$1', $src, 1);
if (!is_string($out) || $out === $src) { fwrite(STDERR, "app menu: could not insert, nothing changed\n"); exit(0); }

// PHP's own parser (Hostinger turns exec() off, so no `php -l`)
try { token_get_all($out, TOKEN_PARSE); }
catch (\Throwable $e) { fwrite(STDERR, "app menu: result failed the syntax check, nothing changed: " . $e->getMessage() . "\n"); exit(0); }

if ($backupDir !== '') {
    if (!is_dir($backupDir)) @mkdir($backupDir, 0700, true);
    $bk = $backupDir . '/left.php.before-app-menu';
    if (!is_file($bk) && !copy($file, $bk)) { fwrite(STDERR, "app menu: could not keep a backup, nothing changed\n"); exit(0); }
}
if (file_put_contents($file, $out) === false) { fwrite(STDERR, "app menu: could not write left.php\n"); exit(0); }
echo "app menu: added\n";
