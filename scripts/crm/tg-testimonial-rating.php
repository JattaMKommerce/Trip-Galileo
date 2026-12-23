<?php
/**
 * CRM → Website → Testimonials: the form gets a "Star rating" choice (Not rated, or 5 to 1 stars), so the
 * website's traveller reviews can show the stars each guest really gave. Before, the form always saved 0.
 * action.php already saves the rating field; only the form changes.
 *
 * Run on the server by the website deploy:  php tg-testimonial-rating.php <crm folder> <backup folder>
 * Safe to run on every deploy: does nothing when already done or when the form is not exactly as expected;
 * keeps the original in the backup folder; checks the PHP of the result before writing it.
 */
$crm = rtrim($argv[1] ?? '', '/');
$backupDir = rtrim($argv[2] ?? '', '/');
$rel = 'website_settings/website_settings.php';
$file = "$crm/$rel";
if ($crm === '' || !is_file($file)) { fwrite(STDERR, "testimonial rating: $file not found, nothing changed\n"); exit(0); }
if ($backupDir === '' || (!is_dir($backupDir) && !@mkdir($backupDir, 0700, true))) { fwrite(STDERR, "testimonial rating: could not make the backup folder, nothing changed\n"); exit(0); }
$src = (string) file_get_contents($file);
if (strpos($src, 'Star rating (what the guest gave)') !== false) { echo "testimonial rating: already there\n"; exit(0); }
$old = '<option value="0"\'.($status==0?\' selected\':\'\').\'>Inactive</option></select></div></div><input type="hidden" name="slug" value="\'.htmlout($slug).\'"><input type="hidden" name="author_name" value="\'.$title.\'"><input type="hidden" name="author_role" value="\'.$subtitle.\'"><input type="hidden" name="rating" value="0">';
$new = '<option value="0"\'.($status==0?\' selected\':\'\').\'>Inactive</option></select></div>\';$stars=$id>0?(int)round((float)$rating):0;$html.=\'<div><label>Star rating (what the guest gave)</label><select name="rating" class="drawer-control"\'.$disabled.\'><option value="0"\'.($stars<1?\' selected\':\'\').\'>Not rated</option>\';for($sv=5;$sv>=1;$sv--){$html.=\'<option value="\'.$sv.\'"\'.($stars==$sv?\' selected\':\'\').\'>\'.str_repeat(\'★\',$sv).\' \'.$sv.\' of 5</option>\';}$html.=\'</select></div></div><input type="hidden" name="slug" value="\'.htmlout($slug).\'"><input type="hidden" name="author_name" value="\'.$title.\'"><input type="hidden" name="author_role" value="\'.$subtitle.\'">';
if (substr_count($src, $old) !== 1) { fwrite(STDERR, "testimonial rating: the testimonial form is not as expected, nothing changed\n"); exit(0); }
$out = str_replace($old, $new, $src);
try { token_get_all($out, TOKEN_PARSE); } catch (\Throwable $e) { fwrite(STDERR, "testimonial rating: result could not be read as PHP, nothing changed (" . $e->getMessage() . ")\n"); exit(0); }
$bk = $backupDir . '/' . str_replace('/', '__', $rel);
if (!is_file($bk) && !copy($file, $bk)) { fwrite(STDERR, "testimonial rating: could not keep a backup, nothing changed\n"); exit(0); }
if (file_put_contents($file, $out) === false) { fwrite(STDERR, "testimonial rating: could not write the form\n"); exit(0); }
echo "::notice::testimonial rating: done: Star rating added to the testimonial form (original kept in " . basename($backupDir) . ")\n";
