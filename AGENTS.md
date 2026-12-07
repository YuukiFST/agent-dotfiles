# agent-dotfiles

This repo is the canonical source of the user's harness configuration; the live dirs (`~/.claude`, `~/.agents`, `~/.pi/agent`) change only through `scripts/sync-config.{sh,ps1}`.

`bin/agent-cli check` runs the CI jobs locally: run it before you commit.
Asked to sync, set up or reach parity: follow `README.md` § Syncing a machine.

- **No eval, no ship:** a change to a skill or playbook (new rules, a diet, a description) is pushed only with a before/after eval showing no quality loss: `skills/skill-diet/references/eval.md` for a model-invoked skill, `skills/yuu-mode/playbooks/eval.md` for a user-invoked skill or a playbook.
  The eval runs on `claude-haiku-5-5` with each prompt naming the skill: Haiku seldom loads a skill on its own, so an unnamed prompt measures the description instead of the body.
  Until then it stays on a local branch, and a change no eval setup covers (a description's triggering) stays there too, unless the user waives the eval for that change.
  The commit message carries the pass rates per version.
- **Sensitive paths** for `interrogate` in this repo: `AGENTS.md`, `CLAUDE.md`, `GLOBAL.md` and `rules/` (instructions every session loads), `skills/interrogate/` and `skills/git-workflow/` (the review and merge gate), `hooks/`, `mods/`, `git-hooks/`, `scripts/` and `.github/workflows/` (code run on every machine or in CI), `settings.json` (Claude Code permissions and hooks), `pi/cloak.json` (secret masking), `pi/extensions/`, `rtk/config.toml` and `herdr-app/` (live harness config).
