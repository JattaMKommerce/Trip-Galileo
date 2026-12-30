"""
Hannah in every language: a Kaggle notebook that tests her voice before all her lines are recorded.

  python3 scripts/hannah/languages/make_test.py   ->  hannah_languages_test_kaggle.ipynb

Her English voice (Kokoro af_bella) is the sample; Chatterbox Multilingual V3 (MIT, archived, pinned here) says the lines
in 22 languages with it. Whisper then listens to every line: the try that comes back closest to the text is kept, and the
report says how close it was and how high the voice is. Videos: 10 lines in Hindi, the welcome in every other language.
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = json.load(open(os.path.join(HERE, '..', 'support', 'hannah_support_kaggle.ipynb')))
OUT = os.path.join(HERE, 'hannah_languages_test_kaggle.ipynb')
CHATTERBOX, PERTH = 'cc812d31d4a9b05452a1b906b086f5417a4cbd4a', 'ff1c8ac55a976971245cdd53c18d6131ca00d993'

# language: (welcome, "Once a refund is approved, it goes back the way you paid.")
L = {
 'hi': ("नमस्ते! ट्रिप गैलीलियो वीडियो कॉल सपोर्ट में आपका स्वागत है। मैं हैना हूँ। मैं आपकी क्या मदद कर सकती हूँ?", "रिफ़ंड मंज़ूर होने के बाद पैसा उसी तरीके से वापस आता है, जिससे आपने भुगतान किया था।"),
 'ar': ("مرحبًا بكم في دعم تريب غاليليو عبر مكالمات الفيديو! أنا هانا. كيف يمكنني مساعدتكم؟", "بعد الموافقة على استرداد المبلغ، يعود إليكم بنفس طريقة الدفع التي استخدمتموها."),
 'es': ("¡Hola! Le damos la bienvenida al soporte por videollamada de TripGalileo. Soy Hannah. ¿En qué puedo ayudarle?", "Cuando se aprueba un reembolso, el dinero vuelve por el mismo medio con el que pagó."),
 'fr': ("Bonjour et bienvenue au support vidéo de TripGalileo ! Je suis Hannah. Comment puis-je vous aider ?", "Une fois le remboursement approuvé, l'argent revient sur le moyen de paiement que vous avez utilisé."),
 'de': ("Hallo und willkommen beim Videosupport von TripGalileo! Ich bin Hannah. Wie kann ich Ihnen helfen?", "Sobald eine Erstattung genehmigt ist, kommt das Geld auf dem Weg zurück, auf dem Sie bezahlt haben."),
 'it': ("Salve e benvenuti all'assistenza in videochiamata di TripGalileo! Sono Hannah. Come posso aiutarvi?", "Una volta approvato il rimborso, il denaro torna con lo stesso metodo con cui avete pagato."),
 'pt': ("Olá! Boas-vindas ao suporte por vídeo da TripGalileo. Eu sou a Hannah. Como posso ajudar?", "Depois que o reembolso é aprovado, o dinheiro volta pela mesma forma de pagamento que você usou."),
 'ru': ("Здравствуйте! Добро пожаловать в видеоподдержку Трип Галилео. Меня зовут Ханна. Чем я могу вам помочь?", "Когда возврат одобрен, деньги возвращаются тем же способом, которым вы платили."),
 'zh': ("您好，欢迎使用 Trip Galileo 视频客服！我是汉娜。请问有什么可以帮您？", "退款批准后，钱会按您原来的付款方式退回。"),
 'ja': ("こんにちは。トリップガリレオのビデオサポートへようこそ。ハンナと申します。どのようなご用件でしょうか？", "返金が承認されると、お支払いいただいた方法で返金されます。"),
 'ko': ("안녕하세요, 트립 갈릴레오 영상 상담에 오신 것을 환영합니다! 저는 한나입니다. 무엇을 도와드릴까요?", "환불이 승인되면 결제하신 방법으로 돈이 돌아갑니다."),
 'tr': ("Merhaba, TripGalileo görüntülü desteğe hoş geldiniz! Ben Hannah. Size nasıl yardımcı olabilirim?", "İade onaylandığında para, ödeme yaptığınız yöntemle geri gelir."),
 'nl': ("Hallo en welkom bij de videosupport van TripGalileo! Ik ben Hannah. Hoe kan ik u helpen?", "Zodra een terugbetaling is goedgekeurd, komt het geld terug via de manier waarop u hebt betaald."),
 'pl': ("Dzień dobry, witamy we wsparciu wideo TripGalileo! Mam na imię Hannah. W czym mogę pomóc?", "Po zatwierdzeniu zwrotu pieniądze wracają tą samą drogą, którą zapłacono."),
 'sv': ("Hej och välkommen till TripGalileos videosupport! Jag heter Hannah. Hur kan jag hjälpa dig?", "När en återbetalning har godkänts kommer pengarna tillbaka på samma sätt som du betalade."),
 'no': ("Hei og velkommen til TripGalileos videostøtte! Jeg heter Hannah. Hvordan kan jeg hjelpe deg?", "Når en refusjon er godkjent, kommer pengene tilbake på samme måte som du betalte."),
 'da': ("Hej og velkommen til TripGalileos videosupport! Jeg hedder Hannah. Hvordan kan jeg hjælpe dig?", "Når en refusion er godkendt, kommer pengene tilbage på samme måde, som du betalte."),
 'fi': ("Hei ja tervetuloa TripGalileon videotukeen! Olen Hannah. Miten voin auttaa?", "Kun hyvitys on hyväksytty, rahat palautuvat samalla tavalla kuin maksoit."),
 'el': ("Γεια σας και καλώς ήρθατε στην υποστήριξη βίντεο του Τριπ Γκαλιλέο! Είμαι η Χάνα. Πώς μπορώ να σας βοηθήσω;", "Μόλις εγκριθεί η επιστροφή, τα χρήματα επιστρέφουν με τον τρόπο που πληρώσατε."),
 'he': ("שלום וברוכים הבאים לתמיכת הווידאו של טריפ גלילאו! אני האנה. איך אפשר לעזור לכם?", "אחרי שההחזר מאושר, הכסף חוזר באותה דרך שבה שילמתם."),
 'ms': ("Helo, selamat datang ke sokongan video TripGalileo! Saya Hannah. Bagaimana saya boleh membantu anda?", "Selepas bayaran balik diluluskan, wang dikembalikan melalui cara anda membayar."),
 'sw': ("Habari, karibu kwenye msaada wa video wa TripGalileo! Mimi ni Hannah. Naweza kukusaidia vipi?", "Marejesho yakishaidhinishwa, pesa hurudi kwa njia uliyotumia kulipa."),
}
HINDI = [
 "कृपया देख लें कि मोबाइल नंबर सही है और फ़ोन में नेटवर्क है। टाइमर खत्म होने दें, फिर कोड दोबारा भेजें दबाएँ।",
 "माई बुकिंग्स में अपनी बुकिंग खोलें और कैंसल दबाएँ। पुष्टि करने से पहले शुल्क आपको दिखाया जाएगा।",
 "कृपया अपनी जानकारी हमें ईमेल करें। अपना नाम, मोबाइल नंबर, बुकिंग नंबर और समस्या लिखें। हमारी टीम वहीं जवाब देगी।",
 "ज़रूर। मैं आपकी बात हमारी टीम तक पहुँचाती हूँ। कृपया अपना बुकिंग नंबर बताइए।",
 "जी हाँ, मैं एक एआई हूँ। मेरा चेहरा और आवाज़ कंप्यूटर से बने हैं। अगर मैं मदद न कर पाऊँ, तो हमारी टीम करेगी।",
 "बहुत बढ़िया! मुझे खुशी है कि आपकी समस्या हल हो गई।",
 "आपका बहुत-बहुत धन्यवाद! क्या मैं आपकी और कोई मदद कर सकती हूँ?",
 "मुझे सच में खेद है। चलिए, इसे साथ मिलकर ठीक करते हैं।",
]
jobs = []
for lang, (hello, refund) in L.items():
    lines = [hello, refund] + (HINDI if lang == 'hi' else [])
    jobs += [{'id': '%s-%02d' % (lang, i + 1), 'lang': lang, 'say': t, 'video': lang == 'hi' or i == 0, 'file': 'test/%s-%02d.mp4' % (lang, i + 1)} for i, t in enumerate(lines)]
en = [c for c in json.load(open(os.path.join(HERE, '..', 'support', 'clips.json'))) if 'audio support will assist' in c['key']][0]
jobs.append({'id': en['id'], 'lang': 'en', 'say': en['say'], 'video': True, 'file': 'support/%s.mp4' % en['id']})

code = [''.join(c['source']) for c in BASE['cells'] if c['cell_type'] == 'code']
get = lambda k: next(c for c in code if k in c)
def swap(s, a, b):
    assert s.count(a) == 1, a
    return s.replace(a, b)
VOICES = r'''%%writefile /content/voices.py
# 5. Her voice in every language, checked by listening back
import json, os, re, unicodedata, difflib, gc, warnings, numpy as np, soundfile as sf, librosa, torch
warnings.filterwarnings('ignore')
W = '/content/hannah_clips'
jobs = [j for j in json.load(open('/content/jobs.json')) if j['lang'] != 'en']
NAMES = {'hi':'hindi','ar':'arabic','es':'spanish','fr':'french','de':'german','it':'italian','pt':'portuguese','ru':'russian','zh':'chinese','ja':'japanese','ko':'korean','tr':'turkish','nl':'dutch','pl':'polish','sv':'swedish','no':'norwegian','da':'danish','fi':'finnish','el':'greek','he':'hebrew','ms':'malay','sw':'swahili'}
from transformers import WhisperForConditionalGeneration, WhisperProcessor
proc = WhisperProcessor.from_pretrained('openai/whisper-large-v3')
ears = WhisperForConditionalGeneration.from_pretrained('openai/whisper-large-v3', dtype=torch.float16).to('cuda').eval()
def hear(wav, sr, lang):
    a = librosa.resample(wav, orig_sr=sr, target_sr=16000)
    f = proc(a, sampling_rate=16000, return_tensors='pt').input_features.to('cuda', torch.float16)
    with torch.inference_mode(): ids = ears.generate(f, language=NAMES[lang], task='transcribe', max_new_tokens=220)
    return proc.batch_decode(ids, skip_special_tokens=True)[0].strip()
def flat(t):
    t = unicodedata.normalize('NFKD', t.lower())
    return ''.join(c for c in t if c.isalnum() or unicodedata.category(c) == 'Mc')
def close(a, b): return difflib.SequenceMatcher(None, flat(a), flat(b), autojunk=False).ratio()
def pitch(wav, sr):
    f0 = librosa.yin(wav.astype(np.float32), fmin=70, fmax=420, sr=sr); r = librosa.feature.rms(y=wav, frame_length=2048, hop_length=512)[0][:len(f0)]
    f0 = f0[:len(r)]; keep = f0[r > r.max() * 0.25]
    return float(np.median(keep)) if len(keep) else 0.0
def tidy(wav, sr):
    wav, _ = librosa.effects.trim(wav, top_db=38)
    wav = wav * min(4.0, 0.057 / max(1e-4, float(np.sqrt(np.mean(wav ** 2)))))     # as loud as her English videos
    wav = np.clip(wav, -0.95, 0.95); pad = np.zeros(int(sr * 0.35), dtype=np.float32)
    return np.concatenate([pad, wav.astype(np.float32), pad])
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
tts = ChatterboxMultilingualTTS.from_pretrained(device='cuda', t3_model='v3')
tts.prepare_conditionals('/content/her_voice.wav', exaggeration=0.5)
print('VOICE TOOLS OK', flush=True)
report = []
for n, j in enumerate(jobs):
    best = None; words = len(j['say'])
    # cfg 0 keeps the English accent out; the later tries follow the text more strictly
    for k, (cfg, temp) in enumerate([(0.0, 0.7), (0.3, 0.7), (0.5, 0.6), (0.0, 0.5), (0.5, 0.8)]):
        try:
            torch.manual_seed(1000 * n + k)
            wav = tts.generate(j['say'], language_id=j['lang'], cfg_weight=cfg, temperature=temp).squeeze(0).float().cpu().numpy()
            heard = hear(wav, tts.sr, j['lang']); c = close(heard, j['say']); hz = pitch(wav, tts.sr)
            score = c - (0.3 if hz < 150 else 0)          # a man's pitch never wins
            if best is None or score > best['score']: best = dict(score=score, match=round(c, 3), hz=round(hz), heard=heard, wav=wav, cfg=cfg, tries=k + 1)
            if c >= 0.94 and hz >= 150: break
        except Exception as e:
            print('VOICE FAILED', j['id'], repr(e)[:200], flush=True)
    if not best: report.append(dict(id=j['id'], lang=j['lang'], say=j['say'], match=0, failed=True)); continue
    out = tidy(best.pop('wav'), tts.sr); sf.write('%s/wav/%s.wav' % (W, j['id']), out, tts.sr)
    report.append(dict(id=j['id'], lang=j['lang'], say=j['say'], secs=round(len(out) / tts.sr, 1), **best))
    json.dump(report, open(W + '/report.json', 'w'), ensure_ascii=False, indent=1)
    print('voices %d/%d %s match %.2f, %d Hz' % (n + 1, len(jobs), j['id'], best['match'], best['hz']), flush=True)
json.dump(report, open(W + '/report.json', 'w'), ensure_ascii=False, indent=1)
print('VOICES OK', len([r for r in report if r['match'] >= 0.85]), 'of', len(jobs), 'clear')
'''
SAMPLE = r'''%%writefile /content/english.py
# 4b. Her own English voice (Kokoro af_bella): the sample to copy, and the English line
import json, numpy as np, soundfile as sf
from kokoro import KPipeline
k = KPipeline(lang_code='a')
def say(t, path, pad=0.35):
    a = np.concatenate([np.asarray(x) for _, _, x in k(t, voice='af_bella', speed=0.95)]); p = np.zeros(int(24000 * pad), dtype=np.float32)
    sf.write(path, np.concatenate([p, a, p]), 24000)
say("Hello, and welcome to TripGalileo. I'm Hannah, and I'm so happy to help you today. Tell me where you would like to go, and we will plan it together, step by step.", '/content/her_voice.wav', 0.05)
for j in json.load(open('/content/jobs.json')):
    if j['lang'] == 'en': say(j['say'], '/content/hannah_clips/wav/%s.wav' % j['id'])
print('HER VOICE OK')
'''
BACKUP = r'''%%writefile /content/backup.py
# 5b. A line the main voice could not say clearly: Kokoro's own woman's voice for that language, where it has one
import json, os, numpy as np, soundfile as sf
W = '/content/hannah_clips'
V = {'hi': ('h', 'hf_alpha'), 'es': ('e', 'ef_dora'), 'fr': ('f', 'ff_siwis'), 'it': ('i', 'if_sara'), 'pt': ('p', 'pf_dora')}
jobs = {j['id']: j for j in json.load(open('/content/jobs.json'))}
path = W + '/report.json'; report = json.load(open(path)) if os.path.exists(path) else []
seen = {r['id']: r for r in report}
from kokoro import KPipeline
pipes = {}
for i, j in jobs.items():
    r = seen.get(i)
    if j['lang'] not in V or (r and r['match'] >= 0.8 and i != 'hi-02'): continue
    try:
        code, voice = V[j['lang']]; pipes.setdefault(code, None); pipes[code] = pipes[code] or KPipeline(lang_code=code)
        a = np.concatenate([np.asarray(x) for _, _, x in pipes[code](j['say'], voice=voice, speed=0.95)]); p = np.zeros(8400, dtype=np.float32)
        # Hindi line 2 is kept in both voices, to compare them
        sf.write('%s/wav/%s%s.wav' % (W, i, '-other-voice' if r and r['match'] >= 0.8 else ''), np.concatenate([p, a, p]), 24000)
        if r and r['match'] < 0.8: r['backup'] = voice
        print('backup voice', i, flush=True)
    except Exception as e: print('BACKUP FAILED', i, repr(e)[:150], flush=True)
json.dump(report, open(path, 'w'), ensure_ascii=False, indent=1); print('BACKUP OK')
'''
INSTALL2 = '''# 2c. The voice tool and the listener, in their own clean Python 3.11 (5 to 8 minutes)
!uv venv -q --clear --seed --python 3.11 /content/voice
!uv pip install -q --python /content/voice/bin/python "setuptools<81" "resemble-perth @ git+https://github.com/resemble-ai/Perth.git@%s" "chatterbox-tts @ git+https://github.com/resemble-ai/chatterbox.git@%s" soundfile accelerate
!/content/voice/bin/python -c "import torch, transformers, perth; from chatterbox.mtl_tts import ChatterboxMultilingualTTS; assert perth.PerthImplicitWatermarker; print('GPU for the voice:', torch.cuda.is_available()); print('VOICE INSTALL OK')" 2>&1 | tail -3
''' % (PERTH, CHATTERBOX)
ZIP = r'''# 8. Everything in one zip: the videos, every voice as sound, and the report
import json, os, zipfile, glob
jobs = json.load(open('/content/jobs.json')); done = [j for j in jobs if os.path.exists(W + '/web/' + j['file'])]
rep = json.load(open(W + '/report.json')) if os.path.exists(W + '/report.json') else []
os.makedirs('/kaggle/working', exist_ok=True)
with zipfile.ZipFile('/kaggle/working/hannah_languages_test.zip', 'w', zipfile.ZIP_STORED) as z:
    for j in done: z.write(W + '/web/' + j['file'], j['file'])
    for f in glob.glob(W + '/wav/*.wav'): z.write(f, 'sound/' + os.path.basename(f))
    if rep: z.write(W + '/report.json', 'report.json')
for r in rep: print(r['id'], 'match', r['match'], 'pitch', r.get('hz'), 'backup ' + r['backup'] if r.get('backup') else '')
print(len(done), 'of', len([j for j in jobs if j['video']]), 'videos,', len(rep), 'voices. ALL DONE: download hannah_languages_test.zip from Output')
'''
videos = swap(get('%%writefile /content/videos.py'), "jobs = json.load(open('/content/jobs.json'))", "jobs = [j for j in json.load(open('/content/jobs.json')) if j['video']]")
cells = [('markdown', "# Hannah in every language: the test\n\nHer own voice in **22 languages**, checked by listening back, and %d short videos: 10 in Hindi, one welcome in every other language, and one English line. Nothing to upload. Roughly **1 to 1.5 hours**.\n\n1. On the right: **Accelerator → GPU T4 x2**, **Internet → On**\n2. **Save Version → Save & Run All (Commit) → Save**. You can close the tab.\n3. When it says Successful: **Output → hannah_languages_test.zip** → download, and tell Claude.\n" % sum(j['video'] for j in jobs)),
 ('code', get('nvidia-smi').replace('Runtime → Change runtime type → T4 GPU.', 'Session options → Accelerator → GPU T4 x2.')),
 ('code', get("os.makedirs('/content'").replace("'web/support'", "'web/support', 'web/test'")), ('code', get('uv venv')), ('code', INSTALL2), ('code', get('hannah.jpg\', \'wb\'')),
 ('code', "# 4. What she will say\nimport json\nJOBS = json.loads(r'''" + json.dumps(jobs, ensure_ascii=False) + "''')\njson.dump(JOBS, open('/content/jobs.json', 'w'), ensure_ascii=False)\nprint(len(JOBS), 'lines in', len({j['lang'] for j in JOBS}), 'languages')\n"),
 ('code', SAMPLE), ('code', "!/content/venv/bin/python -u /content/english.py 2>&1 | grep --line-buffered -E 'OK|Error'\n"),
 ('code', VOICES), ('code', "!cd /content && /content/voice/bin/python -u /content/voices.py 2>&1 | grep --line-buffered -E 'voices|OK|FAILED|Error'\n"),
 ('code', BACKUP), ('code', "!/content/venv/bin/python -u /content/backup.py 2>&1 | grep --line-buffered -E 'backup|OK|FAILED|Error'\n"),
 ('code', videos), ('code', get('/content/venv/bin/python -u /content/videos.py')), ('code', ZIP)]
nb = {k: v for k, v in BASE.items() if k != 'cells'}
nb['cells'] = [dict({'cell_type': t, 'metadata': {}, 'source': s.splitlines(keepends=True)}, **({'outputs': [], 'execution_count': None} if t == 'code' else {})) for t, s in cells]
json.dump(nb, open(OUT, 'w'), ensure_ascii=False, indent=1)
print(len(jobs), 'lines,', sum(j['video'] for j in jobs), 'videos ->', OUT)
