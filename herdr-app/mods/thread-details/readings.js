// What the details card reads about the shown thread: its checkout and pull request, its
// context, and the machine. Each reading is a plain object, null while unknown.

import { appHome, exec, home, readTextFile } from "herdr";

const SAMPLE_FILE = () => `${home()}/.config/herdr-app/data/claude-usage/system-sample.json`;
// Every Herdr window shares one machine reading; one this recent came from another window.
const SAMPLE_FRESH_MS = 4000;
const SAMPLE_STALE_MS = 30000;

const parse = (text) => {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null; // Being replaced: the next read gets it.
  }
};

// `git` without locks, so a look never wakes a watcher.
const git = (cwd, args) => exec("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", ...args], { cwd });

async function firstRef(cwd, refs) {
  for (const ref of refs) {
    const r = await git(cwd, ["rev-parse", "--verify", "--quiet", "--abbrev-ref", ref]);
    if (r.code === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

// { branch, isWorktree, dirtyFiles, base, added, removed } or null outside a repository. The
// changes count from where the branch left its base (origin's default branch, else its
// upstream) to the working tree, uncommitted edits included.
export async function readCheckout(cwd) {
  const status = await git(cwd, ["status", "--porcelain=v2", "--branch"]);
  if (status.code !== 0) return null;
  const lines = status.stdout.split(/\r?\n/);
  const head = lines.find((l) => l.startsWith("# branch.head "))?.slice(14) ?? null;
  const dirtyFiles = lines.filter((l) => /^[12u?] /.test(l)).length;
  const where = await git(cwd, ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"]);
  const [dir, common] = where.stdout.trim().split(/\r?\n/);
  const base = await firstRef(cwd, ["origin/HEAD", "@{upstream}"]);
  const fork = base ? await git(cwd, ["merge-base", "HEAD", base]) : null;
  const from = fork?.code === 0 ? fork.stdout.trim() : "HEAD";
  const diff = await git(cwd, ["diff", "--shortstat", from]);
  return {
    branch: head === "(detached)" ? null : head,
    isWorktree: Boolean(dir && common && dir !== common),
    dirtyFiles,
    base: fork?.code === 0 ? base : null,
    added: Number(/(\d+) insertion/.exec(diff.stdout)?.[1] ?? 0),
    removed: Number(/(\d+) deletion/.exec(diff.stdout)?.[1] ?? 0),
  };
}

// { number, title, state: "open" | "draft" | "closed" | "merged", url } of the branch's pull
// request, or null when it has none or gh cannot tell.
export async function readPullRequest(cwd) {
  const r = await exec("gh", ["pr", "view", "--json", "number,title,state,isDraft,url"], { cwd }).catch(() => null);
  const pr = r?.code === 0 ? parse(r.stdout) : null;
  if (!pr?.number) return null;
  const state = pr.isDraft ? "draft" : String(pr.state).toLowerCase();
  return { number: pr.number, title: pr.title, state, url: pr.url };
}

// ~/.claude/state/ctx/<terminal>.json, written by the statusline: { total, window, cap }.
export async function readContext(terminal) {
  if (!terminal || terminal.includes("/")) return null;
  const ctx = parse(await readTextFile(`${home()}/.claude/state/ctx/${terminal}.json`).catch(() => null));
  return ctx?.window > 0 ? { total: ctx.total ?? 0, window: ctx.window, cap: ctx.cap ?? 0 } : null;
}

// The agent a terminal runs, from what it reports (OSC 7501 `app`) or else its program's name:
// "claude", "opencode", or null for anything else.
export function providerOf(agent, program) {
  const name = `${agent?.app ?? ""} ${program?.name ?? ""}`.toLowerCase();
  if (name.includes("opencode")) return "opencode";
  if (name.includes("claude")) return "claude";
  return null;
}

// An OpenCode session has no plan limit, so it shows what it spent: opencode-sample.mjs (in
// agents-edited) writes the session's context like Claude Code's statusline does and the last
// 7 days' { tokens, cost, sessions, topModel } beside it.
export async function readOpenCode(terminal, title, cwd) {
  const script = `${appHome()}/mods/agents-edited/opencode-sample.mjs`;
  const args = terminal && title && cwd && !terminal.includes("/") ? [script, terminal, title, cwd] : [script, "--usage"];
  await exec("node", args).catch(() => null);
  const usage = parse(await readTextFile(`${home()}/.claude/state/ctx/opencode/usage.json`).catch(() => null));
  return usage?.at ? usage : null;
}

// The footer's machine reading: { cpu, usedBytes, totalBytes, diskFree, diskSize }. Taken here
// when no window has one recent enough.
export async function readMachine() {
  let sample = parse(await readTextFile(SAMPLE_FILE()).catch(() => null));
  if (!sample?.totalKb || Date.now() - sample.at > SAMPLE_FRESH_MS) {
    const r = await exec("node", [`${appHome()}/mods/claude-usage/system-sample.mjs`, SAMPLE_FILE()]).catch(() => null);
    sample = r?.code === 0 ? parse(r.stdout) : sample;
  }
  if (!sample?.totalKb || Date.now() - sample.at > SAMPLE_STALE_MS) return null;
  return {
    cpu: sample.cpu,
    usedBytes: (sample.totalKb - sample.freeKb) * 1024,
    totalBytes: sample.totalKb * 1024,
    diskFree: sample.diskFree,
    diskSize: sample.diskSize,
  };
}
