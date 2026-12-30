"""
Every support answer in Indian languages, spoken by a free woman's voice: the Kaggle notebook.

  python3 scripts/hannah/languages/make_indian.py   ->  hannah_indian_languages_kaggle.ipynb

MADLAD-400 (Apache 2.0) translates, Svara-TTS v1 (Apache 2.0, no login needed) speaks, Whisper large-v3 listens back. Each
sentence is said until it is clear, in a woman's pitch and at a natural speed. Indian scripts share one layout, so what the
listener wrote is compared letter by letter whichever Indian script it chose. Result: hannah_indian_languages.zip, in the
same shape as hannah_all_languages.zip, for install_all.py.
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import make_all as M
OUT = os.path.join(HERE, 'hannah_indian_languages_kaggle.ipynb')
LANGS = 'kn te ta ml hi mr bn gu pa ne as'.split()
BRAND = {'kn': 'ಟ್ರಿಪ್ ಗೆಲಿಲಿಯೋ', 'te': 'ట్రిప్ గెలీలియో', 'ta': 'டிரிப் கலிலியோ', 'ml': 'ട്രിപ്പ് ഗലീലിയോ', 'hi': 'ट्रिप गैलीलियो', 'mr': 'ट्रिप गॅलिलिओ',
         'bn': 'ট্রিপ গ্যালিলিও', 'gu': 'ટ્રિપ ગેલિલિયો', 'pa': 'ਟ੍ਰਿਪ ਗੈਲੀਲੀਓ', 'ne': 'ट्रिप ग्यालिलियो', 'as': 'ট্ৰিপ গেলিলিও'}

INSTALL = '''# 2. Install the voice, the translator and the listener (5 minutes)
import os
os.makedirs('/content', exist_ok=True)
!apt-get -qq update > /dev/null 2>&1; apt-get -qq -y install ffmpeg > /dev/null 2>&1; which ffmpeg; df -h /content | tail -1
!pip install -q uv
!uv venv -q --clear --seed --python 3.11 /content/voice
!uv pip install -q --python /content/voice/bin/python "torch==2.6.0" "transformers==5.2.0" "snac==1.2.1" "numpy<2.3" tokenizers accelerate sentencepiece protobuf huggingface_hub soundfile librosa
!/content/voice/bin/python -c "import torch, transformers, snac, librosa, soundfile; assert torch.cuda.is_available(), 'NO GPU'; print('VOICE INSTALL OK')" 2>&1 | tail -3
'''
DATA = "# 3. Every answer (built in)\nimport json, subprocess, os\nos.makedirs('/content/out', exist_ok=True)\nLINES = json.loads(r'''" + json.dumps(M.lines, ensure_ascii=False) + "''')\nLANGS = " + repr(LANGS) + "\nBRAND = " + json.dumps(BRAND, ensure_ascii=False) + \
    "\njson.dump(dict(lines=LINES, langs=LANGS, brand=BRAND, start=__import__('time').time()), open('/content/all.json', 'w'), ensure_ascii=False)\nprint(len(LINES), 'answers x', len(LANGS), 'languages')\n"

VOICES = r'''%%writefile /content/voices.py
# 6. A woman's voice in every language, checked by listening back
import json, os, re, time, difflib, statistics, subprocess, unicodedata, warnings, numpy as np, soundfile as sf, librosa, torch
warnings.filterwarnings('ignore')
O = os.environ.get('OUT_DIR', '/content/out'); A = json.load(open(os.environ.get('ALL', '/content/all.json')))
PART, OF = (int(x) for x in os.environ.get('PART', '0/1').split('/')); END = A['start'] + 10.6 * 3600; SR = 24000; GPU = 'cuda' if torch.cuda.is_available() else 'cpu'
SVARA = {'kn':'Kannada','te':'Telugu','ta':'Tamil','ml':'Malayalam','hi':'Hindi','mr':'Marathi','bn':'Bengali','gu':'Gujarati','pa':'Punjabi','ne':'Nepali','as':'Assamese'}
from huggingface_hub import hf_hub_download
from tokenizers import Tokenizer
from snac import SNAC
from transformers import AutoModelForCausalLM, WhisperForConditionalGeneration, WhisperProcessor
tok = Tokenizer.from_file(hf_hub_download('kenpath/svara-tts-v1', 'tokenizer.json'))
tts = AutoModelForCausalLM.from_pretrained('kenpath/svara-tts-v1', dtype=torch.float16, device_map=GPU).eval()
codec = SNAC.from_pretrained('hubertsiuzdak/snac_24khz').eval().to(GPU)
proc = WhisperProcessor.from_pretrained('openai/whisper-large-v3')
ears = WhisperForConditionalGeneration.from_pretrained('openai/whisper-large-v3', dtype=torch.float16, device_map=GPU).eval()
print('VOICE TOOLS OK', flush=True)

def speak(texts, lang, temp, seed):
    """a batch of sentences -> [(sound, finished by itself)]"""
    p = [[128000, 128259, 156939] + tok.encode('%s (Female): %s' % (SVARA[lang], t), add_special_tokens=False).ids + [128260, 128009, 128261, 128257] for t in texts]
    w = max(map(len, p)); ids = torch.tensor([[128263] * (w - len(x)) + x for x in p]).to(GPU); mask = torch.tensor([[0] * (w - len(x)) + [1] * len(x) for x in p]).to(GPU)
    torch.manual_seed(seed)
    with torch.inference_mode():
        y = tts.generate(input_ids=ids, attention_mask=mask, max_new_tokens=min(1900, 260 + 14 * max(map(len, texts))), do_sample=True, temperature=temp, top_p=0.9, top_k=40, repetition_penalty=1.1, eos_token_id=128258, pad_token_id=128263)
    out = []
    for row in y[:, w:].tolist():
        done = 128258 in row
        if done: row = row[:row.index(128258)]
        c = [x - 128266 for x in row if 128266 <= x < 156938]; n = len(c) // 7
        if n < 4: out.append((np.zeros(SR // 10, dtype=np.float32), False)); continue
        a = torch.tensor(c[:n * 7]).view(-1, 7) - torch.arange(7) * 4096; keep = ((a >= 0) & (a < 4096)).all(1)
        done = done and float(keep.float().mean()) > 0.97; a = a[keep].to(GPU)
        if len(a) < 4: out.append((np.zeros(SR // 10, dtype=np.float32), False)); continue
        with torch.inference_mode(): s = codec.decode([a[:, 0][None], a[:, [1, 4]].reshape(1, -1), a[:, [2, 3, 5, 6]].reshape(1, -1)])
        out.append((s.float().cpu().numpy().reshape(-1), done))
    return out
def hear(sounds, lang):
    f = proc([librosa.resample(s, orig_sr=SR, target_sr=16000) for s in sounds], sampling_rate=16000, return_tensors='pt').input_features.to(GPU, ears.dtype)
    with torch.inference_mode(): ids = ears.generate(f, language=SVARA[lang].lower(), task='transcribe', max_new_tokens=400)
    return proc.batch_decode(ids, skip_special_tokens=True)
def flat(t):
    """letters only; every Indian script is moved onto the same places, so only the sounds are compared"""
    t = unicodedata.normalize('NFD', t.lower())
    return ''.join(chr(0x0900 + (ord(c) - 0x0900) % 0x80) if 0x0900 <= ord(c) < 0x0D80 else c for c in t if c.isalnum() or unicodedata.category(c) in ('Mc', 'Mn') and ord(c) >= 0x0900)
def close(a, b): return difflib.SequenceMatcher(None, flat(a), flat(b), autojunk=False).ratio()
def pitch(s):
    if len(s) < SR // 2: return 0.0
    f0 = librosa.yin(s, fmin=70, fmax=420, sr=SR); r = librosa.feature.rms(y=s, frame_length=2048, hop_length=512)[0]; n = min(len(f0), len(r)); k = f0[:n][r[:n] > r.max() * 0.25]
    return float(np.median(k)) if len(k) else 0.0
def tidy(s):
    s, _ = librosa.effects.trim(s, top_db=38)
    return np.clip(s * min(6.0, 0.057 / max(1e-4, float(np.sqrt(np.mean(s ** 2))))), -0.95, 0.95).astype(np.float32)     # as loud as Hannah's videos
def cut(t):
    """sentences; very short ones join the next, very long ones are cut at a comma"""
    out = []
    for s in re.split(r'(?<=[.!?।])\s+', t.strip()):
        while len(s) > 190 and re.search(r'[,;:]\s', s[60:190]): i = 60 + [m.end() for m in re.finditer(r'[,;:]\s', s[60:190])][-1]; out.append(s[:i].strip()); s = s[i:]
        if out and len(out[-1]) < 18: out[-1] += ' ' + s
        elif s.strip(): out.append(s.strip())
    return out
def natural(x): return x['done'] and x['hz'] >= 145 and 4 <= x['speed'] <= 30

late = False
for n, lang in enumerate(A['langs']):
    src, rep_path = '%s/%s.text.json' % (O, lang), '%s/%s.json' % (O, lang)
    if n % OF != PART or late or os.path.exists(rep_path): continue
    if not os.path.exists(src): print('NO TEXT FAILED', lang, flush=True); continue
    text = json.load(open(src)); t0 = time.time(); todo = [(i, k, s) for i, t in text.items() for k, s in enumerate(cut(t))]; best = {}; usual = 0.9
    for k in range(4):
        # first everything once; then again whatever is unfinished, unnatural, or clearly less clear than usual in this language
        left = sorted([x for x in todo if x[:2] not in best or not natural(best[x[:2]]) or best[x[:2]]['match'] < usual * 0.9], key=lambda x: len(x[2]))
        q = 0; size = 12
        while q < len(left):
            if time.time() > END: late = True; print('TIME IS UP OK: keeping what is ready', flush=True); break
            b = left[q:q + size]
            try:
                said = speak([x[2] for x in b], lang, [0.6, 0.75, 0.5, 0.7][k], 1000 * k + q); heard = hear([s for s, _ in said], lang)
                for (i, m, t), (s, done), h in zip(b, said, heard):
                    r = dict(match=close(h, t), hz=pitch(s), speed=len(t) / max(0.1, len(s) / SR), done=done, heard=h.strip(), wav=s)
                    old = best.get((i, m))
                    if old is None or (natural(r), r['match']) > (natural(old), old['match']): best[(i, m)] = r
                q += size
            except Exception as e:
                torch.cuda.empty_cache(); print('VOICE FAILED', lang, repr(e)[:200], flush=True)
                if size > 3 and 'memory' in str(e).lower(): size //= 2
                else: q += size
            if q // size % 6 == 0: print('voices %s round %d: %d/%d, %d min' % (lang, k + 1, min(q, len(left)), len(left), (time.time() - t0) / 60), flush=True)
        if best: usual = min(0.95, statistics.median(x['match'] for x in best.values()))
        if late: break
    os.makedirs('%s/%s' % (O, lang), exist_ok=True); rep = {}
    for i, t in text.items():
        parts = [best.get((i, m)) for m in range(len(cut(t)))]
        if not parts or None in parts: rep[i] = dict(say=t, match=0, hz=0, file=None, ok=False); continue
        low = min(x['match'] for x in parts); ok = all(natural(x) for x in parts) and low >= max(0.35, usual * 0.6)
        gap = np.zeros(int(SR * 0.28), dtype=np.float32); pad = np.zeros(int(SR * 0.15), dtype=np.float32); w = [pad]
        for x in parts: w += [tidy(x['wav']), gap]
        name = '%s/%s.mp3' % (lang, i); tmp = '%s/%s-%s.wav' % (O, lang, i); sf.write(tmp, np.concatenate(w), SR)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', '56k', O + '/' + name], check=True); os.remove(tmp)
        rep[i] = dict(say=t, heard=' '.join(x['heard'] for x in parts), match=round(low, 3), hz=round(min(x['hz'] for x in parts)), usual=round(usual, 3), file=name, ok=bool(ok))
    json.dump(rep, open(rep_path, 'w'), ensure_ascii=False, indent=1)
    print('voices %s READY: %d of %d clear, usual match %.2f, %d min' % (lang, sum(r['ok'] for r in rep.values()), len(rep), usual, (time.time() - t0) / 60), flush=True)
print('VOICES OK', flush=True)
'''
GET = "s('kenpath/svara-tts-v1', allow_patterns=['*.json', '*.safetensors']); s('hubertsiuzdak/snac_24khz'); s('openai/whisper-large-v3', allow_patterns=['*.json', '*.txt', 'model.safetensors'])"
ROOM = "!rm -rf ~/.cache/huggingface/hub/models--google--madlad400-3b-mt; df -h /content | tail -1     # the translator is done: make room\n"
ZIP = M.ZIP.replace('hannah_all_languages', 'hannah_indian_languages').replace("print(lang, n, 'of', len(LINES), 'clear')", "print(lang, n, 'recorded,', sum(1 for r in report[lang].values() if r.get('ok')), 'of', len(LINES), 'clear')")
assert ZIP != M.ZIP and "r.get('ok')" in ZIP
cells = [('markdown', f"# Support in {len(LANGS)} Indian languages: all {len(M.lines)} answers, one run\n\nKannada, Telugu, Tamil, Malayalam, Hindi, Marathi, Bengali, Gujarati, Punjabi, Nepali and Assamese, in a woman's voice, checked by listening back. **Free, no key, nothing to upload.** It stops by itself.\n\n1. On the right: **Accelerator → GPU T4 x2**, **Internet → On**\n2. **Save Version → Save & Run All (Commit) → Save**. Close the tab.\n3. When it says Successful: **Output → hannah_indian_languages.zip** → download, and tell Claude.\n"),
 ('code', M.first), ('code', INSTALL), ('code', DATA), ('code', M.TRANSLATE), ('code', M.RUN % ('5. Translate', 'translate.py', M.CHECK % M.GET_MT)), ('code', ROOM), ('code', VOICES), ('code', M.RUN % ('7. Speak and listen back', 'voices.py', M.CHECK % GET)), ('code', ZIP)]
nb = {k: v for k, v in M.BASE.items() if k != 'cells'}
nb['cells'] = [dict({'cell_type': t, 'metadata': {}, 'source': s.splitlines(keepends=True)}, **({'outputs': [], 'execution_count': None} if t == 'code' else {})) for t, s in cells]
if __name__ == '__main__':
    json.dump(nb, open(OUT, 'w'), ensure_ascii=False, indent=1)
    print(len(M.lines), 'answers x', len(LANGS), '->', OUT, '%.2f MB' % (os.path.getsize(OUT) / 1e6))
