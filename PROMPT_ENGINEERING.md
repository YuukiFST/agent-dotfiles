# PROMPT_ENGINEERING.md — Global

Prompt-engineering work: designing an agentic task, debugging a prompt, writing its evals, maintaining a prompt file or CLAUDE.md.
Reached from the pointer in `~/.claude/rules/prompting.md`; in Claude Code, `hooks/coding-standards-gate.js` also injects it before the first edit to a prompt file.

## Building an agentic task

- **Split by context, review once.** One agent keeps the task until its parts need different context; then divide by the context each part needs, with delegation available and optional, in place of fixed roles (generate → evaluate → repair).
  Tests and builds still run per unit; a model review pass runs once, on the finished work, against its completion criteria: send the specific failure back, recheck, and cap the retries.
  Anthropic reports that a reviewer on every tool call raised cost about 89% with no accuracy gain (a toy benchmark, 2026-12), so confirm with an eval in your own harness.
- **Effort first, then the other levers.** Work that comes back shallow gets a higher *effort* before a new instruction.
  When prompting stops improving the result, adjust the *model* (bigger/reasoning), *thinking* (adaptive/extended), or *harness* (give a tool, split the loop) — not just the prompt text.

## Debugging prompts

- **Extended thinking transcript:** read the model's reasoning to find where it went wrong. Bake the correct path into the prompt.
- **Iterate empirically:** identify the misunderstanding → add clarification → re-run → repeat.
- **Cite evidence:** every factual claim must reference its source (`file:line`, log line, session ID).

## Evaluations

The eval a prompt change owes depends on what the prompt is:

- **User-invoked skill or playbook:** the variant-against-baseline runs in `yuu-mode`'s `playbooks/eval.md`.
- **Model-invoked skill's content:** the before/after eval in `skill-diet`'s `references/eval.md`.
- **Product prompt** (an LLM call inside an app): test cases that ship with the change:
  1. Control case (happy path — must always pass)
  2. Edge cases (previously seen failures)
  3. Refusal case (model should say no)
  4. Escalation case (model should defer to human/tool)
  5. Calculation case (numeric precision)

## Maintenance (CLAUDE.md and long-lived prompts)

Remove on sight:
- Instructions patching old model limitations that no longer apply
- Content copy-pasted from websites (hero images, cookie references)
- Model described as a human ("you are a helpful assistant")
- Policy, data, and guidelines all in one blob — "Can I distinguish policy from data from guidelines at a glance?" If not, the model can't either.

Rules:
- Separate concerns: `## Output` = format policies, `## Working method` = decision rules, `## Architecture` = project data, `## Code rules` = hard constraints.
- **Version control for defensive rules.** Every "never X" or "always Y" needs a git commit explaining WHY. Re-check on every backward pass — model improvements may make the rule counterproductive.
- Staleness test: has every rule been relevant in the last 10 sessions? No → remove or move to a conditional sub-file. If an instruction is ignored 3 times in a row, it's either unclear or out of date.
- Use conditional pointers (`Read X before doing Y, otherwise skip`) for domain-specific rules.

### Two levels, opposite treatment

- **User level** (`~/.claude/CLAUDE.md`, `rules/` and the files they point to, the payload of this repo) is **handwritten**. It holds preferences you own; it changes rarely and no tool optimises it.
- **Project level** (a repo's own `CLAUDE.md` / `AGENTS.md`) is **trained**: give it a token budget, treat each list item or paragraph as one addressable unit, and update it from what the sessions actually did — not from the last time an agent annoyed you.

The backward pass on a project file: evidence comes from session transcripts with a verbatim quote per edit, never from recollection; batch before updating (a new rule needs ≥2 independent sessions); ~5 edits per pass, not a rewrite; at budget every addition names the removal or extraction that pays for it. Broad or safety-critical instructions stay in the file, narrow ones with a detectable trigger become a skill, narrow ones with no trigger are deletion candidates.

Run it with the `backpass` skill.
