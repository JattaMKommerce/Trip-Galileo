"""
Support Hannah: turns answers.py into
  public/hannah-ai/support.json                       what the website needs (questions, answers, clip names)
  scripts/hannah/support/hannah_support_kaggle.ipynb  the Kaggle notebook that makes her video clips
  scripts/hannah/support/clips.json                   sentence -> clip id (ids never change)

  python3 scripts/hannah/support/make_support.py

Same Hannah: her picture, her voice (Kokoro af_bella) and her waiting video come from ../notebook_template.ipynb.
Only sentences without a clip in public/hannah-ai/video/manifest.json go into the notebook.
"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from answers import G, SAY
OUT = os.path.join(HERE, 'hannah_support_kaggle.ipynb')

ONES = 'zero one two three four five six seven eight nine'.split()
def sayable(t):
    """as the voice should read it"""
    t = re.sub(r'\+91 (\d{5}) (\d{5})', lambda m: ', '.join(' '.join(ONES[int(d)] for d in g) for g in m.groups()), t)
    t = t.replace('support.tripgalileo@gmail.com', 'support dot tripgalileo at gmail dot com').replace('HELLO500', 'hello five hundred')
    assert not re.search(r'[₹@<>{}]|https?:|\d', t), 'the voice cannot read this: ' + t
    return t

ids, lines = set(), []
for title, items in G:
    for a in items:
        assert a['id'] not in ids, 'same id twice: ' + a['id']
        assert a['chance'] in ('will', 'might', 'can') and len(a['answer'].split()) <= 48, (a['id'], len(a['answer'].split()))
        ids.add(a['id']); lines.append(a['answer'])
lines += list(SAY.values())
assert len(set(lines)) == len(lines), 'two answers are the same sentence'

path = os.path.join(HERE, 'clips.json')
old = {c['key']: c['id'] for c in json.load(open(path))} if os.path.exists(path) else {}
n = max([int(i[1:]) for i in old.values()] + [500])          # support clips are c501 and up
have = json.load(open(os.path.join(ROOT, 'public/hannah-ai/video/manifest.json')))['clips']
clips = []
for t in lines:
    if t not in old: n += 1; old[t] = 'c%d' % n
    clips.append({'id': old[t], 'key': t, 'say': sayable(t)})
json.dump(clips, open(path, 'w'), indent=1, ensure_ascii=False)
json.dump({'groups': [{'title': g, 'items': [{k: a[k] for k in ('id', 'answer', 'page', 'q')} for a in items]} for g, items in G], 'say': SAY},
          open(os.path.join(ROOT, 'public/hannah-ai/support.json'), 'w'), ensure_ascii=False, separators=(',', ':'))

jobs = [{'id': c['id'], 'say': c['say'], 'lang': 'a', 'file': 'support/%s.mp4' % c['id']} for c in clips if c['key'] not in have]
nb = json.load(open(os.path.join(HERE, '..', 'notebook_template.ipynb'))); cells = nb['cells']
src = lambda i: ''.join(cells[i]['source'])
def put(i, t): cells[i]['source'] = t.splitlines(keepends=True)
def swap(i, a, b):
    assert src(i).count(a) == 1, (i, a); put(i, src(i).replace(a, b))
minutes = round(sum(len(j['say'].split()) for j in jobs) / 2.5 * 5.5 / 60 / 1.7 + 12)   # rough: two GPUs side by side
answers, asked = sum(len(i) for _, i in G), sum(len(a['q']) for _, i in G for a in i)

put(0, f"""# Hannah, TripGalileo support: her video answers (Kaggle, free GPU)

Makes **{len(jobs)} video clips** of Hannah answering support questions: {answers} answers and {len(SAY)} conversation lines. They
cover {asked} ways customers can ask, from sign-up to payment, refunds and business accounts. Same Hannah: her picture and
voice are already inside, so there is **nothing to upload**. Allow roughly **{f'{minutes} to {minutes + 20} minutes' if minutes < 60 else f'{minutes // 60} to {minutes // 60 + 2} hours'}**.

**How to run (it works in the background, you can close the tab):**
1. On the right, **Session options**: **Accelerator → GPU T4 x2**, and **Internet → On**
2. Top right **Save Version** → choose **Save & Run All (Commit)** → **Save**
3. When it has finished, open **kaggle.com → Your Work → this notebook → Output** and download
   **hannah_support_clips.zip** into **Downloads**. Tell Claude.

Everything she can be asked, and what she answers, is listed in the next box. Read it before you run: a clip cannot be
edited afterwards, only made again.
""")
LABEL = {'will': 'Customers will ask', 'might': 'Customers might ask', 'can': 'Customers can ask'}
md = ['# Everything customers can ask Hannah support\n']
esc = lambda t: t.replace('|', '/')
for g, items in G:
    md.append(f'\n## {g}\n')
    for ch in ('will', 'might', 'can'):
        rows = [a for a in items if a['chance'] == ch]
        if not rows: continue
        md.append(f'\n**{LABEL[ch]}**\n\n| How they may ask it | What Hannah answers |\n|---|---|')
        md += ['| ' + ' · '.join(esc(q) for q in a['q']) + ' | ' + esc(a['answer']) + (' *(made again when online payment opens)*' if a['pay'] else '') + ' |' for a in rows]
md.append('\n## Lines she uses in the conversation\n\n' + '\n'.join('- ' + v for v in SAY.values()))
cells.insert(1, {'cell_type': 'markdown', 'metadata': {}, 'source': '\n'.join(md).splitlines(keepends=True)})

I = {k: next(i for i, c in enumerate(cells) if c['cell_type'] == 'code' and k in ''.join(c['source'])) for k in
     ('nvidia-smi', "os.makedirs('/content'", 'uv venv', 'JOBS = json.loads', '%%writefile /content/voices.py', '/content/venv/bin/python /content/voices.py', '%%writefile /content/videos.py', '/content/venv/bin/python /content/videos.py', "/kaggle/working")
     if any(k in ''.join(c['source']) for c in cells)}
put(I["os.makedirs('/content'"], src(I["os.makedirs('/content'"]).replace("'web/names'", "'web/names', 'web/support'"))
swap(I['uv venv'], 'uv venv -q --seed', 'uv venv -q --clear --seed')
put(I['JOBS = json.loads'], "# 4. What she will say (from scripts/hannah/support/answers.py)\nimport json, os\n"
    "JOBS = json.loads(r'''" + json.dumps(jobs, ensure_ascii=False) + "''')\n"
    "json.dump(JOBS, open('/content/jobs.json', 'w'), ensure_ascii=False)\nprint(len(JOBS), 'clips to make')\n")
i = I['/content/venv/bin/python /content/voices.py']
put(i, src(i).replace('python /content/', 'python -u /content/').replace('| grep -E', '| grep --line-buffered -E'))
# both GPUs work at the same time, each on every second clip; then one pass for anything still missing
swap(I['%%writefile /content/videos.py'], "for i, j in enumerate(jobs):\n", "PART, OF = (int(x) for x in os.environ.get('PART', '0/1').split('/'))\nfor i, j in enumerate(jobs):\n    if i % OF != PART: continue\n")
put(I['/content/venv/bin/python /content/videos.py'], """# 7. Make the clips: two GPUs side by side when Kaggle gives two, then a last pass for anything missed
import subprocess, os
gpus = max(1, subprocess.run(['nvidia-smi', '-L'], capture_output=True, text=True).stdout.count('GPU '))
print('GPUs:', gpus, flush=True)
# build Ditto's small helper once first: two GPUs building it at the same moment break each other
built = subprocess.run(['/content/venv/bin/python', '-c', 'import core.utils.blend'], cwd='/content/ditto', capture_output=True, text=True)
print('HELPER OK' if built.returncode == 0 else 'HELPER FAILED ' + built.stderr[-600:], flush=True)
def make(part, of, gpu):
    env = dict(os.environ, PART='%d/%d' % (part, of), CUDA_VISIBLE_DEVICES=str(gpu))
    return subprocess.Popen("/content/venv/bin/python -u /content/videos.py 2>&1 | grep --line-buffered -E 'ok$|OK|FAILED|Error|error'", shell=True, env=env)
for p in [make(k, gpus, k) for k in range(gpus)]: p.wait()
make(0, 1, 0).wait()
""")
put(len(cells) - 1, """# 8. The finished clips, as one zip in this notebook's Output
import json, os, zipfile
jobs = json.load(open('/content/jobs.json'))
done = [j for j in jobs if os.path.exists(W + '/web/' + j['file'])]
print(len(done), 'of', len(jobs), 'clips ready')
os.makedirs('/kaggle/working', exist_ok=True)
with zipfile.ZipFile('/kaggle/working/hannah_support_clips.zip', 'w', zipfile.ZIP_STORED) as z:
    for j in done: z.write(W + '/web/' + j['file'], j['file'])
missing = [j['id'] for j in jobs if j not in done]
print('ALL DONE: download hannah_support_clips.zip from Output' if not missing else 'MISSING, tell Claude: ' + ', '.join(missing))
""")
for c in cells:
    if c['cell_type'] == 'code': c['outputs'] = []; c['execution_count'] = None
json.dump(nb, open(OUT, 'w'), ensure_ascii=False, indent=1)
print(answers, 'answers,', asked, 'ways to ask,', len(clips), 'sentences,', len(jobs), 'clips to make, about', minutes, 'min ->', os.path.relpath(OUT, ROOT), '%.1f MB' % (os.path.getsize(OUT) / 1e6))
