"""
ONE Kaggle notebook with everything Hannah still needs, so it is uploaded once:
  1. the English video clips that are missing   2. every answer spoken in Hindi   3. the Hindi answers as talking videos

  python3 scripts/hannah/support/make_support.py      (first, when answers.py changed)
  python3 scripts/hannah/make_full.py                 ->  scripts/hannah/hannah_everything_kaggle.ipynb

Each part is kept as soon as it is ready and no part can stop the next one. Hindi is spoken by Svara; when that fails or is
not clear, Hannah's own voice tool (Kokoro) speaks it. The result, hannah_everything.zip, is for install_full.py.
"""
import ast, json, os
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'hannah_everything_kaggle.ipynb')
S = json.load(open(os.path.join(HERE, 'support', 'hannah_support_kaggle.ipynb'), encoding='utf8'))
text = [''.join(c['source']) for c in S['cells']]
def cell(mark):
    hit = [t for t in text if mark in t]; assert len(hit) == 1, (mark, len(hit)); return hit[0]
def swap(t, a, b): assert t.count(a) == 1, (t.count(a), a); return t.replace(a, b)

def texts_of(f):
    """the plain texts written in another script, without running it"""
    return {n.targets[0].id: n.value.value for n in ast.parse(open(os.path.join(HERE, 'languages', f), encoding='utf8').read()).body
            if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and isinstance(n.value, ast.Constant)}
IND, GATE = texts_of('make_indian.py'), texts_of('make_ready.py')['GATE']
SAY_HI = swap(IND['VOICES'], "    text = json.load(open(src)); t0 = time.time(); todo =", GATE + "    todo =")

clips = json.load(open(os.path.join(HERE, 'support', 'clips.json'), encoding='utf8'))
hindi = json.load(open(os.path.join(HERE, 'languages', 'texts', 'hi.json'), encoding='utf8'))['text']
assert not [c['id'] for c in clips if c['id'] not in hindi], 'an answer has no Hindi yet'
assert all("'''" not in t and '\\' not in t for t in hindi.values())
jobs = cell('JOBS = json.loads'); n_en = jobs.count('"id":')
# the conversation lines first: if Kaggle's time ends, the most used ones are there
first = ['hello'] + [c['id'] for c in clips if int(c['id'][1:]) >= 631]
hindi = {k: hindi[k] for k in first + [k for k in hindi if k not in first]}

GPU = """# 1. Check the GPU: without it the run stops here, so no time is lost
import subprocess, os, time
os.environ['MPLBACKEND'] = 'Agg'; START = time.time()
try: gpu = subprocess.run(['nvidia-smi', '-L'], capture_output=True, text=True).stdout
except FileNotFoundError: gpu = ''
print(gpu)
assert 'GPU' in gpu, 'NO GPU. On the right: Session options, Accelerator, GPU T4 x2. Then Save Version again.'
import urllib.request
try: urllib.request.urlopen('https://huggingface.co', timeout=20)
except Exception: raise SystemExit('NO INTERNET. On the right: Session options, Internet, On. Then Save Version again.')
"""
VIDEOS = cell('%%writefile /content/videos.py')
VIDEOS = swap(VIDEOS, "jobs = json.load(open('/content/jobs.json'))", "jobs = json.load(open(os.environ.get('JOBS', '/content/jobs.json')))\nimport time")
VIDEOS = swap(VIDEOS, "    if os.path.exists(web): continue\n", "    if os.path.exists(web): continue\n    if time.time() > float(os.environ.get('END', '9e18')): print('TIME IS UP OK: keeping what is ready', flush=True); break\n")
MAKE = """# 7. Her English videos: three first as a test, then the rest
import subprocess, os, json, zipfile, glob
gpus = max(1, subprocess.run(['nvidia-smi', '-L'], capture_output=True, text=True).stdout.count('GPU '))
built = subprocess.run(['/content/venv/bin/python', '-c', 'import core.utils.blend'], cwd='/content/ditto', capture_output=True, text=True)
print('GPUs:', gpus, 'HELPER OK' if built.returncode == 0 else 'HELPER FAILED ' + built.stderr[-600:], flush=True)
def videos(path):
    def make(part, of, gpu):
        env = dict(os.environ, JOBS=path, END=str(START + 11 * 3600), PART='%d/%d' % (part, of), CUDA_VISIBLE_DEVICES=str(gpu))
        return subprocess.Popen("/content/venv/bin/python -u /content/videos.py 2>&1 | grep --line-buffered -E 'ok$|OK|FAILED|Error|error'", shell=True, env=env)
    for p in [make(k, gpus, k) for k in range(gpus)]: p.wait()
    make(0, 1, 0).wait()          # one pass more for anything missed
    want = json.load(open(path)); return sum(os.path.exists(W + '/web/' + j['file']) for j in want), len(want)
def keep():
    \"\"\"everything ready so far, as the one zip of this notebook\"\"\"
    os.makedirs('/kaggle/working', exist_ok=True); z = zipfile.ZipFile('/kaggle/working/part.zip', 'w', zipfile.ZIP_STORED); n = [0, 0, 0]
    for k, (root, pat) in enumerate([(W + '/web/', 'support/c*.mp4'), (W + '/web/', 'support/hi/*.mp4'), ('/content/out/', 'hi/*.mp3')]):
        for f in sorted(glob.glob(root + pat)): z.write(f, f[len(root):]); n[k] += 1
    rep = json.load(open('/content/out/hi.json')) if os.path.exists('/content/out/hi.json') else {}
    z.writestr('report.json', json.dumps({'hi': rep}, ensure_ascii=False, indent=1)); z.close()
    os.replace('/kaggle/working/part.zip', '/kaggle/working/hannah_everything.zip'); return n
json.dump(JOBS[:3], open('/content/three.json', 'w'))
print('TEST: %d of %d videos OK' % videos('/content/three.json'), flush=True)
print('ENGLISH VIDEOS: %d of %d' % videos('/content/jobs.json'), flush=True); keep()
"""
DATA = "# 8. Every answer in Hindi (written and checked before; nothing is translated here)\nimport json, os\nos.makedirs('/content/out', exist_ok=True)\nTEXT = {'hi': json.loads(r'''" + json.dumps(hindi, ensure_ascii=False) + "''')}\n" \
    "json.dump(TEXT['hi'], open('/content/out/hi.text.json', 'w'), ensure_ascii=False)\njson.dump(dict(langs=['hi'], start=START), open('/content/all.json', 'w'))\nprint(len(TEXT['hi']), 'Hindi answers')\n"
SVARA = swap(SAY_HI, "A['start'] + 10.6 * 3600", "A['start'] + 5 * 3600")
RUNV = """# 10. Hindi: speak, and listen back to every sentence
import subprocess, os
got = subprocess.run(['/content/voice/bin/python', '-c', "from huggingface_hub import snapshot_download as s; s('kenpath/svara-tts-v1', allow_patterns=['*.json', '*.safetensors']); s('hubertsiuzdak/snac_24khz'); s('openai/whisper-large-v3', allow_patterns=['*.json', '*.txt', 'model.safetensors']); print('FILES OK')"])
if got.returncode == 0:
    subprocess.run("/content/voice/bin/python -u /content/voices_hi.py 2>&1 | grep --line-buffered -E 'voices|OK|FAILED|Error'", shell=True, env=dict(os.environ, CUDA_VISIBLE_DEVICES='0'))
else: print('FILES FAILED: the backup voice will speak')
"""
BACKUP = r'''%%writefile /content/backup_hi.py
# 11. The backup: when the first voice did not work or is not clear, one other voice speaks every answer (never two voices mixed)
import json, os, subprocess, numpy as np, soundfile as sf
O = '/content/out'; text = json.load(open(O + '/hi.text.json')); path = O + '/hi.json'
rep = json.load(open(path)) if os.path.exists(path) else {}
good = sum(bool(r.get('ok')) for r in rep.values())
if good >= 0.8 * len(text): print('HINDI VOICE OK: %d of %d clear, no backup needed' % (good, len(text)))
else:
    print('BACKUP VOICE speaks: only %d of %d were clear' % (good, len(text)), flush=True)
    from kokoro import KPipeline
    p = KPipeline(lang_code='h'); rep = {}; os.makedirs(O + '/hi', exist_ok=True); pad = np.zeros(3600, dtype=np.float32)
    for i, t in text.items():
        try:
            a = np.concatenate([np.asarray(x) for _, _, x in p(t.replace('व्हाट्सऐप', 'वॉट्स ऐप'), voice='@VOICE@', speed=0.95)]); a = a * min(6.0, 0.057 / max(1e-4, float(np.sqrt(np.mean(a ** 2)))))
            sf.write('/content/b.wav', np.clip(np.concatenate([pad, a, pad]), -0.95, 0.95), 24000)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/content/b.wav', '-c:a', 'libmp3lame', '-b:a', '56k', '%s/hi/%s.mp3' % (O, i)], check=True)
            rep[i] = dict(say=t, file='hi/%s.mp3' % i, ok=True, voice='backup')
        except Exception as e: rep[i] = dict(say=t, file=None, ok=False); print('VOICE FAILED', i, repr(e)[:150], flush=True)
    json.dump(rep, open(path, 'w'), ensure_ascii=False, indent=1)
    print('BACKUP VOICE OK: %d of %d' % (sum(r['ok'] for r in rep.values()), len(rep)))
'''
RUNB = '!/content/venv/bin/python -u /content/backup_hi.py 2>&1 | grep --line-buffered -E "VOICE|Error"\nprint("kept so far (English videos, Hindi videos, Hindi voices):", keep())\n'
HIV = """# 12. The Hindi answers as talking videos
import json, os, subprocess
os.makedirs(W + '/web/support/hi', exist_ok=True)
rep = json.load(open('/content/out/hi.json')) if os.path.exists('/content/out/hi.json') else {}; todo = []
for i in TEXT['hi']:
    if not rep.get(i, {}).get('ok') or not rep[i].get('file'): continue
    wav = '%s/wav/hi-%s.wav' % (W, i)
    if subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', '/content/out/' + rep[i]['file'], '-af', 'adelay=200:all=1,apad=pad_dur=0.2', '-ar', '24000', '-ac', '1', wav]).returncode == 0:
        todo.append({'id': 'hi-' + i, 'file': 'support/hi/%s.mp4' % i})
json.dump(todo, open('/content/jobs_hi.json', 'w'))
print('HINDI VIDEOS: %d of %d' % videos('/content/jobs_hi.json'), flush=True)
"""
END = """# 13. One zip with everything
en, hv, ha = keep(); hours = (time.time() - START) / 3600
print('English videos %d of %d, Hindi voices %d of %d, Hindi videos %d. %.1f hours.' % (en, len(JOBS), ha, len(TEXT['hi']), hv, hours))
print('ALL DONE: download hannah_everything.zip from Output' if en == len(JOBS) and ha >= 0.9 * len(TEXT['hi']) and hv >= 0.9 * ha else 'PARTLY DONE: still download hannah_everything.zip, and send Claude a picture of this page')
"""
INTRO = f"""# Hannah: everything in one notebook

Makes, in this order: **{n_en} missing English videos**, **{len(hindi)} Hindi answers in a woman's voice**, and **the same Hindi answers as talking videos**. Her picture, voices and all texts are inside: **nothing to upload, no key, free**.

1. On the right: **Accelerator: GPU T4 x2**, and **Internet: On**
2. Top right: **Save Version**, **Save & Run All (Commit)**, **Save**. You can close the tab. It runs for several hours.
3. When it says Successful: **Output**, download **hannah_everything.zip**, and tell Claude.

The two lists below are everything she says. Please look through them before you run.
"""
en_of = {c['id']: c['key'] for c in clips}
LIST = '# The same answers in Hindi\n\n| English | Hindi |\n|---|---|\n' + '\n'.join('| %s | %s |' % (en_of.get(i, 'Audio call hello').replace('|', '/'), t) for i, t in hindi.items())
voice = lambda t: t.replace('/content/voices.py', '/content/voices_hi.py')
def DATED(t, words):
    """the same packages as in the run of 30 December that worked, whatever came out since"""
    line = next(l for l in t.split('\n') if words in l); return t.replace(line, swap(line, 'uv pip install -q', 'uv pip install -q --exclude-newer 2026-12-30T06:00:00Z'))
cells = [('markdown', INTRO), ('markdown', cell('# Everything customers can ask Hannah support')), ('markdown', LIST), ('code', GPU), ('code', cell('# 2. Working folders')),
         ('code', DATED(cell('uv venv'), 'librosa filetype')), ('code', DATED(IND['INSTALL'], '"torch==2.6.0"').replace('# 2. ', '# 2c. ').replace('the voice, the translator and the listener', 'the Hindi voice and the listener')), ('code', cell("# 3. Hannah's picture")), ('code', jobs), ('code', cell('%%writefile /content/voices.py')),
         ('code', cell('/content/venv/bin/python -u /content/voices.py')), ('code', VIDEOS), ('code', MAKE), ('code', DATA), ('code', voice(SVARA)), ('code', RUNV),
         ('code', BACKUP.replace('@VOICE@', 'hf_alpha')), ('code', RUNB), ('code', HIV), ('code', END)]
for t, s in cells:      # a typing mistake is found here, not after an hour on Kaggle
    if t == 'code': compile('\n'.join('pass' if l.startswith(('!', '%%')) else l for l in s.split('\n')), s[:40], 'exec')
nb = {k: v for k, v in S.items() if k != 'cells'}
nb['cells'] = [dict({'cell_type': t, 'metadata': {}, 'source': s.splitlines(keepends=True)}, **({'outputs': [], 'execution_count': None} if t == 'code' else {})) for t, s in cells]
json.dump(nb, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(n_en, 'English videos,', len(hindi), 'Hindi answers ->', OUT, '%.1f MB' % (os.path.getsize(OUT) / 1e6))
