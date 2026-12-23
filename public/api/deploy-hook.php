<?php
/**
 * Starts the website deploy agent on this server (~/tg-deploy/agent, see deploy/README.md).
 *
 * GitHub Actions calls it (POST) after publishing a new build on the repository's "deploy-store"
 * release. It takes no files and needs no secret: the agent itself downloads the build that the
 * release's pointer.json names and checks every file against its checksum, so all a caller can do is
 * make the server look for a new build, at most once every 10 seconds.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function hook_reply(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body), "\n";
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    hook_reply(405, ['error' => 'POST only']);
}

$home = '';
if (function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
    $pw = @posix_getpwuid(posix_geteuid());
    $home = is_array($pw) ? (string)($pw['dir'] ?? '') : '';
}
if ($home === '' || !is_dir($home . '/tg-deploy')) {
    $home = dirname(__DIR__, 4); // public_html/api -> public_html -> <domain> -> domains -> home
}
$agent = $home . '/tg-deploy/agent/deploy.sh';
if (!is_file($agent)) {
    hook_reply(503, ['error' => 'deploy agent not installed']);
}

$stampFile = $home . '/tg-deploy/state/hook-last';
$last = @filemtime($stampFile);
if ($last !== false && time() - $last < 10) {
    header('Retry-After: 10');
    hook_reply(429, ['error' => 'asked a moment ago', 'status' => '/deploy-status.json']);
}
@touch($stampFile);

$sha = (string)($_POST['sha'] ?? '');
if (!preg_match('/^[0-9a-f]{40}$/', $sha)) {
    $sha = '';
}
if (!function_exists('proc_open')) {
    hook_reply(500, ['error' => 'the agent cannot be started from here']);
}

// setsid -f: the agent runs on in its own session, so this request ends at once
$cmd = ['/usr/bin/setsid', '-f', '/bin/bash', $agent, 'hook'];
if ($sha !== '') {
    $cmd[] = $sha;
}
$out = $home . '/tg-deploy/logs/hook-output.log';
$proc = @proc_open(
    $cmd,
    [0 => ['file', '/dev/null', 'r'], 1 => ['file', $out, 'a'], 2 => ['file', $out, 'a']],
    $pipes,
    $home,
    ['PATH' => '/usr/local/bin:/usr/bin:/bin', 'HOME' => $home, 'LANG' => 'C.UTF-8']
);
if (!is_resource($proc)) {
    hook_reply(500, ['error' => 'could not start the agent']);
}
$code = proc_close($proc);
hook_reply($code === 0 ? 202 : 500, $code === 0
    ? ['accepted' => true, 'status' => '/deploy-status.json']
    : ['error' => 'the agent did not start (' . $code . ')']);
