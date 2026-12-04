<?php
/**
 * Adds a "Hannah learning" item to the CRM's left menu, under Queries (and Visa). It opens
 * crm/tg-hannah.php: the questions visitors asked Hannah, the answers staff approve for her, and
 * the visitors' voice recordings.
 *
 * Run on the server by the website deploy, after add-visa-menu.php:
 *   php add-hannah-menu.php <path to crm/left.php>
 *
 * Safe to run on every deploy: does nothing if the item is there; keeps one copy of the original
 * (left.php.before-hannah-menu); changes nothing if left.php looks different or the result fails `php -l`.
 */

$file = $argv[1] ?? '';
if ($file === '' || !is_file($file)) { fwrite(STDERR, "hannah menu: $file not found, nothing changed\n"); exit(0); }

$src = (string) file_get_contents($file);
if (strpos($src, 'tg-hannah-menu') !== false) { echo "hannah menu: already there\n"; exit(0); }

// the menu items that follow each main menu link start here (exactly once in left.php)
$anchor = '/^(<\?php if\(\$menuKey==\'companies\' && function_exists\(\'crmPaymentsCanAny\'\))/m';
if (preg_match_all($anchor, $src) !== 1) { fwrite(STDERR, "hannah menu: left.php is not as expected, nothing changed\n"); exit(0); }
$nl = strpos($src, "\r\n") !== false ? "\r\n" : "\n";

$link = implode($nl, [
    '<?php /* tg-hannah-menu: Hannah learning (added by the TripGalileo website deploy) */ if($menuKey==\'opportunities\'){ ?>',
    '<a href="tg-hannah.php" class="main-menu-item <?php echo basename((string)($_SERVER[\'SCRIPT_NAME\'] ?? \'\'))===\'tg-hannah.php\'?\'active\':\'\'; ?>" title="Hannah learning">',
    '<i class="bi bi-mic"></i>',
    '<span>Hannah learning</span>',
    '</a>',
    '<?php } ?>',
    ''
]);
$out = preg_replace($anchor, str_replace(['\\', '$'], ['\\\\', '\\$'], $link) . '$1', $src, 1);
if (!is_string($out) || $out === $src) { fwrite(STDERR, "hannah menu: could not insert, nothing changed\n"); exit(0); }

$disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));
if (!function_exists('exec') || in_array('exec', $disabled, true)) { fwrite(STDERR, "hannah menu: cannot check the result here, nothing changed\n"); exit(0); }
$tmp = tempnam(sys_get_temp_dir(), 'tghannah');
file_put_contents($tmp, $out);
exec('php -l ' . escapeshellarg($tmp) . ' 2>&1', $lint, $code);
@unlink($tmp);
if ($code !== 0) { fwrite(STDERR, "hannah menu: result failed php -l, nothing changed\n" . implode("\n", $lint) . "\n"); exit(0); }

$backup = $file . '.before-hannah-menu';
if (!is_file($backup) && !copy($file, $backup)) { fwrite(STDERR, "hannah menu: could not keep a backup, nothing changed\n"); exit(0); }
if (file_put_contents($file, $out) === false) { fwrite(STDERR, "hannah menu: could not write left.php\n"); exit(0); }
echo "hannah menu: added (original kept as " . basename($backup) . ")\n";
