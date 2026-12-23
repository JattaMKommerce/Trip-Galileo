#!/usr/bin/env python3
"""Pack the built website for the server's deploy agent (deploy/agent/agent.py).

    python3 scripts/deploy/package.py --dist dist --public public --out deploy-out \
        --sha <commit> --build <run_id>.<attempt> --seq <run_number>

Writes to --out:
  app-<sha>-<build>.tar.gz   index.html, assets/ and anything else the build made (site/...), plus the
                             CRM scripts (tools/crm/...) and the deploy agent itself (tools/agent/...)
  public-<hash>.tar.gz       the files copied unchanged from public/ (site/...): about 190 MB that
                             rarely changes, so it is named by its content and uploaded only when new
  manifest-<sha>-<build>.json  every file's sha256 and size, the archives' sha256, the build's entry files
  pointer.json               names the manifest; publishing it is what makes the server deploy this build
"""

import argparse
import datetime
import gzip
import hashlib
import json
import os
import re
import sys
import tarfile


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def walk(root):
    out = []
    for d, dirs, files in os.walk(root):
        dirs.sort()
        for name in sorted(files):
            full = os.path.join(d, name)
            if os.path.islink(full):
                sys.exit('package: %s is a symbolic link; links are not deployed' % full)
            out.append((os.path.relpath(full, root).replace(os.sep, '/'), full))
    return out


def pack(path, entries):
    """Same files in, same bytes out (fixed order, times, owners and gzip header)."""
    with open(path, 'wb') as raw:
        with gzip.GzipFile(filename='', mode='wb', fileobj=raw, mtime=0, compresslevel=6) as gz:
            with tarfile.open(fileobj=gz, mode='w', format=tarfile.PAX_FORMAT) as tar:
                for arcname, full in entries:
                    info = tarfile.TarInfo(arcname)
                    info.size = os.path.getsize(full)
                    info.mode = 0o644
                    info.mtime = 0
                    with open(full, 'rb') as f:
                        tar.addfile(info, f)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dist', required=True)
    ap.add_argument('--public', required=True)
    ap.add_argument('--crm', default='scripts/crm')
    ap.add_argument('--agent', default='deploy/agent')
    ap.add_argument('--out', required=True)
    ap.add_argument('--sha', required=True)
    ap.add_argument('--build', required=True)
    ap.add_argument('--seq', type=int, required=True)
    a = ap.parse_args()
    if not re.match(r'^[0-9a-f]{40}$', a.sha) or not re.match(r'^[0-9]+\.[0-9]+$', a.build):
        sys.exit('package: --sha must be a full commit id and --build <run_id>.<attempt>')
    os.makedirs(a.out, exist_ok=True)

    site, app_entries, pub_entries = {}, [], []
    for rel, full in walk(a.dist):
        digest = sha256_file(full)
        site[rel] = [digest, os.path.getsize(full)]
        pub = os.path.join(a.public, *rel.split('/'))
        from_public = (rel != 'index.html' and not rel.startswith('assets/') and os.path.isfile(pub)
                       and not os.path.islink(pub) and sha256_file(pub) == digest)
        (pub_entries if from_public else app_entries).append(('site/' + rel, full))
    if 'index.html' not in site:
        sys.exit('package: %s/index.html is missing' % a.dist)

    with open(os.path.join(a.dist, 'index.html'), encoding='utf-8') as f:
        html = f.read()
    js = re.findall(r'<script[^>]+src="/?(assets/[^"]+\.js)"', html)
    css = re.findall(r'<link[^>]+href="/?(assets/[^"]+\.css)"', html)
    entry = list(dict.fromkeys(js + css))
    if not js:
        sys.exit('package: index.html loads no assets/*.js')

    tools = {}
    for prefix, root in (('crm', a.crm), ('agent', a.agent)):
        for rel, full in walk(root):
            if '__pycache__' in rel.split('/') or rel.endswith('.pyc'):
                continue
            tools['%s/%s' % (prefix, rel)] = [sha256_file(full), os.path.getsize(full)]
            app_entries.append(('tools/%s/%s' % (prefix, rel), full))

    h = hashlib.sha256()
    for arc, full in pub_entries:
        h.update(('%s %s\n' % (arc, site[arc[5:]][0])).encode())
    pub_name = 'public-%s.tar.gz' % h.hexdigest()[:24]
    app_name = 'app-%s-%s.tar.gz' % (a.sha, a.build)
    pack(os.path.join(a.out, pub_name), pub_entries)
    pack(os.path.join(a.out, app_name), app_entries)

    def archive(name, count):
        p = os.path.join(a.out, name)
        return {'name': name, 'sha256': sha256_file(p), 'size': os.path.getsize(p), 'files': count}

    created = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    manifest = {
        'sha': a.sha, 'build': a.build, 'seq': a.seq, 'created': created, 'entry': entry,
        'archives': {'app': archive(app_name, len(app_entries)), 'public': archive(pub_name, len(pub_entries))},
        'site': site, 'tools': tools,
    }
    write_manifest(a.out, manifest)
    print('package: %d site files (%d in %s, %d in %s), %d tool files; entry %s'
          % (len(site), len(app_entries) - len(tools), app_name, len(pub_entries), pub_name, len(tools), entry[0]))


def write_manifest(out, manifest):
    """(Re)writes the manifest and pointer.json; publish.py calls it again when the public archive is
    already on the release (its stored sha256 is then the one that counts)."""
    name = 'manifest-%s-%s.json' % (manifest['sha'], manifest['build'])
    path = os.path.join(out, name)
    with open(path, 'w') as f:
        json.dump(manifest, f, indent=1, sort_keys=True)
        f.write('\n')
    pointer = {'sha': manifest['sha'], 'build': manifest['build'], 'seq': manifest['seq'],
               'created': manifest['created'], 'manifest': name, 'manifest_sha256': sha256_file(path)}
    with open(os.path.join(out, 'pointer.json'), 'w') as f:
        json.dump(pointer, f, indent=1, sort_keys=True)
        f.write('\n')
    return name


if __name__ == '__main__':
    main()
