"""
Installs the result of hannah_everything_kaggle.ipynb. Without --go it only shows what is in the zip.

  python3 -I scripts/hannah/install_full.py ~/Downloads/hannah_everything.zip [--go]

English videos go through support/install.py and Hindi voices through languages/install_all.py. Hindi videos are put in
public/hannah-ai/video/support/hi/ (the call screen has to be told to play them). The zip is only ever read as data.
"""
import json, os, re, subprocess, sys, zipfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
args = [a for a in sys.argv[1:] if a != '--go']; go = '--go' in sys.argv; path = os.path.abspath(args[0])
ids = {c['id'] for c in json.load(open(os.path.join(HERE, 'support', 'clips.json'), encoding='utf8'))} | {'hello'}
with zipfile.ZipFile(path) as z:
    assert z.testzip() is None, 'the download is damaged: download it again'
    names = z.namelist(); rep = json.loads(z.read('report.json')).get('hi', {})
    en = [n for n in names if re.fullmatch(r'support/c\d+\.mp4', n) and n[8:-4] in ids]
    hi = [n for n in names if re.fullmatch(r'support/hi/(hello|c\d+)\.mp4', n) and n[11:-4] in ids]
    ok = [i for i, r in rep.items() if r.get('ok')]
    print(len(en), 'English videos,', len(ok), 'of', len(ids), 'Hindi voices', '(backup voice)' if any(r.get('voice') == 'backup' for r in rep.values()) else '', ',', len(hi), 'Hindi videos,', round(os.path.getsize(path) / 1e6), 'MB')
    print('no Hindi voice:', sorted(ids - set(ok)) or 'none')
    if go and hi:
        folder = os.path.join(ROOT, 'public/hannah-ai/video/support/hi'); os.makedirs(folder, exist_ok=True)
        for n in hi:
            b = z.read(n)
            if len(b) > 10000 and b[4:8] == b'ftyp': open(os.path.join(folder, n[11:]), 'wb').write(b)
if go and en: subprocess.run([sys.executable, '-I', os.path.join(HERE, 'support', 'install.py'), path], check=True)
subprocess.run([sys.executable, '-I', os.path.join(HERE, 'languages', 'install_all.py'), path] + (['--go'] if go else []), check=True)
