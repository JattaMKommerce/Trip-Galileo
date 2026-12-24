#!/bin/bash
# GitHub Actions: ask tripgalileo.com to deploy the build just published (public/api/deploy-hook.php),
# wait until the server reports it live (deploy-status.json), then check the site from outside.
# Hostinger's firewall refuses some GitHub runner addresses (SSH and, since 2026-12-24, HTTPS too). The
# server does not need GitHub to reach it: its own 5-minute check (hPanel cron) installs every published
# build, checks it and rolls back by itself. So when this runner cannot reach the site at all, the run ends
# with a warning (watched=false in $GITHUB_OUTPUT), not a failure: no failure email, no new run that would
# cancel the next push's run. A real problem the server reports (refused, rolled back) still fails the run.
set -u
SITE=${SITE:-https://tripgalileo.com}
SHA=$GITHUB_SHA
BUILD="$GITHUB_RUN_ID.$GITHUB_RUN_ATTEMPT"
MANIFEST=$(ls deploy-out/manifest-*.json)
ENTRY=$(jq -r '.entry[0]' "$MANIFEST")
WAIT_SECONDS=${WAIT_SECONDS:-900}
# with no answer at all from the site for this long, this runner is blocked: stop watching
BLOCKED_SECONDS=${BLOCKED_SECONDS:-240}
TMP=$(mktemp -d)

say_output() { if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "$1" >> "$GITHUB_OUTPUT"; fi; }
summary() { if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then echo "$1" >> "$GITHUB_STEP_SUMMARY"; fi; }

# the runner is blocked: the build is published and the server installs it by itself
not_watched() {
  diagnose
  say_output watched=false
  echo "::warning::$SITE does not answer this GitHub runner (Hostinger's firewall). The build ${SHA:0:7} is published: the server installs it at its own 5-minute check, checks it and rolls back by itself on any problem. Live status: $SITE/deploy-status.json"
  summary "### Published, installed by the server"
  summary "tripgalileo.com does not answer this GitHub runner (Hostinger blocks some GitHub addresses), so this run could not watch the install."
  summary "The server installs build \`${SHA:0:7}\` at its own 5-minute check and rolls back by itself if anything fails. Live status: $SITE/deploy-status.json"
  exit 0
}

diagnose() {
  echo "::group::Network check: this GitHub runner -> ${SITE#https://}"
  echo "runner public address: $(curl -s --max-time 5 https://api.ipify.org || echo unknown)"
  getent hosts "${SITE#https://}" || echo "DNS lookup failed"
  curl -sS -o /dev/null --connect-timeout 15 --max-time 30 \
    -w 'HTTPS answer %{http_code}: connect %{time_connect}s, TLS %{time_appconnect}s, total %{time_total}s\n' \
    "$SITE/robots.txt" || echo "HTTPS: no answer"
  echo "::endgroup::"
}

hook() {
  local n code
  for n in 1 2 3 4 5 6; do
    code=$(curl -sS -o "$TMP/hook.json" -w '%{http_code}' --connect-timeout 15 --max-time 30 \
      -X POST --data "sha=$SHA" "$SITE/api/deploy-hook.php") || code=000
    case "$code" in
      202) echo "The server started the deploy."; return 0 ;;
      429) echo "The server was asked a moment ago and is already looking."; return 0 ;;
      503) echo "::error::The deploy agent is not installed on the server (deploy/README.md, 'Install on the server')."; exit 1 ;;
      *) echo "deploy hook answered ${code} (try $n of 6): $(head -c 200 "$TMP/hook.json" 2>/dev/null)"; sleep 15 ;;
    esac
  done
  return 1
}

# The pages, the API endpoints and the new build's entry file, as a visitor sees them
outside_check() {
  local n got bad path want code
  for n in 1 2 3 4 5 6; do
    got=$(curl -sS --max-time 30 "$SITE/?deploy-check=$(date +%s)" | grep -o 'assets/index-[^"]*\.js' | head -1 || true)
    code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 30 "$SITE/$ENTRY" || echo 000)
    if [ "$got" = "$ENTRY" ] && [ "$code" = 200 ]; then break; fi
    echo "outside check: the home page loads ${got:-nothing} ($ENTRY wanted, file answers $code); again in 10 s"
    sleep 10
  done
  if [ "$got" != "$ENTRY" ] || [ "$code" != 200 ]; then
    echo "::error::The server reports the build live, but visitors are still served ${got:-nothing} instead of $ENTRY."
    return 1
  fi
  echo "Visitors get the new build: $ENTRY"
  bad=0
  while IFS=$'\t' read -r path want head; do
    if [ "$head" = true ]; then
      code=$(curl -sS -o /dev/null -I -w '%{http_code}' --max-time 40 "$SITE$path" || echo 000)
    else
      code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 40 "$SITE$path" || echo 000)
    fi
    if [ "$code" = "$want" ]; then echo "  ok   $path ($code)"; else echo "::warning::$path answered $code (expected $want)"; bad=1; fi
  done < <(jq -r '.checks[] | [.path, (.status|tostring), ((.head // false)|tostring)] | @tsv' deploy/agent/config.json)
  [ "$bad" = 0 ] || echo "Some endpoints answered differently from outside (the server checked them itself before saying 'live')."
  return 0
}

hooked=''
if hook; then hooked=1; else
  echo "::warning::Could not reach $SITE/api/deploy-hook.php from this runner; waiting for the server's own 5-minute check instead."
  diagnose
fi

seen=''; last=''; retriggered=0
started=$(date +%s)
deadline=$(( started + WAIT_SECONDS ))
while [ "$(date +%s)" -lt "$deadline" ]; do
  if [ -z "$seen" ] && [ -z "$hooked" ] && [ $(( $(date +%s) - started )) -ge "$BLOCKED_SECONDS" ]; then not_watched; fi
  if curl -fsS --connect-timeout 15 --max-time 30 -o "$TMP/status.json" "$SITE/deploy-status.json?run=$GITHUB_RUN_ID-$(date +%s)" \
     && jq -e . "$TMP/status.json" > /dev/null 2>&1; then
    seen=1
    state=$(jq -r '.state // ""' "$TMP/status.json")
    ssha=$(jq -r '.sha // ""' "$TMP/status.json")
    sbuild=$(jq -r '.build // ""' "$TMP/status.json")
    msg=$(jq -r '.message // ""' "$TMP/status.json")
    now="$state ${ssha:0:7} $sbuild"
    if [ "$now" != "$last" ]; then echo "server: $state, ${ssha:0:7} build $sbuild: $msg"; last=$now; fi
    if [ "$ssha" = "$SHA" ] && [ "$sbuild" = "$BUILD" ]; then
      case "$state" in
        live)
          jq -r '.warnings[]? | "::warning::" + .' "$TMP/status.json"
          outside_check
          exit $? ;;
        failed)
          if [ "$(jq -r '.retry // false' "$TMP/status.json")" = true ] && [ "$retriggered" -lt 2 ]; then
            retriggered=$((retriggered + 1))
            echo "The server could not fetch the build (it can try again): asking once more ($retriggered of 2)"
            sleep 20; hook || true
          else
            echo "::error::Not deployed, the live site was not changed: $msg"
            jq -r '.problems[]? | "::error::" + .' "$TMP/status.json"
            exit 1
          fi ;;
        rolled_back|rollback_failed)
          echo "::error::$msg"
          jq -r '.problems[]? | "::error::" + .' "$TMP/status.json"
          exit 1 ;;
      esac
    fi
  else
    echo "could not read $SITE/deploy-status.json (will try again)"
  fi
  sleep 10
done

if [ -z "$seen" ]; then not_watched; fi
echo "::error::The server did not report build $BUILD as live within $((WAIT_SECONDS / 60)) minutes (last: $last). Its log: ~/tg-deploy/logs on the server."
exit 1
