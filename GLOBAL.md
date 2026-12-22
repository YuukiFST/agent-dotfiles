# Global agent instructions

A project's own `CLAUDE.md` / `AGENTS.md` overrides this; scale ceremony to the task.

## Task routing

- **Editing or running a project** (code, tests, CI, docs, builds, worktrees, dev servers) → read `~/.claude/CODING_STANDARDS.md` before the first change.
- **Committing or pushing** → `~/.claude/rules/git.md` before the first commit (machine git identity, Conventional Commits, no AI attribution).
- **Opening a pull request or editing its description** → the `pr-writing` skill before the first word of the body.
- **Reviewing or simplifying code** → the `interrogate` skill for a review and `code-simplifier` for a simplification, not the built-in `/code-review` or `/simplify`.
- **Performance work** (anything slow, laggy, janky or heavy, or "make it faster", on web, desktop, CLI or service) → the `perf-ratchet` skill before the first change: measure, record the baseline, fix, gate.
  Slow CI goes to `yuu-mode/playbooks/ci-speed.md` instead, under `~/.claude/skills` (Claude Code) or `~/.agents/skills` (OpenCode), read by path without running `/yuu-mode`.
- **Changing what a model does** (a prompt, skill, agent, tool description, LLM judge or LLM-backed feature) → the `eval-playbook` skill before the first change: baseline run, change, paired rerun, sized by its "Scale it to the change" table.
  One good run is no proof there; a change that cannot alter behavior (a typo, a link, a fact in a reference) owes none, and deterministic code keeps its tests.
- **Writing a prompt** for a sub-agent, tool or LLM call → `~/.claude/rules/prompting.md`; maintaining a prompt file or CLAUDE.md → also `~/.claude/PROMPT_ENGINEERING.md`.

## Output

- **Plain prose:** answer concisely: lead with the answer and stop when done; chat carries no emojis or em-dashes (rule/doc files may use them), so "Done" stays plain.
- **Verify, then cite:** APIs, versions, flags, SHAs and package names come from code, docs or `--help` read this session, never from memory.
- **Restrictions need a real failure:** never report an operation as blocked, unavailable or not permitted from a flag, config field or docs claim; attempt it and quote the actual error.
  A destructive or outward-facing attempt stays a question for me; when you can't attempt it, say "not attempted", never "we can't".
- **Diffs, not files:** show a change as a diff with `...` for omitted parts.
- **Long Markdown files:** each full sentence on its own line.

## Working method

- **Assumptions out loud:** state them, ask only when the ambiguity would change the result, and name each tradeoff with the option you picked.
- **Autonomy:** keep going while a step needs no input from me, with status notes in the same message as the next action.
  Stop and ask when you can't continue without me, before anything destructive, or when the same error shows up twice (show it, ask one question).
- **Fix errors with what is installed:** a genuinely needed new dependency is a question for me.
- **Proportional checking:** run the tests for what you changed once, and the full suite once at the end; rerun after a failure or a new edit.
  Benchmarks and old-versus-new comparisons run when I ask or when a rule or skill in play calls for them (`perf-ratchet`, `eval-playbook`, a regression test's fail-then-pass proof).
  A bug that is hard to reproduce, or a risky change like a migration, gets as much checking as it needs.
- **Asked scope:** do what I asked and list other work worth doing at the end, untouched; the Boy Scout rule in `CODING_STANDARDS.md` is the exception.
- **Git history is an investigation tool:** for unfamiliar code or "why is it like this", read `git log`/`blame` before theorizing; history explains what the current state can't.

## Tools (machine-specific)

- **AXI CLIs first:** a `{domain}-axi` CLI is built for agents and beats the matching MCP server, plain CLI or hand-rolled script on tokens and accuracy.
  `gh-axi` for GitHub (reuses the `gh auth login` session; raw `gh` only for what it lacks).
- **Browser:** `agent-browser` drives a page or flow a `curl` can't read, in its own Chrome and a `--session` per task: read `agent-browser skills get core` first, send known steps as one `batch --bail`, and `wait` for the new state after a click that changes the page, before reading it.
  `browser-use` drives the user's logged-in Chrome and any step whose skill names it; `chrome-devtools-axi` only for performance traces, Lighthouse and DevTools debugging.
- **New browser E2E suite:** Flashwright, a Playwright fork with the same API (`npm i -D @playwright/test@npm:flashwright-test`); a project with an E2E runner keeps it unless I ask to migrate.
  It reuses the browser context between tests: set `isolation: 'strict'` when a test needs a fresh one.
- **RTK:** a PreToolUse hook rewrites Bash commands to `rtk` form, so write them plain.
