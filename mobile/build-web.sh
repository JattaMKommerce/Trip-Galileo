#!/bin/bash
# The app (1.3 and later) opens the live https://tripgalileo.com (capacitor.config.json server.url), so
# every change pushed to the website reaches everyone's app at once, with no new install.
# The app itself only carries a fallback page and the "No internet" page (mobile/shell/), which has
# Galileo the dog (public/offline-dog.js) and the compass mark built in, as it cannot load anything.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp shell/index.html www/
python3 - <<'PY'
import re
html = open('shell/offline.html').read()
dog = open('../public/offline-dog.js').read()
mark = open('../public/images/brand/tripgalileo-mark.svg').read()
mark = re.sub(r'\s*\n\s*', '', mark)
html = html.replace('<!--TG-DOG-->', dog).replace('<!--TG-MARK-->', mark)
assert '<!--TG-' not in html
open('www/offline.html', 'w').write(html)
PY
echo "app shell: $(ls www | tr '\n' ' ')"
