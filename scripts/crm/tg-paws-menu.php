<?php
/**
 * Adds "Paws" to the CRM's left menu, right under Queries: crm/tg-paws.php, the requests to travel with a pet from
 * the website. Shown to everyone who may view Queries, and only where the page exists (a business's copy of the CRM
 * does not have it).
 *
 * Run on the server by the website deploy:  php tg-paws-menu.php <path to crm/left.php> <backup folder>
 * Safe to run on every deploy, the same way as tg-app-update.php.
 */

$file = $argv[1] ?? '';
$backupDir = rtrim($argv[2] ?? '', '/');
if ($file === '' || !is_file($file)) { fwrite(STDERR, "paws menu: $file not found, nothing changed\n"); exit(0); }

$src = (string) file_get_contents($file);
if (strpos($src, 'tg-paws-menu') !== false) { echo "paws menu: already there\n"; exit(0); }

// the extra items that follow a main menu link start here (exactly once in left.php)
$anchor = '/^(<\?php if\(\$menuKey==\'companies\' && function_exists\(\'crmPaymentsCanAny\'\))/m';
if (preg_match_all($anchor, $src) !== 1) { fwrite(STDERR, "paws menu: left.php is not as expected, nothing changed\n"); exit(0); }
$nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";

$link = implode($nl, [
    '<?php /* tg-paws-menu: Paws (added by the TripGalileo website deploy) */ if($menuKey==\'opportunities\' && is_file(__DIR__.\'/tg-paws.php\') && (!function_exists(\'crmCanModuleAction\') || crmCanModuleAction(\'opportunities\',\'view\'))){ ?>',
    '<a href="tg-paws.php" class="main-menu-item <?php echo basename((string)($_SERVER[\'SCRIPT_NAME\'] ?? \'\'))===\'tg-paws.php\'?\'active\':\'\'; ?>" title="Paws">',
    '<i class="bi"><svg viewBox="0 0 16 16" width="1em" height="1em" fill="currentColor" aria-hidden="true"><ellipse cx="3" cy="7" rx="1.5" ry="2"/><ellipse cx="6.1" cy="3.6" rx="1.6" ry="2.2"/><ellipse cx="9.9" cy="3.6" rx="1.6" ry="2.2"/><ellipse cx="13" cy="7" rx="1.5" ry="2"/><path d="M8 7.2c-2.2 0-4.3 2.5-4.3 4.6 0 1.4 1 2.2 2.2 2.2.8 0 1.3-.4 2.1-.4s1.3.4 2.1.4c1.2 0 2.2-.8 2.2-2.2 0-2.1-2.1-4.6-4.3-4.6z"/></svg></i>',
    '<span>Paws</span>',
    '</a>',
    '<?php } ?>',
    ''
]);
$out = preg_replace($anchor, str_replace(['\\', '$'], ['\\\\', '\\$'], $link) . '$1', $src, 1);
if (!is_string($out) || $out === $src) { fwrite(STDERR, "paws menu: could not insert, nothing changed\n"); exit(0); }

// PHP's own parser (Hostinger turns exec() off, so no `php -l`)
try { token_get_all($out, TOKEN_PARSE); }
catch (\Throwable $e) { fwrite(STDERR, "paws menu: result failed the syntax check, nothing changed: " . $e->getMessage() . "\n"); exit(0); }

if ($backupDir !== '') {
    if (!is_dir($backupDir)) @mkdir($backupDir, 0700, true);
    $bk = $backupDir . '/left.php.before-paws-menu';
    if (!is_file($bk) && !copy($file, $bk)) { fwrite(STDERR, "paws menu: could not keep a backup, nothing changed\n"); exit(0); }
}
if (file_put_contents($file, $out) === false) { fwrite(STDERR, "paws menu: could not write left.php\n"); exit(0); }
echo "paws menu: added\n";
