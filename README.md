# agent-dotfiles

`/yuu-mode <task>` sends any task to the skill or playbook in this repo that fits it, so you stop picking a skill by hand.
It runs in Claude Code and OpenCode, and in pi as `/skill:yuu-mode`.

```text
/yuu-mode the csv export drops its last row. repro first, then fix.
```

Each task's reply opens with the route it took (`route: playbooks/bug-fix.md`) and then works through that route's steps until the result is verified.
UI work goes to `ui-polish`, reviews to `interrogate`, diagrams to `show-me`; the full table is in [`skills/yuu-mode/SKILL.md`](skills/yuu-mode/SKILL.md).
Say "new task" to switch subjects mid-session.

## Install

The bootstrap needs `git` and `npm`. It clones the repo to `~/agent-dotfiles` and sets up each of Claude Code, pi and OpenCode found on PATH:

```powershell
# Windows
irm https://raw.githubusercontent.com/YuukiFST/agent-dotfiles/main/scripts/bootstrap.ps1 | iex
```

```bash
# Linux / macOS
curl -fsSL https://raw.githubusercontent.com/YuukiFST/agent-dotfiles/main/scripts/bootstrap.sh | bash
```

With none on PATH yet, name a target (`claude`, `pi`, `opencode` or `all`):

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/YuukiFST/agent-dotfiles/main/scripts/bootstrap.ps1))) -Target pi
```

```bash
curl -fsSL https://raw.githubusercontent.com/YuukiFST/agent-dotfiles/main/scripts/bootstrap.sh | bash -s -- pi
```

The install overwrites the global `CLAUDE.md`, mirrors `rules/` to `~/.claude/rules` (hand edits there are lost), writes `settings.json` only when it is absent, and in `opencode.json` removes only the retired `mcp.fff` key.
It also copies `git-hooks/` to `~/.claude/git-hooks` and points the global `core.hooksPath` there for every repo.
Restart the agent after install.

## Already cloned

From the clone, run the setup script for your harness. It is idempotent, so rerun it to update:

| Harness | Windows | Linux / macOS |
|---------|---------|---------------|
| Claude Code | `pwsh -File scripts/setup-claude.ps1` | `bash scripts/setup-claude.sh` |
| pi | `pwsh -File scripts/setup-pi.ps1` | `bash scripts/setup-pi.sh` |
| OpenCode | `pwsh -File scripts/setup-opencode.ps1` | `bash scripts/setup-opencode.sh` |
| Cursor | | `bash scripts/setup-cursor.sh` |
| herdr-app | `pwsh -File scripts/sync-config.ps1 herdr-app` | |

Each setup script installs or updates what its harness needs, such as rtk, the axi CLIs and browser-use, then syncs the config.
For config only, run `pwsh -File scripts/sync-config.ps1 all` (every harness on PATH, herdr-app excluded) or `bash scripts/sync-config.sh <harness>` (one per run).
Skills land in `~/.claude/skills` for Claude Code and in `~/.agents/skills` for OpenCode, pi and Cursor.
OpenCode also gets `~/.config/opencode/AGENTS.md` and the interrogate reviewer agents generated from `skills/interrogate/reviewers.md`.
Its setup script also installs the [ponytail-subagent](https://github.com/YuukiFST/ponytail-subagent) plugin, which Claude Code gets from `setup-claude`, plus the [goal-mode](https://github.com/prevalentWare/opencode-goal-plugin) plugin that adds `/goal`, persistent objectives and a goal sidebar to OpenCode.
Every skill is a `/name` command in OpenCode too, with no command file per skill.
Cursor keeps User Rules outside files, so paste `GLOBAL.md` into Customize > Rules > User Rules by hand after each edit.

## Syncing a machine

Make the machine match this repo for the harnesses in its row.

### Machines

| Machine | Harnesses in use | Sync command |
|---------|------------------|--------------|
| Windows, work PC | Claude Code, pi, OpenCode, herdr-app | `pwsh -File scripts/sync-config.ps1 all`, then `herdr-app` by name |
| Windows, home PC | pi, OpenCode | `pwsh -File scripts/sync-config.ps1 all` |
| NixOS, home PC | pi, OpenCode | `bash scripts/sync-config.sh pi` **and** `bash scripts/sync-config.sh opencode` |

**Cursor** runs on no machine: skip it when syncing, and keep `scripts/setup-cursor.sh` and the Cursor notes in place.

### Steps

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

## Layout

| Path | What |
|------|------|
| `skills/` | `yuu-mode` and the skills it loads, one folder each |
| `skills/UPSTREAMS.tsv` | Upstream source and reviewed commit of each vendored skill, checked weekly by `scripts/check-upstreams.sh` |
| `GLOBAL.md` | Global instructions, loaded every session |
| `CODING_STANDARDS.md` | Rules for editing a project, read when `GLOBAL.md` points to it |
| `PROMPT_ENGINEERING.md` | Prompt design, debugging, evals and maintenance, read when `rules/prompting.md` points to it |
| `rules/` | Git and prompting rules |
| `hooks/`, `git-hooks/` | Session hooks and the `commit-msg` and `pre-push` gates |
| `mods/` | Claude Code mods (function-hook plugins), copied to `~/.claude/mods`; `ponytail-notice` logs a line in the main thread when a subagent gets the Ponytail ruleset; `quiet-tools` hides tool rows and mid-turn narration and draws an animated campfire in place of the spinner, toggled by `/calm`; `skill-usage-log` writes one line per skill load to `~/.claude/skill-usage/<session>.jsonl` (model call or typed `/name`), and `/skill-usage [days]` counts them and lists the installed skills never loaded |
| `scripts/` | Install, sync and `git-safe-commit.sh` |
| `settings.json` | Claude Code seed, written only when absent |
| `pi/` | pi config |
| `herdr-app/` | herdr-app mods, layouts, keys, settings, performance gate and tests, copied to `~/.config/herdr-app`; employer-specific mods stay out of this public repo |
| `AGENTS.md` | Instructions for an agent working on this repo, imported by the root `CLAUDE.md` |
