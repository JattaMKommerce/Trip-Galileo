#!/bin/bash
# Builds the website for the app (API calls and Hannah's videos go to the live site) into mobile/www.
# Hannah's video clips (140 MB) stay on tripgalileo.com and stream from there.
set -euo pipefail
cd "$(dirname "$0")/.."
VITE_API_ORIGIN=https://tripgalileo.com VITE_CRM_ENABLED=1 npx vite build --outDir mobile/www --emptyOutDir
rm -rf mobile/www/hannah/video mobile/www/api mobile/www/.htaccess
echo "app web build: $(du -sh mobile/www | cut -f1)"
