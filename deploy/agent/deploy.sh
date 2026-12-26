#!/bin/bash
# TripGalileo website deploy agent (see agent.py and deploy/README.md in the website repository).
#   deploy.sh cron | hook [sha] | manual [force] | rollback | status
export PATH=/usr/local/bin:/usr/bin:/bin
umask 022
cd "$(dirname "$0")" || exit 1
# Hostinger removed /usr/bin/python3 (2026-12-26): take the first Python 3.8+ there is
for py in /usr/bin/python3 /opt/alt/python311/bin/python3 /opt/alt/python3[0-9]*/bin/python3; do
  if [ -x "$py" ] && "$py" -I -c 'import sys, ssl, json; sys.exit(sys.version_info < (3, 8))' 2>/dev/null; then
    exec "$py" -I agent.py "$@"
  fi
done
echo "$(date -u +%FT%TZ) no Python 3.8+ on this server: nothing was deployed" >&2
exit 1
