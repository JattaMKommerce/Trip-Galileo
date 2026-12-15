#!/usr/bin/env node
/**
 * TripGalileo Git tracking: tells the Developer Portal about pulls, branch switches, commits and pushes
 * on this computer (server/src/devportal/hooks.ts). Called by the hook files next to this one.
 *
 * - Does nothing until this computer is connected: the developer runs, once, the command the portal
 *   shows them (git config --global tripgalileo.token <code>).
 * - Never blocks or slows Git: it gathers the details, hands them to a background process, and exits 0
 *   whatever happens. No network, no message, no failure is ever shown.
 * - Sends only: the kind of event, repository and branch names, commit ids, messages, authors and the
 *   names of changed files. Never file contents.
 *
 * Settings (git config): tripgalileo.token, tripgalileo.url (default https://tripgalileo.com),
 * tripgalileo.off=true to pause.
 */
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const git = (...a) => {
  try {
    return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).trim();
  } catch {
    return '';
  }
};
const ZERO = /^0+$/;

async function send(file) {
  const { url, token, body } = JSON.parse(readFileSync(file, 'utf8'));
  unlinkSync(file);
  await fetch(`${url.replace(/\/+$/, '')}/dev-portal/hooks/git`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });
}

/** commits in a range, newest first, with their changed files */
function commits(range, max = 50) {
  const out = git('log', '--no-color', `--max-count=${max}`, '--format=%H%x1f%an%x1f%ae%x1f%aI%x1f%B%x1e', ...range);
  return out
    .split('\x1e')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => {
      const [sha, author, email, at, ...msg] = r.split('\x1f');
      const files = git('diff-tree', '--no-commit-id', '--name-status', '-r', '-M', '--root', sha)
        .split('\n')
        .filter(Boolean)
        .slice(0, 300)
        .map((l) => {
          const p = l.split('\t');
          return { s: p[0][0], f: p[p.length - 1] };
        });
      return { sha, author, email, at, message: msg.join('\x1f').trim().slice(0, 2000), files };
    });
}

function main() {
  const [hook, ...args] = process.argv.slice(2);
  if (hook === '--send') return send(args[0]).catch(() => {});
  if (git('config', '--get', 'tripgalileo.off') === 'true') return;
  const token = git('config', '--get', 'tripgalileo.token');
  if (!token) return;
  const url = git('config', '--get', 'tripgalileo.url') || 'https://tripgalileo.com';

  const remote = git('remote', 'get-url', 'origin');
  const top = git('rev-parse', '--show-toplevel');
  const repo = (remote.match(/[:/]([^/:]+\/[^/]+?)(\.git)?$/) || [])[1] || top.split(/[\\/]/).pop() || '';
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  const head = git('rev-parse', 'HEAD');
  const last = git('reflog', '-1', '--format=%gs'); // e.g. "pull: Fast-forward", "checkout: moving from a to b"
  const body = { repo, branch, head, gitName: git('config', 'user.name'), gitEmail: git('config', 'user.email') };

  if (hook === 'post-commit') Object.assign(body, { kind: 'commit', commits: commits(['-1', 'HEAD'], 1) });
  else if (hook === 'post-merge') Object.assign(body, { kind: /^pull\b/.test(last) ? 'pull' : 'merge', commits: commits(['ORIG_HEAD..HEAD']) });
  else if (hook === 'post-rewrite') {
    if (args[0] !== 'rebase') return; // amend: the post-commit already told
    Object.assign(body, { kind: /^pull\b/.test(last) ? 'pull' : 'rebase', commits: commits(['ORIG_HEAD..HEAD']) });
  } else if (hook === 'post-checkout') {
    const [prev, , flag] = args;
    if (flag !== '1' || !prev || ZERO.test(prev)) return; // a file checkout, or a fresh clone
    const m = /^checkout: moving from (.+) to (.+)$/.exec(last);
    if (m && m[1] === m[2]) return;
    Object.assign(body, { kind: 'checkout', from: m ? m[1] : prev.slice(0, 7) });
  } else if (hook === 'pre-push') {
    let input = '';
    try {
      input = readFileSync(0, 'utf8');
    } catch {
      /* none */
    }
    const list = [];
    let ref = '';
    for (const line of input.split('\n').filter(Boolean)) {
      const [localRef, localSha, remoteRef, remoteSha] = line.split(' ');
      if (!localSha || ZERO.test(localSha)) continue; // deleting a branch: GitHub reports that
      ref = (remoteRef || localRef || '').replace(/^refs\/heads\//, '');
      list.push(...commits(ZERO.test(remoteSha || '') ? [localSha, '--not', '--remotes'] : [`${remoteSha}..${localSha}`]));
    }
    Object.assign(body, { kind: 'local_push', branch: ref || branch, remote: args[0] || 'origin', commits: list.slice(0, 50) });
  } else return;

  const file = join(tmpdir(), `tg-track-${process.pid}-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify({ url, token, body }), { mode: 0o600 });
  spawn(process.execPath, [process.argv[1], '--send', file], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

try {
  await main();
} catch {
  /* never in Git's way */
}
process.exitCode = 0;
