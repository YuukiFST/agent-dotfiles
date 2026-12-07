# Agent bootstrap — reaching config parity

This repo is the **canonical source** of the user's harness configuration.
Asked to "sync", "set up", or "reach parity", you make the machine you run on match this repo for the harnesses in its row below.

`GLOBAL.md`, `CODING_STANDARDS.md` and `PROMPT_ENGINEERING.md` at the repo root are **payloads** (the user's global instructions, copied into harness config dirs by the scripts), not instructions for working on this repo.
This file is; the root `CLAUDE.md` only imports it, because by default Claude Code skips `AGENTS.md` when a `CLAUDE.md` or `CLAUDE.local.md` sits in the working directory or above.

**Orient with `bin/agent-cli` first:** it runs the CI jobs locally (`check`), compares the repo with the live dirs (`drift`), reports one skill's route, pins and sync state (`skill <name>`) and the git state a commit needs (`state`); reach for it before reading those files or composing those commands.

## Hard rules

- **Edit here, sync there:** config changes land in this repo; the live dirs (`~/.claude`, `~/.agents`, `~/.pi/agent`) change only through a sync script.
- **Seeds are machine-owned:** `settings.json` and pi's `defaultProvider`, `defaultModel` and `defaultThinkingLevel` are written on first install only, so an edit to them here reaches no machine that already synced.
- **Commits and pushes follow `rules/git.md`** (hooks in `git-hooks/`).
- **No eval, no ship:** a change to a skill or playbook (new rules, a diet, a description) is pushed only with a before/after eval showing no quality loss: `skills/skill-diet/references/eval.md` for a model-invoked skill, `skills/yuu-mode/playbooks/eval.md` for a user-invoked skill or a playbook.
  The eval runs on `claude-haiku-5-5` with each prompt naming the skill: Haiku seldom loads a skill on its own, so an unnamed prompt measures the description instead of the body.
  Until then it stays on a local branch, and a change no eval setup covers (a description's triggering) stays there too, unless the user waives the eval for that change.
  The commit message carries the pass rates per version.
- **Sensitive paths** for `interrogate` in this repo: `AGENTS.md`, `CLAUDE.md`, `GLOBAL.md` and `rules/` (instructions every session loads), `skills/interrogate/` and `skills/git-workflow/` (the review and merge gate), `hooks/`, `mods/`, `git-hooks/`, `scripts/` and `.github/workflows/` (code run on every machine or in CI), `settings.json` (Claude Code permissions and hooks), `pi/cloak.json` (secret masking), `pi/extensions/`, `rtk/config.toml` and `herdr-app/` (live harness config).

## Machines

| Machine | Harnesses in use | Sync command |
|---------|------------------|--------------|
| Windows, work PC | Claude Code, pi, OpenCode, herdr-app | `pwsh -File scripts/sync-config.ps1 all`, then `herdr-app` by name |
| Windows, home PC | pi, OpenCode | `pwsh -File scripts/sync-config.ps1 all` |
| NixOS, home PC | pi, OpenCode | `bash scripts/sync-config.sh pi` **and** `bash scripts/sync-config.sh opencode` |

**Cursor** runs on no machine: skip it when syncing, and keep `scripts/setup-cursor.sh` and the Cursor notes in place.

## Steps

1. **Find the row.** Match OS and machine to a row above.
   Done when you hold its harness list; a harness outside the row stays unsynced, since an extra one grows a config dir nobody keeps current.
2. **Install or sync.** A harness in the row not yet set up, or missing a tool (rtk, gh-axi, chrome-devtools-axi, agent-browser, browser-use, and in OpenCode the ponytail-subagent and goal plugins), gets its setup script from `README.md` § Already cloned (idempotent, also the updater); otherwise run the row's sync command.
   `all` exists only in `sync-config.ps1`; `sync-config.sh` takes one harness per run.
   The scripts copy the working tree of their own checkout, uncommitted files included, so a checkout on another branch installs that branch: run the sync from a tree at `origin/main`, or tell the user to.
   Done when every command exits 0 and ends with `Config synced (...)`.
3. **Fetch the design references** when `~/.claude/ui-refs/` is missing (first sync) or a refresh is asked for: `bash skills/ui-polish/update-refs.sh`.
   Sync never runs it, and the clones sit outside every skills dir on purpose so none of their frontmatter reaches a session.
   Done when `~/.claude/ui-refs/` lists the cloned repos and the script printed no `UNROUTED` or `MISSING` line; each such line is fixed here in `skills/ui-polish/` (a route in `SKILL.md`, a **Not routed** entry in `not-routed.md`, a repointed path or section citation, or a local term defined) and the script rerun.
4. **Verify.** Done when every check passes, or each failure is traced to a missing prerequisite and reported.
   Run checks 1 and 2 plus the checks for the row's harnesses and report each by number with its result; `drift` or a hand diff answers check 1 alone, and a check not run leaves the sync reported as unverified.
   1. `bin/agent-cli drift` prints `summary: 0 drift`: rules, payload files, git hooks and every `skills/<name>/` match their live copies byte for byte, the global `core.hooksPath` points at `~/.claude/git-hooks`, and no `REMOVED.txt` skill is still live.
   2. `browser-use --version` and `agent-browser --version` print a version, and `chrome-devtools-axi open https://example.com && chrome-devtools-axi snapshot` returns a page snapshot.
      A snapshot failure means Chrome is missing, not that the repo drifted.
      browser-use reaches the user's Chrome only after a one-time tick at `chrome://inspect/#remote-debugging` and an Allow click; until then a call ends `permission-blocked`, while `browser-use --doctor` checks the install, daemon and browser.
   3. pi only: `pi --version` exits 0, and `show-shot <any png>` renders in the terminal.
   4. OpenCode only: `node scripts/opencode-plugins.mjs wait` exits 0 and prints `ponytail-subagent` and `local.goal-mode.server`, and `~/.config/opencode/cli.json` lists the goal plugin.
      One `opencode plugin list` proves nothing: a directory the server has not loaded yet answers with only the goal plugin, ID `-`, so that script polls, with a limit, until the answer settles.

## What no check catches

A check fails on the rest (`bin/agent-cli check`): the skill frontmatter marker pair, yuu-mode routes, links, `REMOVED.txt` and `UPSTREAMS.tsv` rows, file length, and the sync scripts' behavior.

- **A vendored or adapted skill, hook or plugin gets a row in `skills/UPSTREAMS.tsv`,** pinned at the upstream commit it was taken from; the file's header says how to refresh one.
- **`mods/` is copied over, never mirrored:** a file deleted from a repo mod stays on synced machines until removed by hand.
- **`herdr-app/` holds only the Windows work PC setup,** and employer-specific mods stay out because this repo is public.
- **Assume CRLF on a Windows checkout:** `.gitattributes` pins LF only for `*.sh`, `bin/*` and `git-hooks/*`, so make multi-line edits with Edit, never an LF-anchored script, and compare files by blob hash (`git hash-object`).
- **Git Bash rewrites slash-leading arguments:** `/goal off` reaches a native CLI as `C:/Program Files/Git/goal off`, which can pass a test falsely, so send such arguments from PowerShell or with `MSYS_NO_PATHCONV=1`.
