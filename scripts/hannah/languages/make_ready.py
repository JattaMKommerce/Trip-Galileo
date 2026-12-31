"""
The voice notebook for the languages whose text is already written and checked in texts/<lang>.json: nothing is translated
on Kaggle, and the run stops in minutes when the first five lines of a language are not clear.

  python3 scripts/hannah/languages/make_ready.py hi   ->  hannah_ready_hi_kaggle.ipynb   (result: hannah_indian_languages.zip, for install_all.py)
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import make_indian as I
LANGS = sys.argv[1].split(',')
TEXT = {l: json.load(open(os.path.join(HERE, 'texts', l + '.json'), encoding='utf8'))['text'] for l in LANGS}
assert all("'''" not in t and '\\' not in t for x in TEXT.values() for t in x.values())
DATA = "# 3. Every answer, already written in each language\nimport json, os\nos.makedirs('/content/out', exist_ok=True)\nTEXT = json.loads(r'''" + json.dumps(TEXT, ensure_ascii=False) + "''')\nLANGS = list(TEXT); LINES = list(max(TEXT.values(), key=len))\n" \
    "for l, t in TEXT.items(): json.dump(t, open('/content/out/%s.text.json' % l, 'w'), ensure_ascii=False)\njson.dump(dict(langs=LANGS, start=__import__('time').time()), open('/content/all.json', 'w'))\nprint({l: len(t) for l, t in TEXT.items()}, 'answers')\n"
GATE = """    text = json.load(open(src)); t0 = time.time()
    # five lines first: if they are not clear, nothing else is made
    first = [cut(t)[0] for t in list(text.values())[:5]]; clear = statistics.median(max(close(h, s) for h in (hear([x], lang)[0] for x in w)) for s, w in zip(first, zip(*[[x for x, _ in speak(first, lang, 0.6, 7 + k)] for k in range(2)])))
    print('voices %s FIRST TEST: %d%% clear (needs 60) %s' % (lang, round(clear * 100), 'OK' if clear >= 0.6 else 'FAILED, this language is stopped'), flush=True)
    if clear < 0.6: continue
"""
old = "    text = json.load(open(src)); t0 = time.time(); todo ="
assert I.VOICES.count(old) == 1
VOICES = I.VOICES.replace(old, GATE + "    todo =")
names = ', '.join(LANGS)
cells = [('markdown', f"# Hannah's answers, ready to speak: {names}\n\nThe text is already written and checked, so this only makes the voice. **Free, no key, nothing to upload.**\n\n1. On the right: **Accelerator → GPU T4 x2**, **Internet → On**\n2. **Save Version → Save & Run All (Commit) → Save**. Close the tab.\n3. When it says Successful: **Output → hannah_indian_languages.zip** → download, and tell Claude.\n"),
         ('code', I.M.first), ('code', I.INSTALL.replace('the voice, the translator and the listener', 'the voice and the listener')), ('code', DATA), ('code', VOICES), ('code', I.M.RUN % ('5. Speak and listen back', 'voices.py', I.M.CHECK % I.GET)), ('code', I.ZIP)]
nb = {k: v for k, v in I.nb.items() if k != 'cells'}
nb['cells'] = [dict({'cell_type': t, 'metadata': {}, 'source': s.splitlines(keepends=True)}, **({'outputs': [], 'execution_count': None} if t == 'code' else {})) for t, s in cells]
out = os.path.join(HERE, 'hannah_ready_%s_kaggle.ipynb' % '_'.join(LANGS))
json.dump(nb, open(out, 'w', encoding='utf8'), ensure_ascii=False, indent=1); print(out, os.path.getsize(out))
