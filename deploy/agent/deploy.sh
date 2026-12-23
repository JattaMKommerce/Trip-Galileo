#!/bin/bash
# TripGalileo website deploy agent (see agent.py and deploy/README.md in the website repository).
#   deploy.sh cron | hook [sha] | manual [force] | rollback | status
export PATH=/usr/local/bin:/usr/bin:/bin
umask 022
cd "$(dirname "$0")" || exit 1
exec /usr/bin/python3 -I agent.py "$@"
