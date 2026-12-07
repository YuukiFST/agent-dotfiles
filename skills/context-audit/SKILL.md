---
name: context-audit
description: "Audit a repo's agent-facing text (AGENTS.md, CLAUDE.md, rules, skills, spec docs): turn what a tool can check into lints and tests, delete the prose, then run a blinded ablation that decides which remaining text earns its context window. Run as /context-audit."
disable-model-invocation: true
metadata:
  opencode/slash: "true"
  opencode/autoinvoke: "false"
---

# Context audit

Agent-facing text is a cost paid on every turn, so each line has to **earn** its place: a check a tool runs is free and never forgotten, and a line no run needs is weight.
The audit moves every rule to the cheapest place that enforces it, then measures what is left instead of arguing about it.

Work on a branch, one commit per step, and stop before pushing: the user reads the scorecard first.

## 1. Inventory

List every agent-facing file with its byte size: root instructions (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules`, `rules/`), skills, and architecture or spec docs an instruction points at.
Mark each file **always loaded** (in the prompt every turn, a skill's description included) or **on demand** (opened by a pointer); always-loaded bytes are the ones the audit is for.

Classify each claim (one rule, instruction or fact) of every always-loaded file, reading the file yourself:

- **Restates**: a script, type, config, test or a tool's own `--help` or error output already says it. Delete.
- **Enforceable**: a linter, compiler check, typed API, test, hook or CI step can decide it with no judgment. Convert, then delete.
- **Judgment**: taste, a tradeoff, a trap no tool confesses. A candidate to keep, only if concise.

For on-demand files past what you can read in full, hand batches to subagents for a per-file estimate (share of bytes per class, the top convertible claims with the check each needs) and label the result as an estimate.

Before classifying, separate **instructions** (text that governs work in this repo) from **payload** (text the repo ships for use elsewhere: a skills collection, a template, docs for another product).
Payload is out of scope unless the user names it: tasks from this repo cannot judge it.

Done when every file has its size and load mode, every always-loaded claim has a class, and each Enforceable claim names the check that would replace it.

## 2. Prune and enforce

Take the Enforceable claims in order of how often breaking them goes unnoticed.

1. Write the check and its test first, wired into CI and the local gate, and prove it fails on the violation the prose warned about.
2. Delete the prose the check replaces, in the same commit or the next.
3. Delete each Restates claim once you have named the test or tool that covers it; a claim that restates code no test pins gets the test first.
4. Move a procedure used for one rare task next to what it edits (a file header, a script's `--help`), so it loads only then.

A claim stays only when breaking it trips no check and the text is the one place the fact lives.

Done when the project's checks are green and the root instructions hold only what no check catches.

## 3. Ablation

Read [ABLATION.md](ABLATION.md) before building anything: it holds the isolation recipe and the traps that invalidate a batch.

1. **Tasks.** Pick 1 or 2 real tasks from the repo's history (a past fix replayed from the commit before it, a recurring chore) whose result a script can score. Each gets automated probes worth most of the points, hidden tests and stress cases included, plus a short quality rubric for a judge. Score a reference solution and an untouched tree with the probes before any run: the reference must score near the top and the untouched tree near zero.
2. **Conditions.** Three trees on one base commit that differ only in the text under test: **A** the full current instructions and skills, **B** the instructions and skills of the tasks' domain only, **C** a minimal root (what the repo is, the one command that runs its checks) with no skills or extra docs.
3. **Pre-register.** Before the first run, show the user the tasks, the scoring, the prune rule (default: the larger set stays only if its score beats the smaller set's by 2 points of 20, B against C and A against B) and, per text unit, whether the tasks exercise it. Only exercised text can fail the rule; the rest is reported as not judged.
4. **Run** 3 fresh isolated replicates per condition and task, in shuffled order, on a cheaper model than your own.
5. **Audit every transcript** with `scripts/transcript-audit.mjs` before scoring. A file loaded or opened that the condition should not have is a leak: fix the isolation and rerun the whole batch.
6. **Grade** with the probes, then one judge pass per task on a model the runs did not use: every diff of that task shuffled under opaque labels, branch names, SHAs and commit notes stripped. Read each failing probe's output before trusting it; a probe that fails every condition is usually the probe.

Done when every replicate has a clean audit, a probe score and a judge score, and any probe fixed after the runs was rescored in every condition.

## 4. Report and delete

Apply the pre-registered rule as written, and name every place you departed from it and why.

Report, leading with the scorecard: per condition and task the three scores and the median, cost and duration; which skills and docs no run opened; each probe where the text changed the rate, in either direction; every leak found and how it was closed.
Say what the result cannot show: the number of tasks, the replicate count, the model, and the text nobody exercised.

Delete what failed, one unit per commit, so the user can drop any of them.
Text nobody exercised moves on demand or stays; it is never deleted on this evidence.
A failure that recurred across replicates becomes a check or a test, never a new line of prose.

Done when the branch holds the deletions, the checks are green, every scratch dir and credential copy is gone, and the reply carries the scorecard.
