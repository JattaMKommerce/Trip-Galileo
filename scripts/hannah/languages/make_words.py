"""
The written and checked texts of texts/<lang>.json for the call screen: public/hannah-ai/support-<lang>.json {English line: text}.
The voice says "the number is on your screen", so the number, email or code of the English line is added to the written one.

  python3 scripts/hannah/languages/make_words.py      (after answers.py or a text changed; then list the language in WRITTEN, SupportCall.tsx)
"""
import glob, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(HERE, '..', '..', '..', 'public', 'hannah-ai')
LINES = {c['id']: c['key'] for c in json.load(open(os.path.join(HERE, '..', 'support', 'clips.json'), encoding='utf8'))}
LINES['hello'] = 'Hello! This is TripGalileo audio support. How can I help you?'      # AUDIO_HELLO in SupportCall.tsx
BUTTONS = {'hi': {'Open the page': 'पेज खोलें', 'Solved': 'हल हो गया', 'I still need help': 'मुझे और मदद चाहिए', 'Send to our team': 'हमारी टीम को भेजें', 'Email us': 'ईमेल करें', 'None of these': 'इनमें से कोई नहीं', 'That solved it': 'हल हो गया'}}
for f in glob.glob(os.path.join(HERE, 'texts', '*.json')):
    lang = os.path.basename(f)[:-5]; text = json.load(open(f, encoding='utf8'))['text']; out = dict(BUTTONS.get(lang, {}))
    for i, en in LINES.items():
        if i not in text: print(lang, 'not written yet:', i); continue
        see = re.findall(r'\+91 \d{5} \d{5}|[\w.]+@[\w.]+\w|HELLO500', en)
        out[en] = text[i] + (' (' + ' · '.join(see) + ')' if see else '')
    p = os.path.join(PUB, 'support-%s.json' % lang); json.dump(out, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(lang, len(out), 'texts,', os.path.getsize(p) // 1024, 'KB,', sum('(' in v for v in out.values()), 'with a number, email or code')
