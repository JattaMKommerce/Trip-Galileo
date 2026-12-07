#!/bin/bash
# The app (1.3 and later) opens the live https://tripgalileo.com (capacitor.config.json server.url), so
# every change pushed to the website reaches everyone's app at once, with no new install.
# The app itself only carries a fallback page and the "You're offline" page (mobile/shell/).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp shell/index.html shell/offline.html shell/icon.png www/
echo "app shell: $(ls www | tr '\n' ' ')"
