"""
Installs Hannah's new TripGalileo talking clips from the Kaggle notebook into the website.

  python3 scripts/hannah/install_clips.py [~/Downloads/tripgalileo_hannah_clips.zip]

Unzips tg/c###.mp4 into public/hannah-ai/video/tg/, adds each sentence to public/hannah-ai/video/manifest.json
(matched through scripts/hannah/clips.json), and bumps the video version so browsers fetch the new files.
"""
import json, os, re, sys, zipfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
VIDEO = os.path.join(ROOT, 'public', 'hannah-ai', 'video')
ZIP = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else '~/Downloads/tripgalileo_hannah_clips.zip')

clips = {c['id']: c for c in json.load(open(os.path.join(HERE, 'clips.json')))}
man = json.load(open(os.path.join(VIDEO, 'manifest.json')))
added = 0
with zipfile.ZipFile(ZIP) as z:
    for name in z.namelist():
        m = re.match(r'^(?:tg/)?(c\d+)\.mp4$', name)
        if not m or m.group(1) not in clips: continue
        target = os.path.join(VIDEO, 'tg', m.group(1) + '.mp4')
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with z.open(name) as src, open(target, 'wb') as dst: dst.write(src.read())
        man['clips'][clips[m.group(1)]['key']] = 'tg/' + m.group(1) + '.mp4'
        added += 1
json.dump(man, open(os.path.join(VIDEO, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)

# bump the version in hannah.js so visitors get the new clips, not cached ones
js = os.path.join(ROOT, 'public', 'hannah-ai', 'hannah.js')
s = open(js).read()
s = re.sub(r"videoVersion: '(\d+)'", lambda m: "videoVersion: '%d'" % (int(m.group(1)) + 1), s, count=1)
open(js, 'w').write(s)
missing = [c['key'] for c in clips.values() if c['key'] not in man['clips']]
print(added, 'clips installed;', len(man['clips']), 'sentences now have a clip;', len(missing), 'still without one')
for k in missing[:10]: print('  missing:', k[:90])
