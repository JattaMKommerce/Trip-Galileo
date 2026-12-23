#!/usr/bin/env python3
"""Publish a packed build (scripts/deploy/package.py) as files on the "deploy-store" GitHub release.

Runs in GitHub Actions with GH_TOKEN (the workflow's own GITHUB_TOKEN, contents: write).
    python3 scripts/deploy/publish.py --out deploy-out
Prints "skip=true" to $GITHUB_OUTPUT when a newer commit is already published (never goes back).

Release files: pointer.json (the build the server must run), manifest-<sha>-<build>.json and
app-<sha>-<build>.tar.gz for the newest 15 builds, public-<hash>.tar.gz (+ .sha256) for the newest 3.
"""

import argparse
import glob
import json
import os
import subprocess
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from package import sha256_file, write_manifest  # noqa: E402

TAG = 'deploy-store'
KEEP_BUILDS = 15
KEEP_PUBLIC = 3


def gh(*args, check=True, tries=4):
    for n in range(1, tries + 1):
        p = subprocess.run(['gh'] + list(args), stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                           universal_newlines=True)
        if p.returncode == 0 or not check:
            return p
        print('gh %s failed (try %d of %d): %s' % (args[0] if args else '', n, tries, p.stderr.strip()[-300:]))
        if n < tries:
            time.sleep(10 * n)
    sys.exit('::error::GitHub release step failed: gh %s' % ' '.join(args[:2]))


def output(key, value):
    path = os.environ.get('GITHUB_OUTPUT')
    if path:
        with open(path, 'a') as f:
            f.write('%s=%s\n' % (key, value))


def git_is_ancestor(a, b):
    return subprocess.run(['git', 'merge-base', '--is-ancestor', a, b], stdout=subprocess.DEVNULL,
                          stderr=subprocess.DEVNULL).returncode == 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    repo = os.environ['GITHUB_REPOSITORY']
    manifest_path = glob.glob(os.path.join(a.out, 'manifest-*.json'))[0]
    with open(manifest_path) as f:
        manifest = json.load(f)
    sha = manifest['sha']

    if gh('release', 'view', TAG, '--repo', repo, check=False).returncode != 0:
        print('creating the %s release (files for the server; not a product release)' % TAG)
        gh('release', 'create', TAG, '--repo', repo, '--prerelease', '--latest=false', '--target', sha,
           '--title', 'Website deploy files (used by the server, do not edit)',
           '--notes', 'Built by the "Deploy to Hostinger" workflow. tripgalileo.com reads pointer.json and '
                      'installs the build it names (see deploy/README.md). Old builds are removed automatically.')

    rel = json.loads(gh('api', 'repos/%s/releases/tags/%s' % (repo, TAG)).stdout)
    listing = gh('api', '--paginate', '--jq', '.[]', 'repos/%s/releases/%d/assets?per_page=100' % (repo, rel['id']))
    assets = [json.loads(line) for line in listing.stdout.splitlines() if line.strip()]
    names = {x['name']: x for x in assets}

    # never go back: if the published build is a newer commit on main, this run has nothing to do
    if 'pointer.json' in names:
        url = 'https://github.com/%s/releases/download/%s/pointer.json' % (repo, TAG)
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                current = json.load(r)
            if current.get('sha') != sha and git_is_ancestor(sha, current.get('sha', '')):
                print('::notice::A newer commit (%s) is already published; this older run does not deploy.'
                      % current['sha'][:7])
                output('skip', 'true')
                return
        except Exception as e:  # unreadable pointer: publish ours
            print('could not read the current pointer (%s); publishing this build' % e)

    pub = manifest['archives']['public']
    side = pub['name'] + '.sha256'
    if pub['name'] in names and side in names:
        p = gh('release', 'download', TAG, '--repo', repo, '--pattern', side, '--output', '-')
        stored = p.stdout.strip()
        print('%s is already on the release (stored sha256 %s...)' % (pub['name'], stored[:12]))
        if stored != pub['sha256']:
            pub['sha256'] = stored
            write_manifest(a.out, manifest)
    else:
        with open(os.path.join(a.out, side), 'w') as f:
            f.write(pub['sha256'] + '\n')
        print('uploading %s (%.0f MB)' % (pub['name'], pub['size'] / 1e6))
        gh('release', 'upload', TAG, '--repo', repo, '--clobber',
           os.path.join(a.out, pub['name']), os.path.join(a.out, side))

    app = manifest['archives']['app']
    mname = os.path.basename(manifest_path)
    gh('release', 'upload', TAG, '--repo', repo, '--clobber', os.path.join(a.out, app['name']), manifest_path)
    # last: the pointer. From this moment the server deploys this build.
    gh('release', 'upload', TAG, '--repo', repo, '--clobber', os.path.join(a.out, 'pointer.json'))
    print('published %s as build %s (%s, %s)' % (sha[:7], manifest['build'], app['name'], mname))
    output('skip', 'false')

    # tidy up: keep the newest builds and public archives (by upload time), never the ones in use
    in_use = {app['name'], mname, pub['name'], side, 'pointer.json'}
    builds = sorted((x for x in assets if x['name'].startswith(('app-', 'manifest-'))),
                    key=lambda x: x['created_at'], reverse=True)
    pubs = sorted((x for x in assets if x['name'].startswith('public-') and x['name'].endswith('.tar.gz')),
                  key=lambda x: x['created_at'], reverse=True)
    old = builds[2 * (KEEP_BUILDS - 1):] + pubs[KEEP_PUBLIC - 1:]
    old_pub = {x['name'] for x in pubs[KEEP_PUBLIC - 1:]}
    old += [x for x in assets if x['name'].endswith('.tar.gz.sha256') and x['name'][:-7] in old_pub]
    for x in old:
        if x['name'] in in_use:
            continue
        gh('api', '-X', 'DELETE', 'repos/%s/releases/assets/%d' % (repo, x['id']), check=False)
        print('removed old release file %s' % x['name'])


if __name__ == '__main__':
    main()
