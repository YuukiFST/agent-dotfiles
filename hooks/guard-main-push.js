#!/usr/bin/env node
// Claude Code PreToolUse hook (matcher Bash|PowerShell) behind rules/git.md section 3: a push
// that reaches main/master runs only when every push URL belongs to an owner in OWNERS.
// Feature-branch pushes pass on any repo. A push whose target cannot be read is denied with
// a way forward. Force-push and tags stay with the deny rules in settings.json.
// It reads command text, so a push hidden in a script file or an alias is not seen.

const { execFileSync } = require('child_process');
const os = require('os');
const path = require('path');

const OWNERS = ['YuukiFST'];
const OWN_URL = new RegExp(
  `^(?:https://(?:[^@/]+@)?github\\.com/|(?:ssh://)?git@github\\.com[:/])(?:${OWNERS.join('|')})/[^/]+/?$`, 'i');
const PROTECTED = /^(?:refs\/heads\/)?(?:main|master)$/i;
const DYNAMIC = /[$`*%]/;
const PRINTS_TEXT = new Set(['echo', 'printf', 'grep', 'rg', 'write-output', 'write-host']);
const SHELLS = /^(?:ba|z|da)?sh$|^pwsh$|^powershell$|^eval$/;
const GLOBAL_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env']);
const PUSH_WITH_VALUE = new Set(['-o', '--push-option', '--receive-pack', '--exec', '--repo']);

const program = (token) => token.split(/[\\/]/).pop().replace(/\.exe$/i, '').toLowerCase();

// Splits a command line into segments of tokens: quotes are honored, redirections dropped.
function segments(text, windowsPaths) {
  const all = [];
  let tokens = [];
  let token = null;
  const endToken = () => { if (token !== null) tokens.push(token); token = null; };
  const endSegment = () => { endToken(); if (tokens.length) all.push(tokens); tokens = []; };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === "'" || c === '"') {
      token ??= '';
      for (i += 1; i < text.length && text[i] !== c; i += 1) {
        if (c === '"' && !windowsPaths && text[i] === '\\' && /["\\$`\n]/.test(text[i + 1] ?? '')) i += 1;
        token += text[i];
      }
    } else if ((c === '\\' && !windowsPaths) || (c === '`' && windowsPaths)) {
      i += 1;
      if (text[i] === '\r') i += 1;
      if (text[i] !== '\n') token = (token ?? '') + (text[i] ?? '');
    } else if (c === '>' || c === '<') {
      if (/^\d+$/.test(token ?? '')) token = null;
      endToken();
      while (/[<>&]/.test(text[i + 1] ?? '')) i += 1;
      while (text[i + 1] === ' ') i += 1;
      while (i + 1 < text.length && /[^\s;&|()<>]/.test(text[i + 1])) i += 1;
    } else if (/[;&|()\n]/.test(c)) endSegment();
    else if (/\s/.test(c)) endToken();
    else token = (token ?? '') + c;
  }
  endSegment();
  return all;
}

function resolveDir(cwd, target) {
  if (cwd === null || !target || target === '-' || DYNAMIC.test(target.replace(/^\$(?:HOME|env:USERPROFILE)(?=$|[\\/])/i, '~'))) return null;
  let dir = target.replace(/^(?:~|\$HOME|\$env:USERPROFILE)(?=$|[\\/])/i, () => os.homedir());
  if (process.platform === 'win32') dir = dir.replace(/^\/([a-z])(?=\/|$)/i, '$1:/');
  return path.resolve(cwd, dir);
}

function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function parsePush(args) {
  const positional = [];
  const push = { remote: '', everything: false };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith('--repo=')) push.remote = arg.slice('--repo='.length);
    else if (PUSH_WITH_VALUE.has(arg)) { i += 1; if (arg === '--repo') push.remote = args[i] ?? ''; }
    else if (['--all', '--branches', '--mirror'].includes(arg)) push.everything = true;
    else if (!arg.startsWith('-')) positional.push(arg);
  }
  if (positional.length) push.remote = positional.shift();
  return { ...push, refspecs: positional };
}

function reachesProtected(push, remote, cwd, branch) {
  if (push.everything) return true;
  if (push.refspecs.length === 0) {
    const target = git(cwd, 'rev-parse', '--abbrev-ref', '@{push}').split('/').slice(1).join('/');
    return branch === null || PROTECTED.test(branch) || PROTECTED.test(target)
      || git(cwd, 'config', 'push.default') === 'matching' || git(cwd, 'config', '--get-all', `remote.${remote}.push`) !== '';
  }
  return push.refspecs.some((refspec) => {
    const spec = refspec.replace(/^\+/, '');
    const destination = spec.includes(':') ? spec.slice(spec.lastIndexOf(':') + 1) : spec;
    if (destination === '' || DYNAMIC.test(destination)) return true;
    if (destination === 'HEAD' || destination === '@') return branch === null || PROTECTED.test(branch);
    return PROTECTED.test(destination);
  });
}

const SEPARATELY = 'Run the push as its own command, from inside the repo, naming the remote and the branch literally.';

function checkPush(args, state) {
  const { cwd } = state;
  const push = parsePush(args);
  const namesOnlyFeatureBranches = push.refspecs.length > 0 && !reachesProtected(push, '', '.', null);
  if (namesOnlyFeatureBranches) return null;
  if (cwd === null || state.remoteChanged || !git(cwd, 'rev-parse', '--git-dir')) {
    return `cannot tell which repo this push reaches. ${SEPARATELY}`;
  }
  const current = git(cwd, 'symbolic-ref', '--short', '-q', 'HEAD');
  const branch = state.branchChanged ? null : current;
  const remote = push.remote || git(cwd, 'config', `branch.${current}.pushRemote`) || git(cwd, 'config', 'remote.pushDefault')
    || git(cwd, 'config', `branch.${current}.remote`) || 'origin';
  if (!reachesProtected(push, remote, cwd, branch)) return null;
  const isUrl = /:|^[./~]/.test(remote);
  const urls = isUrl ? [remote] : git(cwd, 'remote', 'get-url', '--push', '--all', remote).split(/\r?\n/).filter(Boolean);
  if (urls.length > 0 && urls.every((url) => OWN_URL.test(url))) return null;
  const where = urls.map((url) => url.replace(/\/\/[^@/]+@/, '//')).join(', ') || `remote "${remote}", which has no URL`;
  return `this push may reach main/master of ${where}, not a ${OWNERS.join('/')} repo. Push a feature branch and open a PR, or ask the user to run it.`;
}

function check(text, start, windowsPaths) {
  const state = { remoteChanged: false, branchChanged: false, ...start };
  for (const tokens of segments(text, windowsPaths)) {
    const first = program(tokens[0]);
    if (PRINTS_TEXT.has(first)) continue;
    if (['cd', 'pushd', 'set-location', 'sl'].includes(first)) {
      state.cwd = resolveDir(state.cwd, tokens.slice(1).find((t) => !/^-(?:-|P|L|Path|LiteralPath)$/i.test(t)) ?? '~');
      continue;
    }
    if (first === 'popd') { state.cwd = null; continue; }
    const shell = tokens.findIndex((t) => SHELLS.test(program(t)));
    const at = tokens.findIndex((t) => program(t) === 'git');
    if (shell !== -1 && (at === -1 || shell < at)) {
      for (const script of program(tokens[shell]) === 'eval' ? [tokens.slice(shell + 1).join(' ')] : tokens.slice(shell + 1)) {
        const reason = check(script, state, /^(?:pwsh|powershell)$/.test(program(tokens[shell])));
        if (reason) return reason;
      }
      if (program(tokens[shell]) !== 'eval') continue;
    }
    if (at === -1) continue;

    const local = { ...state };
    if (tokens.slice(0, at).some((t) => /^GIT_\w+=/.test(t))) local.remoteChanged = true;
    let i = at + 1;
    for (; i < tokens.length && tokens[i].startsWith('-'); i += 1) {
      const option = tokens[i];
      if (/^--(?:git-dir|work-tree|config-env)/.test(option)) local.remoteChanged = true;
      if (!GLOBAL_WITH_VALUE.has(option)) continue;
      i += 1;
      if (option === '-C') local.cwd = resolveDir(local.cwd, tokens[i]);
      if (option === '-c' && /^(?:remote|url|push|branch)\./i.test(tokens[i] ?? '')) local.remoteChanged = true;
    }
    const subcommand = tokens[i];
    if (subcommand === 'push') {
      const reason = checkPush(tokens.slice(i + 1), local);
      if (reason) return reason;
    }
    if (subcommand === 'checkout' || subcommand === 'switch' || (subcommand === 'branch' && /^-[mM]$/.test(tokens[i + 1] ?? ''))) state.branchChanged = true;
    if (subcommand === 'config' || (subcommand === 'remote' && /^(?:add|set-url|rename|rm|remove)$/.test(tokens[i + 1] ?? ''))) state.remoteChanged = true;
  }
  return null;
}

let raw = '';
process.stdin.on('data', (chunk) => { raw += chunk; });
process.stdin.on('end', () => {
  if (!/git/i.test(raw) || !/push/.test(raw)) return;
  let reason;
  try {
    const input = JSON.parse(raw);
    reason = check(String(input.tool_input?.command ?? ''), { cwd: input.cwd || process.cwd() }, input.tool_name === 'PowerShell');
  } catch (error) {
    reason = `the hook failed (${error.message}). ${SEPARATELY}`;
  }
  if (!reason) return;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `guard-main-push: ${reason}`,
    },
  }));
});
