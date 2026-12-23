#!/usr/bin/env python3
"""End-to-end test of the deploy agent on a throw-away copy of a site (runs in CI and on a laptop).

A local web server plays tripgalileo.com, a folder plays the GitHub release (file:// URLs), and the
real scripts/deploy/package.py and deploy/agent/agent.py do the work:
  1 first deploy          5 broken archive        -> nothing changed
  2 same build again       6 bad index.html        -> nothing changed
  3 rollback drill         7 check fails afterwards -> rolled back by itself
  4 second deploy + prune  8 rollback by hand       9 cut-off update undone on the next run
    python3 deploy/test/test_deploy.py
"""

import hashlib
import http.server
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AGENT = os.path.join(ROOT, 'deploy', 'agent', 'agent.py')
PACKAGE = os.path.join(ROOT, 'scripts', 'deploy', 'package.py')
W = tempfile.mkdtemp(prefix='tg-deploy-test-')
TARGET = os.path.join(W, 'home', 'site')
RELEASE = os.path.join(W, 'release')
FAILS = []


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        f.write(text)


def snapshot(root):
    out = {}
    for d, _, files in os.walk(root):
        for n in files:
            p = os.path.join(d, n)
            rel = os.path.relpath(p, root)
            if rel == 'deploy-status.json' or n.startswith('.'):
                continue
            out[rel] = hashlib.sha256(open(p, 'rb').read()).hexdigest()
    return out


class Site(http.server.SimpleHTTPRequestHandler):
    """/crm/* answers 302; a file named BREAK makes / answer 500; unknown paths get index.html."""
    def __init__(self, *a, **k):
        super().__init__(*a, directory=TARGET, **k)

    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        if path.startswith('/crm'):
            self.send_response(302)
            self.send_header('Location', '/crm/login.php')
            self.end_headers()
            return
        if path == '/' and os.path.exists(os.path.join(TARGET, 'BREAK')):
            self.send_error(500)
            return
        if not os.path.splitext(path)[1] and not path.endswith('/'):
            self.path = '/index.html'
        return super().do_GET()


def build(n, asset_tag, extra=None, index=None):
    """A fake build: dist/ = public/ + index.html + assets/."""
    b = os.path.join(W, 'build%d' % n)
    pub, dist = os.path.join(b, 'public'), os.path.join(b, 'dist')
    write(os.path.join(pub, 'robots.txt'), 'User-agent: *\n')
    write(os.path.join(pub, 'images', 'a.txt'), 'image A\n')
    write(os.path.join(pub, 'api', 'ok.php'), '<?php echo "ok";\n')
    for rel, text in (extra or {}).items():
        write(os.path.join(pub, rel), text)
    shutil.copytree(pub, dist)
    write(os.path.join(dist, 'assets', 'index-%s.js' % asset_tag), 'console.log("%s")\n' % asset_tag)
    write(os.path.join(dist, 'assets', 'index-%s.css' % asset_tag), 'body{color:red}/*%s*/\n' % asset_tag)
    write(os.path.join(dist, 'assets', 'chunk-%s.js' % asset_tag), 'export default 1\n')
    write(os.path.join(dist, 'index.html'), index or (
        '<!doctype html><html><head><script type="module" crossorigin src="/assets/index-%s.js"></script>'
        '<link rel="stylesheet" crossorigin href="/assets/index-%s.css"></head><body></body></html>\n'
        % (asset_tag, asset_tag)))
    return b


def publish(b, n, sha_char):
    out = os.path.join(b, 'out')
    sha = sha_char * 40
    subprocess.run([sys.executable, PACKAGE, '--dist', os.path.join(b, 'dist'), '--public', os.path.join(b, 'public'),
                    '--crm', os.path.join(W, 'crm-src'), '--agent', os.path.dirname(AGENT), '--out', out,
                    '--sha', sha, '--build', '%d.1' % (1000 + n), '--seq', str(n)], check=True,
                   stdout=subprocess.DEVNULL)
    os.makedirs(RELEASE, exist_ok=True)
    for name in os.listdir(out):
        shutil.copyfile(os.path.join(out, name), os.path.join(RELEASE, name))
    return sha


def agent(*args, env=None):
    e = dict(os.environ, TG_DEPLOY_CONFIG=os.path.join(W, 'config.json'), TG_DEPLOY_NO_SELF_UPDATE='1', TG_DEPLOY_ECHO='1',
             TG_DEPLOY_CRM_STEPS=os.path.join(W, 'crm-steps.json'))
    e.update(env or {})
    p = subprocess.run([sys.executable, AGENT] + list(args), env=e, stdout=subprocess.PIPE,
                       stderr=subprocess.STDOUT, universal_newlines=True, timeout=600)
    return p.returncode, p.stdout


def status():
    with open(os.path.join(TARGET, 'deploy-status.json')) as f:
        return json.load(f)


def expect(name, cond, detail=''):
    print('%s  %s%s' % ('PASS' if cond else 'FAIL', name, ('  (%s)' % detail) if detail and not cond else ''))
    if not cond:
        FAILS.append(name)


def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Site)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_address[1]
    php = shutil.which('php') or ''
    write(os.path.join(W, 'config.json'), json.dumps({
        'release_base': 'file://' + RELEASE, 'home': os.path.join(W, 'home'), 'base': 'tg-deploy',
        'target': 'site', 'site_url': 'http://127.0.0.1:%d' % port, 'php': php, 'max_seconds': 600,
        'checks': [{'path': '/', 'status': 200, 'entry': True}, {'path': '/hotels', 'status': 200, 'entry': True},
                   {'path': '/robots.txt', 'status': 200}, {'path': '/crm/', 'status': 302}]}))
    # CRM: one file copied into the site, one script that edits a CRM file (only with PHP)
    write(os.path.join(W, 'crm-src', 'tg-extra.php'), '<?php echo "extra";\n')
    write(os.path.join(W, 'crm-src', 'edit.php'), '<?php file_put_contents($argv[1], "<?php // edited\\n"); echo "done: edited\\n";\n')
    steps = [{'copy': 'tg-extra.php', 'to': 'site:crm/tg-extra.php'}]
    if php:
        steps += [{'copy': 'edit.php', 'to': 'deploy:edit.php'}, {'run': ['edit.php', '{target}/crm/left.php']}]
    write(os.path.join(W, 'crm-steps.json'), json.dumps({'requires': 'site:crm/inc.php', 'steps': steps}))

    # the live site before the first agent deploy: an old build plus files the deploy must never touch
    old = build(0, 'old0')
    shutil.copytree(os.path.join(old, 'dist'), TARGET)
    write(os.path.join(TARGET, 'crm', 'inc.php'), '<?php // crm\n')
    write(os.path.join(TARGET, 'crm', 'left.php'), '<?php // menu\n')
    write(os.path.join(TARGET, 'cab-api', 'keep.txt'), 'not ours\n')

    # 1 first deploy
    b1 = build(1, 'aaa1', {'images/a.txt': 'image A v1\n', 'new-dir/b.txt': 'b\n'})
    sha1 = publish(b1, 1, 'a')
    rc, out = agent('manual')
    s = status()
    expect('1 first deploy goes live', rc == 0 and s['state'] == 'live' and s['sha'] == sha1, out[-800:])
    live1 = snapshot(TARGET)
    expect('1 site files match the build', all(live1.get(r) == h for r, h in snapshot(os.path.join(b1, 'dist')).items()))
    expect('1 files outside the build kept', os.path.exists(os.path.join(TARGET, 'cab-api', 'keep.txt')))
    expect('1 old build files kept on the first run', os.path.exists(os.path.join(TARGET, 'assets', 'index-old0.js')))
    expect('1 CRM file installed', os.path.exists(os.path.join(TARGET, 'crm', 'tg-extra.php')))
    if php:
        expect('1 CRM script ran', open(os.path.join(TARGET, 'crm', 'left.php')).read() == '<?php // edited\n')
    live1 = snapshot(TARGET)

    # 2 the same build again: nothing happens
    rc, out = agent('cron')
    expect('2 same build: nothing to do', rc == 0 and snapshot(TARGET) == live1 and 'deploying' not in out, out[-400:])

    # 3 rollback drill: build 2 passes its checks, then is undone on purpose
    b2 = build(2, 'bbb2', {'images/a.txt': 'image A v2\n', 'c.txt': 'new in 2\n'})
    sha2 = publish(b2, 2, 'b')
    rc, out = agent('manual', env={'TG_DEPLOY_DRILL': 'rollback'})
    s = status()
    expect('3 drill rolls back', rc == 1 and s['state'] == 'rolled_back' and s['live_sha'] == sha1, out[-800:])
    expect('3 site exactly as before', snapshot(TARGET) == live1)
    rc, out = agent('cron')
    expect('3 a rolled-back build is not retried by cron', rc == 1 and snapshot(TARGET) == live1, out[-400:])

    # 4 second deploy (force: build 2 was rolled back above) and pruning of the build before the last one
    rc, out = agent('manual', 'force')
    s = status()
    expect('4 second deploy goes live', rc == 0 and s['state'] == 'live' and s['sha'] == sha2, out[-800:])
    expect('4 new file there', os.path.exists(os.path.join(TARGET, 'c.txt')))
    expect('4 previous build files kept', os.path.exists(os.path.join(TARGET, 'assets', 'index-aaa1.js')))
    expect('4 older build files pruned', not os.path.exists(os.path.join(TARGET, 'assets', 'index-old0.js')))
    live2 = snapshot(TARGET)

    # 5 a broken archive: refused, nothing changed
    b3 = build(3, 'ccc3')
    publish(b3, 3, 'c')
    app = [n for n in os.listdir(RELEASE) if n.startswith('app-' + 'c' * 40)][0]
    with open(os.path.join(RELEASE, app), 'ab') as f:
        f.write(b'garbage')
    rc, out = agent('manual')
    s = status()
    expect('5 broken archive refused', rc == 1 and s['state'] == 'failed' and snapshot(TARGET) == live2, out[-600:])

    # 6 index.html that loads a file the build does not have: refused, nothing changed
    b4 = build(4, 'ddd4', index='<!doctype html><script type="module" src="/assets/index-ddd4.js"></script>'
                                '<script src="/assets/missing.js"></script>\n')
    publish(b4, 4, 'd')
    rc, out = agent('manual')
    s = status()
    expect('6 bad index.html refused', rc == 1 and s['state'] == 'failed' and snapshot(TARGET) == live2, out[-600:])

    # 7 a build that breaks the site (here: makes / answer 500): rolled back by itself
    b5 = build(5, 'eee5', {'BREAK': 'x\n'})
    publish(b5, 5, 'e')
    rc, out = agent('hook', 'e' * 40)
    s = status()
    expect('7 broken site rolled back', rc == 1 and s['state'] == 'rolled_back' and s['live_sha'] == sha2, out[-800:])
    expect('7 site exactly as before', snapshot(TARGET) == live2)

    # 8 a good build, then "deploy.sh rollback" by hand
    b6 = build(6, 'fff6', {'c.txt': 'changed in 6\n'})
    sha6 = publish(b6, 6, 'f')
    rc, out = agent('cron')
    expect('8 good build live', rc == 0 and status()['sha'] == sha6, out[-600:])
    rc, out = agent('rollback')
    s = status()
    expect('8 rollback by hand', rc == 0 and s['state'] == 'rolled_back' and s['live_sha'] == sha2, out[-600:])
    expect('8 site exactly as before', snapshot(TARGET) == live2)

    # 9 an update cut off half-way is undone on the next run
    b7 = build(7, 'ggg7')
    publish(b7, 7, '7')
    rc, out = agent('manual', env={'TG_DEPLOY_DRILL': 'none'})
    expect('9 build 7 live', rc == 0, out[-400:])
    live7 = snapshot(TARGET)
    state = json.load(open(os.path.join(W, 'home', 'tg-deploy', 'state', 'state.json')))
    j = os.path.join(state['live_backup'], 'journal.json')
    meta = json.load(open(j))
    meta['state'] = 'applying'
    json.dump(meta, open(j, 'w'))
    state['live_sha'] = meta['prev_sha']
    json.dump(state, open(os.path.join(W, 'home', 'tg-deploy', 'state', 'state.json'), 'w'))
    publish(build(8, 'hhh8'), 8, '8')
    os.remove(os.path.join(RELEASE, [n for n in os.listdir(RELEASE) if n.startswith('app-' + '8' * 40)][0]))
    rc, out = agent('cron')
    expect('9 interrupted update undone', 'was interrupted' in out and snapshot(TARGET) == live2
           and live7 != live2, out[-800:])

    srv.shutdown()
    if FAILS:
        print('\n%d FAILED: %s\nwork folder kept: %s' % (len(FAILS), ', '.join(FAILS), W))
        return 1
    shutil.rmtree(W)
    print('\nall deploy tests passed')
    return 0


if __name__ == '__main__':
    sys.exit(main())
