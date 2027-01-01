"""
Puts the recorded answers in other languages on the website's server.

  python3 -I scripts/hannah/languages/install_all.py ~/Downloads/hannah_all_languages.zip [--go]

Reads the notebook's zip (<lang>/<id>.mp3 + report.json {lang: {id: {say, match, hz, file}}}), keeps the clear ones and
names each after its English line: <lang>/<sha1 of the line>.mp3. A line that is reworded later simply has no recording,
and never the wrong one. Without --go it only shows what it would do. The files go to a folder next to the website
(.tripgalileo-hannah-voices), so publishing the site does not touch them. The zip is only ever read as data.
"""
import collections, hashlib, json, os, re, subprocess, sys, tempfile, zipfile
HERE = os.path.dirname(os.path.abspath(__file__))
SERVER, PORT, KEY = 'u605028047@82.29.163.148', '65002', os.path.expanduser('~/.ssh/tripgalileo_deploy')
FOLDER = 'domains/tripgalileo.com/.tripgalileo-hannah-voices'
HELLO = 'Hello! This is TripGalileo audio support. How can I help you?'      # AUDIO_HELLO in SupportCall.tsx
LINES = {c['id']: c['key'] for c in json.load(open(os.path.join(HERE, '..', 'support', 'clips.json'), encoding='utf8'))}
LINES['hello'] = HELLO
assert "'" + HELLO + "'" in open(os.path.join(HERE, '..', '..', '..', 'src/components/support/SupportCall.tsx'), encoding='utf8').read()

args = [a for a in sys.argv[1:] if a != '--go']
z = zipfile.ZipFile(args[0]); names = set(z.namelist())
report = json.loads(z.read('report.json')); kept = collections.Counter()
with tempfile.TemporaryDirectory() as tmp:
    for lang, rows in report.items():
        assert re.fullmatch(r'[a-z]{2,3}', lang), lang
        for i, r in rows.items():
            f = '%s/%s.mp3' % (lang, i)
            if i not in LINES or r.get('file') != f or f not in names or r.get('ok') is False: continue
            if z.getinfo(f).file_size > 3_000_000: continue
            b = z.read(f)
            if len(b) < 3000 or not (b[:3] == b'ID3' or b[0] == 0xFF): continue
            os.makedirs(os.path.join(tmp, lang), exist_ok=True)
            open(os.path.join(tmp, lang, hashlib.sha1(LINES[i].encode()).hexdigest() + '.mp3'), 'wb').write(b); kept[lang] += 1
        print(lang, kept[lang], 'of', len(LINES))
    print(sum(kept.values()), 'recordings')
    if '--go' in sys.argv and kept:
        for d, _, files in os.walk(tmp):
            os.chmod(d, 0o750)
            for f in files: os.chmod(os.path.join(d, f), 0o640)
        subprocess.run(['rsync', '-rtpz', '-e', 'ssh -p %s -i %s -o BatchMode=yes' % (PORT, KEY), tmp + '/', SERVER + ':' + FOLDER + '/'], check=True)
        print('installed on the server')
