# agent-dotfiles

This repo is the canonical source of the user's harness configuration; the live dirs (`~/.claude`, `~/.agents`, `~/.pi/agent`) change only through `scripts/sync-config.{sh,ps1}`.

`bin/agent-cli check` runs the CI jobs locally: run it before you commit.
Asked to sync, set up or reach parity: follow `README.md` § Syncing a machine.

- **Eval what can move behavior:** a change to a skill or playbook that you judge can change how well an agent performs with it (a new or reworded rule, a diet, a description) is pushed only with a before/after eval showing no quality loss: `skills/skill-diet/references/eval.md` for a model-invoked skill, `skills/yuu-mode/playbooks/eval.md` for a user-invoked skill or a playbook.
  A change that cannot (a typo, a link, a fact added to a reference, a field in a report) ships without one, and its commit message says so.
  Every skill eval runs on `claude-sonnet-5-5` at `--effort low`, with each prompt naming the skill, so the run measures the body instead of the description.
  A change that needs an eval stays on a local branch until it has one, and so does a change no eval setup covers (a description's triggering), unless the user waives the eval for that change.
  The commit message carries the pass rates per version.
- **Sensitive paths** for `interrogate` in this repo: `AGENTS.md`, `CLAUDE.md`, `GLOBAL.md` and `rules/` (instructions every session loads), `skills/interrogate/` and `skills/git-workflow/` (the review and merge gate), `hooks/`, `mods/`, `git-hooks/`, `scripts/` and `.github/workflows/` (code run on every machine or in CI), `settings.json` (Claude Code permissions and hooks), `pi/cloak.json` (secret masking), `pi/extensions/`, `rtk/config.toml` and `herdr-app/` (live harness config).
