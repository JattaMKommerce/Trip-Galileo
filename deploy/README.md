# Website deploys (tripgalileo.com on Hostinger)

Every push to `main` runs the **Deploy to Hostinger** workflow (`.github/workflows/deploy.yml`).
Since 2026-12-23 GitHub **never connects to the server**. The server fetches each build itself and
checks it.

```
GitHub Actions                                   Hostinger (u605028047)
--------------                                   ----------------------
build, type check, PHP lint
test the agent (deploy/test)
pack: app + public archives, manifest
publish on release "deploy-store"   <-- HTTPS --  ~/tg-deploy/agent/deploy.sh
POST /api/deploy-hook.php           ---------->     (also every 5 min by cron)
                                                    download + checksum every file
                                                    check the live site (baseline)
                                                    apply: assets, files, index.html last
                                                    check disk + live site again
                                                    failed? -> roll back by itself
                                                    CRM additions (crm-steps.json)
wait for /deploy-status.json = live <-- HTTPS --   write /deploy-status.json
check the site from outside
```

## Why

The old workflow uploaded with SSH/rsync from GitHub's runners. On 2026-12-23 three runs out of five
hung at "Could not reach Hostinger over SSH after 8 tries" (about 23 minutes of connection time-outs).
At the same time, runs on other runners worked and SSH from the office worked. Hostinger silently
drops SSH (port 65002) from part of GitHub's ever-changing runner addresses. That cannot be
allow-listed, and retrying on the same runner does not help. HTTPS to tripgalileo.com and from the
server to github.com is not affected.

## Files

| File | Where it runs | What it does |
|---|---|---|
| `scripts/deploy/package.py` | GitHub | `app-<sha>-<build>.tar.gz` (index.html, assets, CRM scripts, this agent), `public-<hash>.tar.gz` (files copied from `public/`, uploaded only when they change), `manifest-*.json` (sha256 + size of every file), `pointer.json` |
| `scripts/deploy/publish.py` | GitHub | uploads them to the `deploy-store` release, pointer last; never publishes a commit older than the one already published; keeps 15 builds and 3 public archives |
| `scripts/deploy/trigger-and-wait.sh` | GitHub | calls the hook, waits up to 15 min for `deploy-status.json`, checks the site from outside, prints network checks when the site cannot be reached; if this runner gets no answer at all for 4 min (Hostinger blocks some GitHub addresses) the run ends with a warning, not a failure, because the server installs the published build at its own 5-minute check and rolls back by itself |
| `public/api/deploy-hook.php` | server (web) | POST only, no secret needed (all it can do is make the server look for a new build), at most once per 10 s; starts the agent in the background |
| `deploy/agent/agent.py` + `deploy.sh` | server | the deploy itself (below) |
| `deploy/agent/config.json` | server | site address, paths, the pages and endpoints checked before and after every deploy |
| `deploy/agent/crm-steps.json` | server | the CRM additions (scripts/crm) the old workflow installed, in the same order with the same arguments |
| `deploy/test/test_deploy.py` | GitHub + laptop | runs the real agent on a test copy: deploy, no-op, rollback drill, prune, broken archive, bad index.html, broken site rolled back by itself, rollback by hand, recovery after a cut-off update |

## What the agent guarantees

- **One deploy at a time** (file lock). A request that comes in during a deploy makes it look again
  when it finishes.
- **Nothing is changed unless the whole build is verified first**: every file's sha256 and size; no
  extra or missing files; every file index.html loads is in the build; PHP syntax of every PHP file
  (server PHP 8.3); the new agent compiles.
- **Safe order**: new build files first, then everything else, then `index.html` last. Each file is
  written to a temporary name and renamed, so no visitor ever gets half a file. Old build files that
  neither the new release nor the one before it uses are moved into the backup, never deleted. Pages
  opened before the update keep working. Nothing outside the build's own files is ever touched:
  `crm/`, `cab-api/`, `stay-api/`, the old PHP files and uploads stay as they are.
- **Journal + backup** (`~/tg-deploy/backups/<time>-<sha>/`): every replaced file is kept (hard
  link) and every new file is written down *before* the change. Any update can be undone, even one
  that a server restart cut off half-way (undone automatically on the next run).
- **Checks after the update**:
  - every file on disk matches the manifest;
  - the pages load the new build, and its entry files are served byte for byte;
  - every page or endpoint in `config.json` that answered correctly *before* the update still does
    (a minute of retries, for the Node apps waking up).

  If any check fails, the update is **rolled back by itself** and checked again.
- **CRM additions** run only when `scripts/crm` or `crm-steps.json` changed. They never fail the
  website deploy. If a changed CRM PHP file has a syntax error, or `/crm/` answers differently
  afterwards, every CRM code file is put back as it was.
- **Logs** in `~/tg-deploy/logs` (kept 30 days). The public `/deploy-status.json` holds the state,
  commit, messages and failed checks only: no paths, keys or secrets. No secret is used anywhere in a
  deploy.
- A build that was rolled back is not tried again by cron. Re-run the workflow, or push a fix.
  Download failures are retried (5 times at most).

## Install on the server (done 2026-12-23; only needed again on a new server)

From a machine with the SSH key (Hostinger SSH: hPanel → Advanced → SSH Access):

```sh
rsync -rz -e "ssh -p 65002" deploy/agent/ u605028047@HOST:tg-deploy/agent/
rsync -z  -e "ssh -p 65002" public/api/deploy-hook.php u605028047@HOST:domains/tripgalileo.com/public_html/api/
ssh -p 65002 u605028047@HOST 'chmod 755 tg-deploy/agent/deploy.sh && tg-deploy/agent/deploy.sh manual'
```

After a successful deploy, the agent updates itself from the build.

**hPanel → Advanced → Cron Jobs** (custom command, every 5 minutes):

```
/bin/bash /home/u605028047/tg-deploy/agent/deploy.sh cron
```

Without the cron job, deploys still work through the hook. With it, a build is also installed when
GitHub cannot reach the site.

## By hand (SSH)

```sh
~/tg-deploy/agent/deploy.sh status          # last deploy, as JSON
~/tg-deploy/agent/deploy.sh manual          # install the newest published build now
~/tg-deploy/agent/deploy.sh manual force    # also if it is live / older / failed before
~/tg-deploy/agent/deploy.sh rollback        # put the previous release back
TG_DEPLOY_DRILL=rollback ~/tg-deploy/agent/deploy.sh manual force   # rollback drill
tail -50 ~/tg-deploy/logs/deploy-$(date +%F).log
```
