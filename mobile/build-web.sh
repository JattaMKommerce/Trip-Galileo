#!/bin/bash
# Builds the website for the app (API calls and Hannah's videos go to the live site) into mobile/www.
# Hannah's video clips (140 MB) stay on tripgalileo.com and stream from there.
set -euo pipefail
cd "$(dirname "$0")/.."
VITE_API_ORIGIN=https://tripgalileo.com VITE_CRM_ENABLED=1 npx vite build --outDir mobile/www --emptyOutDir
# Hannah's videos (154 MB) and the business intro film are for the business page only, and the APK
# download is for the website: none of them go in the app
rm -rf mobile/www/hannah/video mobile/www/hannah-ai/video mobile/www/videos mobile/www/api mobile/www/.htaccess mobile/www/download mobile/www/images/app
echo "app web build: $(du -sh mobile/www | cut -f1)"
