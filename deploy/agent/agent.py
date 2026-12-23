#!/usr/bin/env python3
"""TripGalileo website deploy agent. Runs on the Hostinger server, never on GitHub.

GitHub Actions builds the site and publishes it as files on the repository's "deploy-store" release
(pointer.json names the newest build). This agent fetches that build over HTTPS, checks every file
against its checksum, puts it live in a safe order, checks the live site, and undoes the update by
itself if anything is wrong. Nothing has to connect *to* the server for a deploy.

    deploy.sh cron            look for a new build (hPanel cron job, every 5 minutes)
    deploy.sh hook [sha]      the same, started by public/api/deploy-hook.php after a GitHub run
    deploy.sh manual [force]  by hand over SSH; "force" deploys the pointer's build even if it is
                              already live, older, or failed before
    deploy.sh rollback        put the previous release back by hand
    deploy.sh status          print the last deploy's status

Only the Python standard library and curl are used (Python 3.9 on the server).
"""

import datetime
import fcntl
import hashlib
import json
import os
import py_compile
import re
import shutil
import signal
import stat
import subprocess
import sys
import tarfile
import tempfile
import time
import traceback

VERSION = '2026-12-23.1'
HERE = os.path.dirname(os.path.abspath(__file__))
HEX40 = re.compile(r'^[0-9a-f]{40}$')
HEX64 = re.compile(r'^[0-9a-f]{64}$')
BUILD = re.compile(r'^[0-9]+\.[0-9]+$')
SAFE_NAME = re.compile(r'^[A-Za-z0-9][A-Za-z0-9._-]*$')
CODE_EXT = ('.php', '.css', '.js', '.html', '.htm', '.json', '.htaccess')


class DeployError(Exception):
    def __init__(self, msg, transient=False, checks=None):
        Exception.__init__(self, msg)
        self.transient = transient
        self.checks = checks or []


class DeployTimeout(DeployError):
    pass


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def stamp():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def read_json(path, default=None):
    try:
        with open(path) as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def write_json(path, data):
    """Atomic: readers see the old or the new file, never half of one."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = os.path.join(os.path.dirname(path), '.%s.%d.tmp' % (os.path.basename(path), os.getpid()))
    with open(tmp, 'w') as f:
        json.dump(data, f, indent=1, sort_keys=True)
        f.write('\n')
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)


def run(cmd, timeout=120, cwd=None):
    try:
        p = subprocess.run(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           universal_newlines=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return 124, 'timed out after %d s' % timeout
    except OSError as e:
        return 127, str(e)
    return p.returncode, p.stdout


class Cfg:
    def __init__(self):
        path = os.environ.get('TG_DEPLOY_CONFIG') or os.path.join(HERE, 'config.json')
        c = read_json(path)
        if not c:
            raise SystemExit('deploy agent: config not found: %s' % path)
        self.home = os.path.expanduser(c.get('home', '~'))

        def under_home(p):
            return p if os.path.isabs(p) else os.path.join(self.home, p)

        self.base = under_home(c.get('base', 'tg-deploy'))
        self.target_rel = c['target']
        self.target = under_home(c['target'])
        self.release = c['release_base'].rstrip('/')
        self.site = c['site_url'].rstrip('/')
        self.php = c.get('php') or ''
        self.max_seconds = int(c.get('max_seconds', 1500))
        self.keep = int(c.get('keep_backups', 5))
        self.checks = c.get('checks', [])
        self.crm_steps = os.environ.get('TG_DEPLOY_CRM_STEPS') or ''
        for d in ('state', 'logs', 'stage', 'cache', 'backups'):
            os.makedirs(os.path.join(self.base, d), exist_ok=True)

    def path(self, *parts):
        return os.path.join(self.base, *parts)

    def short(self, text):
        """Messages that go into the public status file never show server paths."""
        return str(text).replace(self.target, '<site>').replace(self.base, '<deploy>').replace(self.home, '~')


class Log:
    def __init__(self, cfg, echo):
        self.cfg = cfg
        self.echo = echo

    def __call__(self, msg, level='info'):
        line = '%s %-5s %s' % (now(), level, msg)
        path = self.cfg.path('logs', 'deploy-%s.log' % datetime.date.today().isoformat())
        with open(path, 'a') as f:
            f.write(line + '\n')
        if self.echo:
            print(line, flush=True)


class State:
    """What is live (state/state.json) and the public status (public_html/deploy-status.json)."""
    PUBLIC = ('sha', 'short', 'build', 'seq', 'state', 'trigger', 'started', 'finished', 'message',
              'problems', 'warnings', 'retry', 'live_sha', 'live_build', 'last_error', 'last_error_at',
              'agent', 'updated')

    def __init__(self, cfg):
        self.cfg = cfg
        self.data = read_json(cfg.path('state', 'state.json'), {}) or {}
        self.data.setdefault('failures', {})
        self.status = read_json(cfg.path('state', 'status.json'), {}) or {}

    def get(self, key, default=None):
        return self.data.get(key, default)

    def save(self):
        write_json(self.cfg.path('state', 'state.json'), self.data)

    def set_status(self, **kw):
        self.status.update(kw)
        self.status['agent'] = VERSION
        self.status['updated'] = now()
        self.status['live_sha'] = self.data.get('live_sha')
        self.status['live_build'] = self.data.get('live_build')
        write_json(self.cfg.path('state', 'status.json'), self.status)
        public = dict((k, self.status.get(k)) for k in self.PUBLIC)
        for k in ('message', 'last_error'):
            if public.get(k):
                public[k] = self.cfg.short(public[k])
        public['problems'] = [self.cfg.short(p) for p in (public.get('problems') or [])][:20]
        public['warnings'] = [self.cfg.short(p) for p in (public.get('warnings') or [])][:20]
        try:
            write_json(os.path.join(self.cfg.target, 'deploy-status.json'), public)
        except OSError:
            pass

    def fail(self, build, kind, msg):
        f = self.data['failures'].get(build) or {'count': 0}
        f.update(kind=kind, count=f['count'] + 1, at=now(), message=str(msg)[:300])
        self.data['failures'][build] = f
        # keep only the last 20 failure records
        for b in sorted(self.data['failures'], key=lambda b: self.data['failures'][b]['at'])[:-20]:
            del self.data['failures'][b]
        self.save()


# --------------------------------------------------------------------------------------- network

class Net:
    def __init__(self, cfg):
        self.cfg = cfg

    def download(self, url, dest, max_time=600):
        part = dest + '.part'
        code, out = run(['curl', '-fsSL', '--retry', '4', '--retry-delay', '5', '--retry-all-errors',
                         '--connect-timeout', '20', '--max-time', str(max_time), '-o', part, url],
                        timeout=max_time * 5 + 60)
        if code != 0:
            try:
                os.remove(part)
            except OSError:
                pass
            last = out.strip().splitlines()[-1] if out.strip() else ''
            raise DeployError('could not download %s (curl %s: %s)'
                              % (url.rsplit('/', 1)[-1], code, last[-160:]), transient=True)
        os.replace(part, dest)

    def http(self, url, head=False, timeout=40):
        fd, tmp = tempfile.mkstemp(dir=self.cfg.path('state'), prefix='.check-')
        os.close(fd)
        cmd = ['curl', '-sS', '-o', tmp, '-w', '%{http_code} %{content_type}', '--connect-timeout', '10',
               '--max-time', str(timeout), '-H', 'Cache-Control: no-cache', '-A', 'TripGalileo-deploy-check']
        if head:
            cmd.append('-I')
        code, out = run(cmd + [url], timeout=timeout + 15)
        try:
            with open(tmp, 'rb') as f:
                body = f.read()
        finally:
            os.remove(tmp)
        first = out.strip().splitlines()[-1] if out.strip() else ''
        parts = first.split(' ', 1)
        status = int(parts[0]) if parts and parts[0].isdigit() else 0
        if code != 0:
            return 0, '', b'', 'no answer (curl %s: %s)' % (code, out.strip()[-120:])
        return status, (parts[1] if len(parts) > 1 else ''), body, ''


# --------------------------------------------------------------------------------------- checks

def check_once(cfg, net, check, entry):
    url = cfg.site + check['path']
    if check.get('entry'):
        url += ('&' if '?' in url else '?') + 'deploy-check=%d' % time.time()
    status, ctype, body, err = net.http(url, head=check.get('head', False))
    if status != check['status']:
        return False, 'answered %s, expected %s' % (status or err, check['status'])
    if check.get('type') == 'json' and 'json' not in ctype:
        return False, 'did not answer JSON (%s)' % (ctype or 'no type')
    if check.get('entry') and entry and entry.encode() not in body:
        return False, 'does not load the new build (%s)' % entry
    return True, ''


def run_checks(cfg, net, entry=None, only=None, tries=2):
    """{path: (ok, why)}; each check gets `tries` chances (the Node apps may be waking up)."""
    results = {}
    for check in cfg.checks:
        if only is not None and check['path'] not in only:
            continue
        ok, why = False, ''
        for n in range(tries):
            ok, why = check_once(cfg, net, check, entry)
            if ok:
                break
            if n + 1 < tries:
                time.sleep(3)
        results[check['path']] = (ok, why)
    return results


def verify_live(cfg, log, net, manifest, baseline):
    """Every check that passed before the update must pass after it (each at least once in 6 rounds
    over about a minute), the pages must load the new build, and its entry files must be served
    exactly as built."""
    entry = manifest['entry'][0]
    required = [p for p, (ok, _) in baseline.items() if ok]
    passed = set()
    bad = []
    for rnd in range(1, 7):
        todo = [p for p in required if p not in passed]
        res = run_checks(cfg, net, entry, only=set(todo), tries=1) if todo else {}
        bad = []
        for p in todo:
            if res[p][0]:
                passed.add(p)
            else:
                bad.append('%s %s' % (p, res[p][1]))
        for asset in manifest['entry']:
            if asset in passed:
                continue
            status, _, body, err = net.http(cfg.site + '/' + asset)
            if status != 200:
                bad.append('/%s answered %s' % (asset, status or err))
            elif hashlib.sha256(body).hexdigest() != manifest['site'][asset][0]:
                bad.append('/%s is not the file that was built' % asset)
            else:
                passed.add(asset)
        if not bad:
            log('live checks passed (%d pages and endpoints, %d build files)'
                % (len(required), len(manifest['entry'])))
            return
        log('live checks, round %d of 6: %s' % (rnd, '; '.join(bad)), 'warn')
        if rnd < 6:
            time.sleep(10)
    raise DeployError('the live site failed its checks after the update: ' + '; '.join(bad), checks=bad)


# --------------------------------------------------------------------------------------- the build

def get_pointer(cfg, log, net, hint):
    path = cfg.path('state', 'pointer.json')
    ptr = None
    for n in range(12 if hint else 1):
        net.download(cfg.release + '/pointer.json', path, max_time=30)
        ptr = read_json(path)
        if not (isinstance(ptr, dict) and HEX40.match(str(ptr.get('sha', '')))
                and BUILD.match(str(ptr.get('build', ''))) and SAFE_NAME.match(str(ptr.get('manifest', '')))
                and HEX64.match(str(ptr.get('manifest_sha256', '')))):
            raise DeployError('the release pointer is not valid', transient=True)
        if not hint or ptr['sha'] == hint:
            return ptr
        log('the release pointer still names %s, waiting for %s (%d of 12)' % (ptr['sha'][:7], hint[:7], n + 1))
        time.sleep(10)
    log('the release pointer never named %s: deploying what it names (%s)' % (hint[:7], ptr['sha'][:7]), 'warn')
    return ptr


def extract(archive, dest, allowed):
    with tarfile.open(archive, 'r:gz') as tar:
        for m in tar:
            parts = [p for p in m.name.split('/') if p not in ('', '.')]
            if m.name.startswith('/') or '..' in parts or not parts or parts[0] not in allowed:
                raise DeployError('unexpected path in %s: %s' % (os.path.basename(archive), m.name))
            out = os.path.join(dest, *parts)
            if m.isdir():
                os.makedirs(out, exist_ok=True)
            elif m.isfile():
                os.makedirs(os.path.dirname(out), exist_ok=True)
                src = tar.extractfile(m)
                with src, open(out, 'wb') as dst:
                    shutil.copyfileobj(src, dst)
            else:
                raise DeployError('unexpected entry type in %s: %s' % (os.path.basename(archive), m.name))


def verify_tree(tree, manifest):
    for section in ('site', 'tools'):
        want = manifest[section]
        root = os.path.join(tree, section)
        got = set()
        for d, _, files in os.walk(root):
            for name in files:
                full = os.path.join(d, name)
                rel = os.path.relpath(full, root).replace(os.sep, '/')
                got.add(rel)
                if rel not in want:
                    raise DeployError('%s/%s is in the archive but not in the manifest' % (section, rel))
                if os.path.getsize(full) != want[rel][1] or sha256_file(full) != want[rel][0]:
                    raise DeployError('%s/%s does not match its checksum' % (section, rel), transient=True)
        missing = sorted(set(want) - got)
        if missing:
            raise DeployError('missing from the archives: %s' % ', '.join(missing[:5]), transient=True)


def preflight(cfg, log, tree, manifest):
    site = os.path.join(tree, 'site')
    index = os.path.join(site, 'index.html')
    if not os.path.isfile(index):
        raise DeployError('the build has no index.html')
    with open(index, encoding='utf-8', errors='replace') as f:
        html = f.read()
    refs = sorted(set(re.findall(r'(?:src|href)="/?(assets/[^"?#]+)"', html)))
    if not manifest['entry'] or not refs:
        raise DeployError('index.html does not load any build files')
    missing = [r for r in refs if r not in manifest['site']]
    if missing:
        raise DeployError('index.html loads files that are not in the build: %s' % ', '.join(missing[:5]))
    php_files = sorted(r for r in manifest['site'] if r.endswith('.php'))
    if cfg.php and os.path.exists(cfg.php):
        for rel in php_files:
            code, out = run([cfg.php, '-l', os.path.join(site, rel)], timeout=60)
            if code != 0:
                raise DeployError('PHP syntax error in %s: %s' % (rel, cfg.short(out.strip())[-300:]))
        log('build checked: %d files, %d PHP files without syntax errors' % (len(manifest['site']), len(php_files)))
    else:
        log('build checked: %d files (no PHP on this machine: PHP syntax not checked)' % len(manifest['site']), 'warn')
    agent = os.path.join(tree, 'tools', 'agent', 'agent.py')
    if os.path.exists(agent):
        try:
            py_compile.compile(agent, cfile=os.path.join(tree, '.agent-check.pyc'), doraise=True)
        except py_compile.PyCompileError as e:
            raise DeployError('the new deploy agent does not compile: %s' % e)


def prepare(cfg, log, net, ptr):
    sdir = cfg.path('stage', '%s-%s' % (ptr['sha'][:12], ptr['build']))
    if os.path.exists(sdir):
        shutil.rmtree(sdir)
    os.makedirs(sdir)
    mpath = os.path.join(sdir, 'manifest.json')
    net.download(cfg.release + '/' + ptr['manifest'], mpath, max_time=60)
    if sha256_file(mpath) != ptr['manifest_sha256']:
        raise DeployError('the manifest does not match its checksum', transient=True)
    m = read_json(mpath)
    if m.get('sha') != ptr['sha'] or m.get('build') != ptr['build']:
        raise DeployError('the manifest is for another build')
    app, pub = m['archives']['app'], m['archives']['public']
    for a in (app, pub):
        if not SAFE_NAME.match(a['name']) or not HEX64.match(a['sha256']):
            raise DeployError('the manifest names an archive that is not valid')
    app_path = os.path.join(sdir, app['name'])
    net.download(cfg.release + '/' + app['name'], app_path)
    if sha256_file(app_path) != app['sha256']:
        raise DeployError('%s does not match its checksum' % app['name'], transient=True)
    pub_path = cfg.path('cache', pub['name'])
    if not (os.path.exists(pub_path) and sha256_file(pub_path) == pub['sha256']):
        log('downloading %s (%.0f MB)' % (pub['name'], pub['size'] / 1e6))
        net.download(cfg.release + '/' + pub['name'], pub_path, max_time=1200)
        if sha256_file(pub_path) != pub['sha256']:
            raise DeployError('%s does not match its checksum' % pub['name'], transient=True)
    else:
        log('using the cached %s' % pub['name'])
    os.utime(pub_path)
    tree = os.path.join(sdir, 'tree')
    extract(app_path, tree, ('site', 'tools'))
    extract(pub_path, tree, ('site',))
    verify_tree(tree, m)
    preflight(cfg, log, tree, m)
    return tree, m, mpath


# --------------------------------------------------------------------------------------- applying

class Journal:
    """Every file the update adds, replaces or moves away, written down *before* it happens, so the
    update can always be undone, even after a crash (backups/<time>-<sha>/)."""

    def __init__(self, path):
        self.dir = path
        self.meta = read_json(os.path.join(path, 'journal.json'), {}) or {}

    @classmethod
    def create(cls, cfg, sha, build, st):
        path = cfg.path('backups', '%s-%s' % (stamp(), sha[:7]))
        os.makedirs(os.path.join(path, 'files'))
        j = cls(path)
        j.meta = {'sha': sha, 'build': build, 'state': 'applying', 'started': now(), 'dirs': [],
                  'prev_sha': st.get('live_sha'), 'prev_build': st.get('live_build'),
                  'prev_seq': st.get('live_seq', 0)}
        if st.get('live_sha') and os.path.exists(cfg.path('state', 'manifest-live.json')):
            shutil.copyfile(cfg.path('state', 'manifest-live.json'), os.path.join(path, 'manifest-prev.json'))
        j.save()
        return j

    def save(self):
        write_json(os.path.join(self.dir, 'journal.json'), self.meta)

    def set_state(self, state):
        self.meta['state'] = state
        self.meta[state + '_at'] = now()
        self.save()

    def add(self, op, rel):
        with open(os.path.join(self.dir, 'entries.jsonl'), 'a') as f:
            f.write(json.dumps({'op': op, 'path': rel}) + '\n')
            f.flush()
            os.fsync(f.fileno())

    def entries(self):
        try:
            with open(os.path.join(self.dir, 'entries.jsonl')) as f:
                return [json.loads(line) for line in f if line.strip()]
        except FileNotFoundError:
            return []

    def backup_path(self, rel):
        return os.path.join(self.dir, 'files', rel)


def place(src, dest, mode):
    tmp = os.path.join(os.path.dirname(dest), '.tg-deploy-%d.tmp' % os.getpid())
    shutil.copyfile(src, tmp)
    os.chmod(tmp, mode)
    os.replace(tmp, dest)


def make_dirs(path, journal):
    missing = []
    d = path
    while not os.path.isdir(d):
        missing.append(d)
        d = os.path.dirname(d)
    for d in reversed(missing):
        os.mkdir(d)
        journal.meta['dirs'].append(d)
    if missing:
        journal.save()


def put_file(cfg, journal, src, rel):
    dest = os.path.join(cfg.target, rel)
    make_dirs(os.path.dirname(dest), journal)
    if os.path.lexists(dest):
        if os.path.islink(dest) or not os.path.isfile(dest):
            raise DeployError('%s is not a plain file on the server: not replacing it' % rel)
        bk = journal.backup_path(rel)
        os.makedirs(os.path.dirname(bk), exist_ok=True)
        try:
            os.link(dest, bk)  # the update writes a new file, so the old one stays intact here
        except OSError:
            shutil.copy2(dest, bk)
        mode = stat.S_IMODE(os.stat(dest).st_mode)
        journal.add('changed', rel)
    else:
        mode = 0o644
        journal.add('new', rel)
    place(src, dest, mode)


def same_file(path, want):
    return (os.path.isfile(path) and not os.path.islink(path) and os.path.getsize(path) == want[1]
            and sha256_file(path) == want[0])


def apply(cfg, log, tree, manifest, prev_files, journal):
    files = manifest['site']
    site = os.path.join(tree, 'site')
    assets = sorted(r for r in files if r.startswith('assets/'))
    rest = sorted(r for r in files if not r.startswith('assets/') and r != 'index.html')
    counts = {'new': 0, 'changed': 0, 'same': 0, 'pruned': 0}
    # 1) new build files first (pages still on the old index.html never miss a file),
    # 2) everything else, 3) index.html last: the moment it is replaced, the new build is live.
    for rel in assets + rest + ['index.html']:
        dest = os.path.join(cfg.target, rel)
        if same_file(dest, files[rel]):
            counts['same'] += 1
            continue
        counts['changed' if os.path.lexists(dest) else 'new'] += 1
        put_file(cfg, journal, os.path.join(site, *rel.split('/')), rel)
    # 4) old build files that neither this release nor the one before it uses are moved into the backup
    #    (pages opened before the update can still load the previous release's files).
    if prev_files is None:
        log('no record of the previous release yet: old build files in assets/ are kept this time')
    else:
        keep = set(files) | set(prev_files)
        root = os.path.join(cfg.target, 'assets')
        for d, _, names in os.walk(root):
            for name in names:
                full = os.path.join(d, name)
                rel = os.path.relpath(full, cfg.target).replace(os.sep, '/')
                if rel in keep or os.path.islink(full) or name.startswith('.'):
                    continue
                bk = journal.backup_path(rel)
                os.makedirs(os.path.dirname(bk), exist_ok=True)
                journal.add('pruned', rel)
                os.rename(full, bk)
                counts['pruned'] += 1
    log('applied: %(new)d new, %(changed)d replaced, %(same)d unchanged, %(pruned)d old build files moved to the backup'
        % counts)
    return counts


def verify_disk(cfg, manifest):
    bad = [rel for rel, want in manifest['site'].items() if not same_file(os.path.join(cfg.target, rel), want)]
    if bad:
        raise DeployError('%d files on the server differ from the build after the update: %s'
                          % (len(bad), ', '.join(sorted(bad)[:5])), checks=['files on disk'])


def rollback(cfg, log, journal):
    """Undo one update. Returns a list of problems (empty: everything was put back)."""
    problems = []
    entries = journal.entries()
    for e in reversed(entries):
        rel = e['path']
        dest = os.path.join(cfg.target, rel)
        try:
            if e['op'] == 'new':
                if os.path.lexists(dest) and not os.path.isdir(dest):
                    os.remove(dest)
            else:
                bk = journal.backup_path(rel)
                if os.path.exists(bk):
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    place(bk, dest, stat.S_IMODE(os.stat(bk).st_mode))
                elif e['op'] == 'changed' or not os.path.exists(dest):
                    problems.append('no backup of %s' % rel)
        except OSError as x:
            problems.append('%s: %s' % (rel, x))
    for d in reversed(journal.meta.get('dirs', [])):
        try:
            os.rmdir(d)
        except OSError:
            pass
    journal.set_state('rollback_failed' if problems else 'rolled_back')
    log('rollback: %d changes undone%s' % (len(entries), (', problems: ' + '; '.join(problems[:5])) if problems else ''),
        'error' if problems else 'info')
    return problems


def recover(cfg, log, st):
    """An update that was cut off half-way (server restart, killed process) is undone first."""
    root = cfg.path('backups')
    for name in sorted(os.listdir(root)):
        j = Journal(os.path.join(root, name))
        if j.meta.get('state') in ('applying', 'applied') and j.meta.get('sha') != st.get('live_sha'):
            log('an update of %s was interrupted: undoing it' % str(j.meta.get('sha'))[:7], 'warn')
            rollback(cfg, log, j)


# --------------------------------------------------------------------------------------- CRM

def crm_phase(cfg, log, net, tree, manifest, st):
    """The CRM additions the old SSH deploy installed (scripts/crm), from crm-steps.json. They never fail
    the website deploy; if the CRM looks broken afterwards, every CRM file is put back as it was."""
    steps_path = cfg.crm_steps or os.path.join(tree, 'tools', 'agent', 'crm-steps.json')
    doc = read_json(steps_path)
    if not doc:
        return [], 'no CRM steps'
    h = hashlib.sha256()
    for rel in sorted(r for r in manifest['tools'] if r.startswith('crm/')):
        h.update(('%s %s\n' % (rel, manifest['tools'][rel][0])).encode())
    h.update(sha256_file(steps_path).encode())
    digest = h.hexdigest()
    if st.get('crm_hash') == digest:
        return [], 'CRM additions unchanged'

    def resolve(ref):
        kind, _, rel = ref.partition(':')
        root = {'site': cfg.target, 'deploy': cfg.base}.get(kind)
        if root is None or '..' in rel.split('/'):
            raise DeployError('bad CRM path: %s' % ref)
        return os.path.join(root, rel)

    req = doc.get('requires')
    if req and not os.path.exists(resolve(req)):
        return ['%s not found: the CRM additions were not installed' % req.split(':', 1)[1]], 'CRM not found'

    crm = os.path.join(cfg.target, 'crm')
    snap = cfg.path('backups', '%s-crm' % stamp())
    before = {}
    for d, dirs, names in os.walk(crm):
        if d == crm:
            dirs[:] = [x for x in dirs if x not in ('uploads', 'storage')]
        for name in names:
            full = os.path.join(d, name)
            if name.endswith(CODE_EXT) and os.path.isfile(full) and not os.path.islink(full):
                rel = os.path.relpath(full, crm)
                before[rel] = sha256_file(full)
                bk = os.path.join(snap, rel)
                os.makedirs(os.path.dirname(bk), exist_ok=True)
                shutil.copy2(full, bk)
    crm_checks = [c['path'] for c in cfg.checks if c['path'].startswith('/crm')]
    baseline = run_checks(cfg, net, only=set(crm_checks))
    warnings, src = [], os.path.join(tree, 'tools', 'crm')
    try:
        for step in doc['steps']:
            if 'copy' in step:
                dest = resolve(step['to'])
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                place(os.path.join(src, step['copy']), dest, 0o644)
            elif 'run' in step:
                script = os.path.relpath(os.path.join(cfg.base, step['run'][0]), cfg.home)
                args = [a.replace('{target}', cfg.target_rel) for a in step['run'][1:]]
                code, out = run([cfg.php, script] + args, timeout=180, cwd=cfg.home)
                for line in out.splitlines():
                    line = line.strip()
                    if not line:
                        continue
                    if any(w in line.lower() for w in step.get('warn', [])):
                        warnings.append('%s: %s' % (step['run'][0], line))
                        log('CRM %s: %s' % (step['run'][0], line), 'warn')
                    else:
                        log('CRM %s: %s' % (step['run'][0], line))
                if code != 0:
                    warnings.append('%s ended with code %s' % (step['run'][0], code))
        after = {}
        for d, dirs, names in os.walk(crm):
            if d == crm:
                dirs[:] = [x for x in dirs if x not in ('uploads', 'storage')]
            for name in names:
                full = os.path.join(d, name)
                if name.endswith(CODE_EXT) and os.path.isfile(full) and not os.path.islink(full):
                    after[os.path.relpath(full, crm)] = sha256_file(full)
        changed = sorted(r for r in after if before.get(r) != after[r])
        for rel in changed:
            if rel.endswith('.php') and cfg.php:
                code, out = run([cfg.php, '-l', os.path.join(crm, rel)], timeout=60)
                if code != 0:
                    raise DeployError('PHP syntax error in crm/%s after the CRM update' % rel)
        now_checks = run_checks(cfg, net, only=set(crm_checks))
        broken = [p for p in crm_checks if baseline[p][0] and not now_checks[p][0]]
        if broken:
            raise DeployError('the CRM stopped answering as before: %s'
                              % '; '.join('%s %s' % (p, now_checks[p][1]) for p in broken))
    except Exception as e:
        log('CRM update failed, putting every CRM file back: %s' % e, 'error')
        for d, dirs, names in os.walk(crm):
            if d == crm:
                dirs[:] = [x for x in dirs if x not in ('uploads', 'storage')]
            for name in names:
                full = os.path.join(d, name)
                rel = os.path.relpath(full, crm)
                if name.endswith(CODE_EXT) and rel not in before and os.path.isfile(full):
                    os.remove(full)
        for rel, digest_before in before.items():
            full = os.path.join(crm, rel)
            if not (os.path.isfile(full) and sha256_file(full) == digest_before):
                place(os.path.join(snap, rel), full, stat.S_IMODE(os.stat(os.path.join(snap, rel)).st_mode))
        return warnings + ['CRM update undone: %s' % e], 'CRM update undone'
    st.data['crm_hash'] = digest
    st.save()
    log('CRM additions installed (%d CRM files changed)' % len(changed))
    return warnings, 'CRM additions installed (%d files changed)' % len(changed)


# --------------------------------------------------------------------------------------- upkeep

def self_update(cfg, log, tree):
    if os.environ.get('TG_DEPLOY_NO_SELF_UPDATE'):
        return
    src = os.path.join(tree, 'tools', 'agent')
    names = sorted(n for n in os.listdir(src) if os.path.isfile(os.path.join(src, n)))
    diff = [n for n in names if not (os.path.exists(os.path.join(HERE, n))
                                     and sha256_file(os.path.join(HERE, n)) == sha256_file(os.path.join(src, n)))]
    if not diff:
        return
    code, out = run(['bash', '-n', os.path.join(src, 'deploy.sh')])
    if code != 0:
        raise DeployError('the new deploy.sh has a syntax error: %s' % out.strip()[-200:])
    for n in names:
        if n.endswith('.json'):
            read_json(os.path.join(src, n))
    for n in diff:
        tmp = os.path.join(HERE, '.%s.new' % n)
        shutil.copyfile(os.path.join(src, n), tmp)
        os.chmod(tmp, 0o755 if n.endswith('.sh') else 0o644)
        os.replace(tmp, os.path.join(HERE, n))
    log('deploy agent updated: %s' % ', '.join(diff))


def cleanup(cfg, st):
    def newest_first(paths):
        return sorted(paths, key=lambda p: os.path.basename(p), reverse=True)

    backups = [cfg.path('backups', n) for n in os.listdir(cfg.path('backups'))]
    crm_snaps = newest_first([p for p in backups if p.endswith('-crm')])
    deploys = newest_first([p for p in backups if not p.endswith('-crm')])
    for p in deploys[cfg.keep:] + crm_snaps[cfg.keep:]:
        if p != st.get('live_backup'):  # the backup that "deploy.sh rollback" needs is always kept
            shutil.rmtree(p, ignore_errors=True)
    stages = sorted((cfg.path('stage', n) for n in os.listdir(cfg.path('stage'))), key=os.path.getmtime, reverse=True)
    for p in stages[2:]:
        shutil.rmtree(p, ignore_errors=True)
    cached = sorted((cfg.path('cache', n) for n in os.listdir(cfg.path('cache'))), key=os.path.getmtime, reverse=True)
    for p in cached[2:]:
        os.remove(p)
    limit = time.time() - 30 * 86400
    for n in os.listdir(cfg.path('logs')):
        p = cfg.path('logs', n)
        if os.path.getmtime(p) < limit:
            os.remove(p)
        elif n == 'hook-output.log' and os.path.getsize(p) > 1 << 20:
            open(p, 'w').close()


# --------------------------------------------------------------------------------------- main flow

def deploy_once(cfg, log, net, trigger, hint, force):
    st = State(cfg)
    recover(cfg, log, st)
    try:
        ptr = get_pointer(cfg, log, net, hint)
    except DeployError as e:
        log('could not read the release pointer: %s' % e, 'error')
        st.set_status(last_error='could not read the release pointer: %s' % e, last_error_at=now())
        return 1
    sha, build, seq = ptr['sha'], ptr['build'], int(ptr.get('seq', 0))
    if not force:
        if sha == st.get('live_sha'):
            if build != st.get('live_build'):
                st.data['live_build'] = build
                st.save()
                st.set_status(sha=sha, short=sha[:7], build=build, seq=seq, trigger=trigger, state='live',
                              started=now(), finished=now(), problems=[], warnings=[],
                              message='%s was already live (same commit)' % sha[:7])
                log('%s is already live: build %s recorded' % (sha[:7], build))
            elif trigger != 'cron':
                log('%s is already live: nothing to do' % sha[:7])
            return 0
        if seq < st.get('live_seq', 0):
            if st.get('older_warned') != build:
                log('the release pointer (%s, run %s) is older than the live release (run %s): not going back '
                    '(use "deploy.sh manual force" to do that on purpose)' % (sha[:7], seq, st.get('live_seq')), 'warn')
                st.data['older_warned'] = build
                st.save()
            return 0
        f = st.data['failures'].get(build)
        if f and (f['kind'] != 'transient' or f['count'] >= 5):
            if trigger != 'cron':
                log('build %s of %s already failed (%s), not trying it again: re-run the GitHub workflow or use '
                    '"deploy.sh manual force"' % (build, sha[:7], f['message']), 'warn')
            return 1

    log('deploying %s (build %s, run %s, started by %s, agent %s)' % (sha[:7], build, seq, trigger, VERSION))
    st.set_status(sha=sha, short=sha[:7], build=build, seq=seq, trigger=trigger, started=now(), finished=None,
                  state='preparing', message='downloading and checking the new build', problems=[], warnings=[],
                  retry=False)
    try:
        tree, manifest, mpath = prepare(cfg, log, net, ptr)
    except DeployError as e:
        kind = 'transient' if e.transient else 'failed'
        st.fail(build, kind, e)
        log('not deployed, the live site was not touched: %s' % e, 'error')
        st.set_status(state='failed', finished=now(), problems=[str(e)], retry=kind == 'transient',
                      message='nothing was changed on the live site: %s%s'
                      % (e, ' (will try again)' if kind == 'transient' else ''))
        return 1

    st.set_status(state='checking', message='checking the live site before the update')
    baseline = run_checks(cfg, net)
    already = ['%s %s' % (p, why) for p, (ok, why) in baseline.items() if not ok]
    for line in already:
        log('before the update: %s (not caused by this deploy; not required afterwards)' % line, 'warn')
    prev_files = None
    if st.get('live_sha') and os.path.exists(cfg.path('state', 'manifest-live.json')):
        prev_files = read_json(cfg.path('state', 'manifest-live.json'))['site']

    journal = Journal.create(cfg, sha, build, st)
    st.set_status(state='applying', message='putting the new build live')
    try:
        apply(cfg, log, tree, manifest, prev_files, journal)
        journal.set_state('applied')
        st.set_status(state='verifying', message='checking the live site after the update')
        verify_disk(cfg, manifest)
        verify_live(cfg, log, net, manifest, baseline)
        if os.environ.get('TG_DEPLOY_DRILL') == 'rollback':
            raise DeployError('rollback drill (asked for by hand): the update passed every check and is undone on purpose',
                              checks=['rollback drill'])
    except BaseException as e:
        signal.alarm(0)
        msg = str(e) if isinstance(e, DeployError) else 'unexpected error: %r' % e
        if not isinstance(e, DeployError):
            log(traceback.format_exc(), 'error')
        log('the update failed, undoing it: %s' % msg, 'error')
        st.set_status(state='rolling_back', message='the update failed, undoing it: %s' % msg)
        problems = rollback(cfg, log, journal)
        after = run_checks(cfg, net)
        still = ['%s %s' % (p, after[p][1]) for p, (ok, _) in baseline.items() if ok and not after[p][0]]
        st.fail(build, 'rolled_back', msg)
        prev = (st.get('live_sha') or '')[:7] or 'the previous release'
        if problems or still:
            log('ROLLBACK INCOMPLETE: %s' % '; '.join(problems + still), 'error')
            st.set_status(state='rollback_failed', finished=now(),
                          problems=[msg] + problems + still,
                          message='the update failed and could not be fully undone: look at it now '
                                  '(~/tg-deploy/logs): %s' % msg)
        else:
            log('rolled back: %s is live again and passes its checks' % prev)
            st.set_status(state='rolled_back', finished=now(), problems=getattr(e, 'checks', None) or [msg],
                          message='the update failed and was undone; %s is live again. Reason: %s' % (prev, msg))
        if not isinstance(e, Exception):
            raise
        return 1

    # live: remember it
    if os.path.exists(cfg.path('state', 'manifest-live.json')):
        shutil.copyfile(cfg.path('state', 'manifest-live.json'), cfg.path('state', 'manifest-prev.json'))
    shutil.copyfile(mpath, cfg.path('state', 'manifest-live.json'))
    st.data.update(live_sha=sha, live_build=build, live_seq=seq, live_at=now(), live_backup=journal.dir)
    st.data['failures'].pop(build, None)
    st.save()
    journal.set_state('live')
    log('LIVE: %s (build %s)' % (sha[:7], build))

    warnings = []
    try:
        w, note = crm_phase(cfg, log, net, tree, manifest, st)
        warnings += w
    except Exception as e:
        log(traceback.format_exc(), 'error')
        warnings.append('CRM additions not installed: %s' % e)
        note = 'CRM additions not installed'
    try:
        self_update(cfg, log, tree)
    except Exception as e:
        warnings.append('deploy agent not updated: %s' % e)
        log('deploy agent not updated: %s' % e, 'warn')
    st.set_status(state='live', finished=now(), problems=[], warnings=warnings, last_error=None, last_error_at=None,
                  message='%s is live and passed every check; %s' % (sha[:7], note))
    try:
        cleanup(cfg, st)
    except OSError as e:
        log('cleanup: %s' % e, 'warn')
    return 0


def manual_rollback(cfg, log, net):
    st = State(cfg)
    live = st.get('live_backup')
    j = Journal(live) if live and os.path.isdir(live) else None
    if not j or j.meta.get('state') != 'live' or not j.meta.get('prev_sha'):
        log('nothing to roll back to: no backup of the release before %s' % str(st.get('live_sha'))[:7], 'error')
        return 1
    log('rolling back %s by hand, back to %s' % (j.meta['sha'][:7], j.meta['prev_sha'][:7]))
    problems = rollback(cfg, log, j)
    st.fail(j.meta['build'], 'rolled_back', 'rolled back by hand')
    prev_manifest = os.path.join(j.dir, 'manifest-prev.json')
    if os.path.exists(prev_manifest):
        shutil.copyfile(prev_manifest, cfg.path('state', 'manifest-live.json'))
    st.data.update(live_sha=j.meta['prev_sha'], live_build=j.meta['prev_build'], live_seq=j.meta['prev_seq'],
                   live_backup=None, live_at=now())
    st.save()
    after = run_checks(cfg, net)
    bad = ['%s %s' % (p, why) for p, (ok, why) in after.items() if not ok]
    st.set_status(state='rolled_back' if not problems else 'rollback_failed', trigger='manual', finished=now(),
                  problems=problems + bad,
                  message='rolled back by hand to %s%s' % (j.meta['prev_sha'][:7],
                                                           ('; checks now failing: ' + '; '.join(bad)) if bad else ''))
    for line in bad:
        log('after the rollback: %s' % line, 'warn')
    return 1 if problems else 0


def main(argv):
    cmd = argv[0] if argv else 'manual'
    if cmd not in ('cron', 'hook', 'manual', 'rollback', 'status'):
        print(__doc__)
        return 2
    cfg = Cfg()
    if cmd == 'status':
        print(json.dumps(read_json(cfg.path('state', 'status.json'), {}), indent=1, sort_keys=True))
        return 0
    hint = next((a for a in argv[1:] if HEX40.match(a)), None)
    force = cmd == 'manual' and 'force' in argv[1:]
    log = Log(cfg, echo=cmd in ('manual', 'rollback') or sys.stdout.isatty() or bool(os.environ.get('TG_DEPLOY_ECHO')))
    net = Net(cfg)
    lock = open(cfg.path('state', 'lock'), 'w')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except (BlockingIOError, PermissionError):
        with open(cfg.path('state', 'pending'), 'w') as f:
            f.write(now())
        log('another deploy is running: it will look for a newer build when it finishes (%s)' % cmd)
        return 0

    def on_alarm(signum, frame):
        raise DeployTimeout('the deploy took longer than %d s' % cfg.max_seconds, transient=True)

    signal.signal(signal.SIGALRM, on_alarm)
    if cmd == 'rollback':
        return manual_rollback(cfg, log, net)
    rc = 0
    for _ in range(3):
        try:
            os.remove(cfg.path('state', 'pending'))
        except FileNotFoundError:
            pass
        signal.alarm(cfg.max_seconds)
        try:
            rc = deploy_once(cfg, log, net, cmd, hint, force)
        except Exception as e:
            # a time-out or an error before anything was changed (after the change, deploy_once undoes it)
            msg = str(e) if isinstance(e, DeployError) else 'deploy agent error: %r' % e
            log(msg if isinstance(e, DeployError) else traceback.format_exc(), 'error')
            st = State(cfg)
            extra = {}
            if st.status.get('state') in ('preparing', 'checking'):
                extra = dict(state='failed', finished=now(), problems=[msg], retry=True,
                             message='nothing was changed on the live site: %s' % msg)
                if st.status.get('build'):
                    st.fail(st.status['build'], 'transient', msg)
            st.set_status(last_error=msg, last_error_at=now(), **extra)
            rc = 1
        finally:
            signal.alarm(0)
        if not os.path.exists(cfg.path('state', 'pending')):
            break
        log('another deploy request came in meanwhile: looking again')
        hint, force = None, False
    return rc


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
