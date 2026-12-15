/**
 * Run by `npm install` (package.json "prepare"): points this repository's Git at the TripGalileo hooks
 * folder, so pulls, branch switches, commits and pushes can be reported to the Developer Portal once the
 * developer has connected their computer (see track.mjs). Does nothing outside a Git checkout (servers),
 * and leaves alone a repository that already uses another hooks folder.
 */
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
try {
  const top = git('rev-parse', '--show-toplevel');
  const dir = path.relative(top, __dirname).split(path.sep).join('/');
  let current = '';
  try {
    current = git('config', '--get', 'core.hooksPath');
  } catch {
    /* not set */
  }
  if (!current) git('config', 'core.hooksPath', dir);
} catch {
  /* not a Git checkout, or no Git: nothing to do */
}
