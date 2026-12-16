#!/bin/bash
# The driver app opens the live https://tripgalileo.com/driver (capacitor.config.json server.url), so every
# change deployed to TripGalileo_Platform reaches drivers at once, with no new install. The app itself
# only carries a fallback page and the "No internet" page (shell/).
set -euo pipefail
cd "$(dirname "$0")"
rm -rf www && mkdir -p www
cp shell/index.html shell/offline.html www/
echo "driver app shell: $(ls www | tr '\n' ' ')"
