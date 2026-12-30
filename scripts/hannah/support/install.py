"""
Installs support Hannah's clips from the Kaggle notebook into the website.

  python3 -I scripts/hannah/support/install.py [~/Downloads/hannah_support_clips.zip]

Unzips support/c###.mp4 into public/hannah-ai/video/support/, adds each sentence to the video manifest,
and raises the version in SupportCall.tsx so browsers fetch the new files.
"""
import json, os, re, sys, zipfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
VIDEO = os.path.join(ROOT, 'public', 'hannah-ai', 'video')
ZIP = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Downloads/hannah_support_clips.zip')

clips = {c['id']: c for c in json.load(open(os.path.join(HERE, 'clips.json')))}
path = os.path.join(VIDEO, 'manifest.json')
man = json.load(open(path))
os.makedirs(os.path.join(VIDEO, 'support'), exist_ok=True)
added = 0
with zipfile.ZipFile(ZIP) as z:
    for name in z.namelist():
        m = re.match(r'^(?:support/)?(c\d+)\.mp4$', name)
        if not m or m.group(1) not in clips: continue
        data = z.read(name)
        if len(data) < 10000 or data[4:8] != b'ftyp':
            print('  not a good video, skipped:', name); continue
        open(os.path.join(VIDEO, 'support', m.group(1) + '.mp4'), 'wb').write(data)
        man['clips'][clips[m.group(1)]['key']] = 'support/' + m.group(1) + '.mp4'
        added += 1
json.dump(man, open(path, 'w'), ensure_ascii=False, indent=1)
if added:
    tsx = os.path.join(ROOT, 'src', 'components', 'support', 'SupportCall.tsx')
    s = open(tsx).read()
    s = re.sub(r"const CLIPS = '(\d+)'", lambda m: "const CLIPS = '%d'" % (int(m.group(1)) + 1), s, count=1)
    open(tsx, 'w').write(s)
missing = [c['key'] for c in clips.values() if c['key'] not in man['clips']]
print(added, 'clips installed;', len(missing), 'support sentences still without one')
for k in missing[:10]: print('  missing:', k[:90])
