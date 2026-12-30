"""
Every support answer, spoken in 22 languages in Hannah's voice: ONE Kaggle notebook (sound only, for the audio call).

  python3 scripts/hannah/languages/make_all.py   ->  hannah_all_languages_kaggle.ipynb

Her sample is her_voice_full.wav (from clip c501). MADLAD-400 (Apache 2.0) translates, Chatterbox Multilingual V3 (MIT) speaks,
Whisper listens to every line; only clear lines in a woman's pitch are kept. Two GPUs share the languages, the most used
first; before Kaggle's 12 hours are over it stops by itself and zips what is ready. Result: hannah_all_languages.zip with
<lang>/<clip id>.mp3 and report.json {lang: {id: {say, match, hz, file}}}.
Not in it: Kannada, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Odia (api/speak.php has them).
"""
import base64, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..', '..')
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from make_test import VOICES, INSTALL2, BASE
OUT = os.path.join(HERE, 'hannah_all_languages_kaggle.ipynb')
LANGS = 'hi ar es fr de pt ru zh it ja ko tr nl pl ms sv no da fi el he sw'.split()
BRAND = {'hi': 'ट्रिप गैलीलियो', 'ar': 'تريب غاليليو', 'ru': 'Трип Галилео', 'el': 'Τριπ Γκαλιλέο', 'he': 'טריפ גלילאו', 'ja': 'トリップガリレオ', 'ko': '트립 갈릴레오', 'zh': 'Trip Galileo'}

def spoken(t):
    """numbers and addresses are on the screen: the voice points there, so no language can misread them"""
    for a, b in [('call or WhatsApp us on +91 88847 00008, or email support.tripgalileo@gmail.com', 'call us or message us on WhatsApp, or send an email. The number and the address are on your screen'),
                 ('Please email us with your details at support.tripgalileo@gmail.com', 'Please email us with your details. The address is on your screen'),
                 ('at support.tripgalileo@gmail.com', 'at the email address on your screen'), ('Please email support.tripgalileo@gmail.com from', 'Please write to the email address on your screen from'),
                 ('+91 88847 00008', 'the number on your screen'), ('Use the code HELLO500', 'Use the welcome code on your screen'), ('HELLO500', 'The welcome code'), ('one one two', 'the number on your screen')]:
        t = t.replace(a, b)
    t = t.replace(', on the number on your screen', ', on the number you see on your screen')
    assert not re.search(r'[\d@+₹]', t), t
    return t
lines = [{'id': c['id'], 'en': spoken(c['key'])} for c in json.load(open(os.path.join(HERE, '..', 'support', 'clips.json')))]
lines.insert(0, {'id': 'hello', 'en': 'Hello! This is TripGalileo audio support. How can I help you?'})

DATA = "# 3. Every answer, and her voice (built in)\nimport json, base64, subprocess, os\nos.makedirs('/content/out', exist_ok=True)\nLINES = json.loads(r'''" + json.dumps(lines, ensure_ascii=False) + "''')\nLANGS = " + repr(LANGS) + "\nBRAND = " + repr(BRAND) + \
    "\njson.dump(dict(lines=LINES, langs=LANGS, brand=BRAND, start=__import__('time').time()), open('/content/all.json', 'w'), ensure_ascii=False)\nopen('/content/her_voice_full.wav', 'wb').write(base64.b64decode('" + base64.b64encode(open(os.path.join(HERE, 'her_voice_full.wav'), 'rb').read()).decode() + \
    "'))\nsubprocess.run('ffmpeg -loglevel error -y -i /content/her_voice_full.wav -af silenceremove=start_periods=1:start_threshold=-40dB -t 10 -ac 1 -ar 24000 /content/her_voice.wav', shell=True, check=True)\nprint(len(LINES), 'answers x', len(LANGS), 'languages. Her voice is ready')\n"

TRANSLATE = r'''%%writefile /content/translate.py
# 4. Every answer in every language (sentence by sentence)
import json, os, re, sys, torch, warnings
warnings.filterwarnings('ignore')
from transformers import T5ForConditionalGeneration, T5Tokenizer
A = json.load(open('/content/all.json')); PART, OF = (int(x) for x in os.environ.get('PART', '0/1').split('/'))
tok = T5Tokenizer.from_pretrained('google/madlad400-3b-mt')
mt = T5ForConditionalGeneration.from_pretrained('google/madlad400-3b-mt', dtype=torch.float16).to('cuda').eval()
def cut(t): return [x.strip() for x in re.split(r'(?<=[.!?])\s+', t) if x.strip()]
for n, lang in enumerate(A['langs']):
    path = '/content/out/%s.text.json' % lang
    if n % OF != PART or os.path.exists(path): continue
    flat = [(l['id'], s) for l in A['lines'] for s in cut(l['en'])]; order = sorted(range(len(flat)), key=lambda i: len(flat[i][1])); done = [''] * len(flat)
    for k in range(0, len(order), 16):
        b = order[k:k + 16]; x = tok(['<2%s> %s' % (lang, flat[i][1]) for i in b], return_tensors='pt', padding=True).to('cuda')
        with torch.inference_mode(): y = mt.generate(**x, max_new_tokens=200, num_beams=4, no_repeat_ngram_size=6)
        for i, t in zip(b, tok.batch_decode(y, skip_special_tokens=True)): done[i] = t.strip()
    text = {}
    for (i, s), t in zip(flat, done): text[i] = (text.get(i, '') + ('' if lang in ('zh', 'ja') else ' ') + t).strip()
    if lang in A['brand']: text = {i: re.sub(r'Trip\s?Galileo', A['brand'][lang], t, flags=re.I) for i, t in text.items()}
    json.dump(text, open(path, 'w'), ensure_ascii=False, indent=1); print('translated', lang, '|', text['hello'][:80], flush=True)
print('TRANSLATE OK', flush=True)
'''
V = VOICES
def sw(a, b, n=1):
    global V
    assert V.count(a) == n, (V.count(a), a); V = V.replace(a, b)
i, j = V.index("W = '/content/hannah_clips'"), V.index('NAMES = {')
V = V[:i] + "import subprocess, time\nA = json.load(open('/content/all.json')); PART, OF = (int(x) for x in os.environ.get('PART', '0/1').split('/')); END = A['start'] + 10.6 * 3600\n" + V[j:]
sw('openai/whisper-large-v3', 'openai/whisper-large-v3-turbo', 2)
i = V.index('report = []\n')
V = V[:i] + r'''late = False
for n, lang in enumerate(A['langs']):
    src = '/content/out/%s.text.json' % lang
    if n % OF != PART or late: continue
    if not os.path.exists(src): print('NO TEXT FAILED', lang, flush=True); continue
    text = json.load(open(src)); rep_path = '/content/out/%s.json' % lang; rep = json.load(open(rep_path)) if os.path.exists(rep_path) else {}
    os.makedirs('/content/out/' + lang, exist_ok=True); t0 = time.time()
    for q, (cid, say) in enumerate(text.items()):
        if cid in rep: continue
        if time.time() > END: late = True; print('TIME IS UP OK: keeping what is ready', flush=True); break
        best = None
        # cfg 0 keeps the English accent out; the later tries follow the text more strictly
        for k, (cfg, temp) in enumerate([(0.0, 0.7), (0.4, 0.6), (0.5, 0.8)]):
            try:
                torch.manual_seed(1000 * q + k)
                wav = tts.generate(say, language_id=lang, cfg_weight=cfg, temperature=temp).squeeze(0).float().cpu().numpy()
                c = close(hear(wav, tts.sr, lang), say); hz = pitch(wav, tts.sr); score = c - (0.3 if hz < 150 else 0)
                if best is None or score > best[0]: best = (score, c, hz, wav)
                if c >= 0.88 and hz >= 150: break
            except Exception as e: print('VOICE FAILED', lang, cid, repr(e)[:160], flush=True); torch.cuda.empty_cache()
        if not best: rep[cid] = dict(say=say, match=0, hz=0); continue
        good = best[0] >= 0.75; name = '%s/%s.mp3' % (lang, cid)
        if good:
            out = tidy(best[3], tts.sr); tmp = '/content/out/%s-%s.wav' % (lang, cid); sf.write(tmp, out, tts.sr)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', '56k', '/content/out/' + name], check=True); os.remove(tmp)
        rep[cid] = dict(say=say, match=round(best[1], 3), hz=round(best[2]), file=name if good else None)
        if q % 20 == 0 or q == len(text) - 1:
            json.dump(rep, open(rep_path, 'w'), ensure_ascii=False, indent=1); print('voices %s %d/%d, %d clear, %d min' % (lang, q + 1, len(text), sum(1 for r in rep.values() if r.get('file')), (time.time() - t0) / 60), flush=True)
    json.dump(rep, open(rep_path, 'w'), ensure_ascii=False, indent=1)
print('VOICES OK', flush=True)
'''
RUN = r'''# %s
import subprocess, os
gpus = max(1, subprocess.run(['nvidia-smi', '-L'], capture_output=True, text=True).stdout.count('GPU '))
def go(part, of, gpu):
    return subprocess.Popen("/content/voice/bin/python -u /content/%s 2>&1 | grep --line-buffered -E 'translated|voices|OK|FAILED|Error'", shell=True, env=dict(os.environ, PART='%%d/%%d' %% (part, of), CUDA_VISIBLE_DEVICES=str(gpu)))
%s
for p in [go(k, gpus, k) for k in range(gpus)]: p.wait()
go(0, 1, 0).wait()      # anything one of them missed
'''
CHECK = "# the files are fetched once first, so both GPUs find them ready\nsubprocess.run(['/content/voice/bin/python', '-c', \"from huggingface_hub import snapshot_download as s; %s; print('FILES OK')\"], check=True)"
GET_MT = "s('google/madlad400-3b-mt', ignore_patterns=['*.gguf'])"
GET_VOICE = "s('openai/whisper-large-v3-turbo', allow_patterns=['*.json', '*.txt', 'model.safetensors']); s('ResembleAI/chatterbox', allow_patterns=['ve.pt', 't3_mtl23ls_v3.safetensors', 's3gen.pt', 'grapheme_mtl_merged_expanded_v1.json', 'conds.pt', 'Cangjie5_TC.json'])"
ZIP = r'''# 8. One zip with everything that is clear
import json, os, zipfile, glob
os.makedirs('/kaggle/working', exist_ok=True); report = {}; total = 0
with zipfile.ZipFile('/kaggle/working/hannah_all_languages.zip', 'w', zipfile.ZIP_STORED) as z:
    for lang in LANGS:
        f = '/content/out/%s.json' % lang
        if not os.path.exists(f): print(lang, 'not reached'); continue
        report[lang] = json.load(open(f)); n = 0
        for r in report[lang].values():
            if r.get('file') and os.path.exists('/content/out/' + r['file']): z.write('/content/out/' + r['file'], r['file']); n += 1
        total += n; print(lang, n, 'of', len(LINES), 'clear')
    z.writestr('report.json', json.dumps(report, ensure_ascii=False, indent=1))
print(total, 'voices.', 'ALL DONE: download hannah_all_languages.zip from Output')
'''
first = next(''.join(c['source']) for c in BASE['cells'] if c['cell_type'] == 'code' and 'nvidia-smi' in ''.join(c['source'])).replace('Runtime → Change runtime type → T4 GPU.', 'Session options → Accelerator → GPU T4 x2.')
install = "# 2. Install the voice, the translator and the listener (5 to 10 minutes)\nimport os\nos.makedirs('/content', exist_ok=True)\n!apt-get -qq update > /dev/null 2>&1; apt-get -qq -y install ffmpeg > /dev/null 2>&1; which ffmpeg; df -h /content | tail -1\n!pip install -q uv\n" + INSTALL2.split('\n', 1)[1].replace('soundfile accelerate', 'soundfile accelerate sentencepiece protobuf huggingface_hub')
cells = [('markdown', f"# Hannah's voice in {len(LANGS)} languages: all {len(lines)} answers, one run\n\nIt translates every support answer, says it in her voice, listens back to it, and keeps only clear ones in a woman's voice. **Nothing to upload.** It can run for up to **11 hours** in the background and stops by itself.\n\n1. On the right: **Accelerator → GPU T4 x2**, **Internet → On**\n2. **Save Version → Save & Run All (Commit) → Save**. Close the tab.\n3. When it says Successful: **Output → hannah_all_languages.zip** → download, and tell Claude.\n"),
 ('code', first), ('code', install), ('code', DATA), ('code', TRANSLATE), ('code', RUN % ('5. Translate', 'translate.py', CHECK % GET_MT)), ('code', V.replace('# 5. Her voice', '# 6. Her voice')), ('code', RUN % ('7. Speak and listen back', 'voices.py', CHECK % GET_VOICE)), ('code', ZIP)]
nb = {k: v for k, v in BASE.items() if k != 'cells'}
nb['cells'] = [dict({'cell_type': t, 'metadata': {}, 'source': s.splitlines(keepends=True)}, **({'outputs': [], 'execution_count': None} if t == 'code' else {})) for t, s in cells]
json.dump(nb, open(OUT, 'w'), ensure_ascii=False, indent=1)
print(len(lines), 'answers x', len(LANGS), '=', len(lines) * len(LANGS), 'voices ->', OUT, '%.1f MB' % (os.path.getsize(OUT) / 1e6))
