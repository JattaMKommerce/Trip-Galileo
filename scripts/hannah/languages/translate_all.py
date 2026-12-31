"""
Writes Hannah's answers in every language, on this Mac, before any voice is made (texts/<lang>.json).

  ~/.cache/tg-translate/v/bin/python scripts/hannah/languages/translate_all.py hi,fr,...

The Kaggle notebooks used to translate too, and on 2026-12-30 that wrote nonsense for hours. Here every sentence is checked
(right alphabet, sensible length, no repeating, numbers kept) and tried again; an answer that still fails is left out.
"""
import collections, json, os, re, sys, time, unicodedata
import ctranslate2, sentencepiece
HERE = os.path.dirname(os.path.abspath(__file__)); M = os.path.expanduser('~/.cache/tg-translate/m'); OUT = os.path.join(HERE, 'texts')
# the lines as make_indian.py put them in its notebook: numbers and addresses already turned into "on your screen"
NB = ''.join(json.load(open(os.path.join(HERE, 'hannah_indian_languages_kaggle.ipynb'), encoding='utf8'))['cells'][3]['source'])
LINES = {x['id']: x['en'] for x in json.loads(re.search(r"json\.loads\(r'''(.*?)'''\)", NB, re.S).group(1))}
assert len(LINES) == 161
SCRIPT = {'hi': 'DEVANAGARI', 'mr': 'DEVANAGARI', 'ne': 'DEVANAGARI', 'kn': 'KANNADA', 'te': 'TELUGU', 'ta': 'TAMIL', 'ml': 'MALAYALAM', 'bn': 'BENGALI', 'as': 'BENGALI', 'gu': 'GUJARATI', 'pa': 'GURMUKHI', 'ar': 'ARABIC', 'ru': 'CYRILLIC', 'zh': 'CJK', 'ja': ('HIRAGANA', 'KATAKANA', 'CJK'), 'ko': 'HANGUL', 'el': 'GREEK', 'he': 'HEBREW'}
def cut(t): return [x.strip() for x in re.split(r'(?<=[.!?])\s+', t) if x.strip()]
def bad(en, t, lang):
    letters = [c for c in t if c.isalpha()]
    if not letters: return 'empty'
    want = SCRIPT.get(lang, 'LATIN')
    if sum(unicodedata.name(c, '').startswith(want) for c in letters) < 0.55 * len(letters): return 'alphabet'
    r = len(t) / len(en); lo, hi = (0.12, 1.3) if lang in ('zh', 'ja', 'ko') else (0.4, 2.6)
    if len(en) > 15 and not lo <= r <= hi: return 'length %.1f' % r
    w = collections.Counter(t.lower().split())
    if w and w.most_common(1)[0][1] > max(4, 0.3 * sum(w.values())): return 'repeats'
    plain = ''.join(str(unicodedata.digit(c)) if c.isdigit() else c for c in t)
    if any(n not in re.sub(r'[,. \u00a0\u202f]', '', plain) for n in re.findall(r'\d+', en.replace(',', ''))): return 'number'
    return ''
if __name__ == '__main__':
    sp = sentencepiece.SentencePieceProcessor(model_file=M + '/spiece.model'); mt = ctranslate2.Translator(M, device='cpu', compute_type='int8', inter_threads=1, intra_threads=4)
    os.makedirs(OUT, exist_ok=True)
    def go(xs, lang, beam):
        r = mt.translate_batch([sp.encode('<2%s> %s' % (lang, x), out_type=str) + ['</s>'] for x in xs], beam_size=beam, max_decoding_length=220, no_repeat_ngram_size=6, batch_type='tokens', max_batch_size=1024)
        return [sp.decode(x.hypotheses[0]).strip() for x in r]
    every = sorted({s for t in LINES.values() for s in cut(t)}, key=len)
    for lang in sys.argv[1].split(','):
        path = os.path.join(OUT, lang + '.json')
        if os.path.exists(path): continue
        t0 = time.time(); done = dict(zip(every, go(every, lang, 2))); again = [s for s in every if bad(s, done[s], lang)]
        for s, t in zip(again, go(again, lang, 5) if again else []):
            if not bad(s, t, lang): done[s] = t
        left = {s: bad(s, done[s], lang) for s in every if bad(s, done[s], lang)}
        text = {i: ('' if lang in ('zh', 'ja') else ' ').join(done[s] for s in cut(t)) for i, t in LINES.items() if not any(s in left for s in cut(t))}
        json.dump(dict(text=text, left_out=left), open(path, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        print(lang, len(text), 'of', len(LINES), '| %d sentences retried, %d left out | %d s' % (len(again), len(left), time.time() - t0), flush=True)
