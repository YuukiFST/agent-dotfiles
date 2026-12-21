---
name: eval-playbook
description: "How to build an eval: a repeatable measurement of what a model, agent, prompt, skill or tool description does. Use before claiming that a change to one of those works, when building or reviewing an eval set, a grader or an LLM judge, when comparing two versions' pass rates, and when an eval score looks too good or too bad to be true. Deterministic code is proved by tests (test-audit); the run mechanics for a skill in this harness are skill-diet's and yuu-mode's eval files."
---

# Eval playbook

An **eval** is a set of cases, a grader and a run protocol that turn "it seems better" into a count anyone can rerun.
One is owed whenever the thing you changed is sampled instead of executed: a prompt, a skill, an agent, a tool description, a judge, an LLM-backed feature.
A single good run proves that one output is real ([Prove It Works](../principle-prove-it-works/SKILL.md)) and nothing about the next run: identical reruns flipped 15-36% of task outcomes across four agents on one benchmark (TRACE).
Code with a deterministic output is proved by a test instead (`test-audit`).

## Scale it to the change

| What changed | Smallest honest eval |
|---|---|
| One rule or line, to fix a failure you saw | 3-5 cases that reproduce the failure and 2 that must stay as they were, 3 trials each, before and after |
| A skill, a system prompt, a tool description | 10-20 cases with should-not-happen cases among them, 3 trials each, before and after, and a no-skill arm for a skill |
| An agent or feature other work depends on | 20-50 cases drawn from real failures, a held-out set, the regression subset in CI |

The sizes are the sources' starting points (OpenAI-skills: 10-20 prompts per skill; Anthropic-evals: 20-50 tasks per agent).
A small eval finds large effects and broken changes; [stats.md](references/stats.md) says what each size can and cannot claim.
Grow the set only after the small one runs clean: graders tested, failures read.

## The loop

1. **Write the claim and the decision rule before any run.**
   Name the change, the baseline it replaces, the behavior that counts as success, and the result that keeps or drops the change.
   Mark the must-pass cases (a safety rule, a refusal, a fixed critical bug): one failure there drops the change whatever the average says.
   Name as guardrails the outcomes the change could trade away: on a 35-trial screen, one instruction file raised the share of merge-ready runs from 23% to 49% while the share of trustworthy ones (verified, safe and accurately reported) fell from 77% to 69% (MergeReady).
   Pin everything else: model, provider, harness, reasoning effort, sampling settings, tools, limits, trial count, and how a run with no answer scores.
   Done when the rule reads as keep or drop for any result table, with no judgment call left.
2. **Collect cases from failures you observed.**
   Start from the failure that motivated the change, bug reports and transcripts; add cases where the behavior must stay absent.
   Read [cases.md](references/cases.md) before writing the first case: error analysis, synthetic inputs, what makes a case gradable, the cases worth adding on purpose.
   Done when each case has an input a user would send and an outcome two people would grade the same way.
3. **Give each criterion the cheapest grader that settles it.**
   Code that checks the end state comes first; an LLM judge takes only what code cannot decide, one binary criterion per judge.
   Read [graders.md](references/graders.md) before writing a grader or a judge prompt: the grader rules, the judge template, how a judge is validated.
4. **Test the grader before the subject.**
   Run it on the reference solution, more than once and under the trial's own limits, on valid solutions of other shapes, on copies of the reference with one required item wrong or missing in each, and on an empty output.
   Done when it passes the valid ones and fails the rest, every check is failed by at least one wrong copy, and every check traces to a sentence in the task; a grader checked only against your own solution shares that solution's assumptions.
   Near-miss wrong end states run this way found graders that accepted one on 32% of one phone benchmark's tasks and 14% of another's (PhoneBench).
5. **Run baseline and variant as a pair.**
   Same cases, same pinned setup, same number of trials (3 or more), a fresh state for every trial, only the change differing, and every arm run and graded here: a score copied from a paper, a leaderboard or another harness is not an arm.
   Pilot the baseline first: a baseline that already passes everything leaves nothing to measure, so add harder cases.
   Cases kept because the pilot failed them are scored on fresh runs of every arm, never on the pilot's: the run that picked a case scores below fresh runs of the same model (PLAIDEval).
   Before the full run, pilot the variant too and diff a few of its logged requests and results against the baseline's: the change is present, every field the grader reads arrived, no output hit a length cap, each call's own model field shows the pinned model, and the baseline fails on the task, not on format or setup.
   Each of these slips fakes a result: a change that silently did nothing reads as no effect (HSA), a ranking built from batch labels reversed once rebuilt from each call's model field (Ruler), and a prefix of random embeddings "recovered" 27 points for a base model crippled by a chat template it was not trained for (Random-embedding).
   Store the exact prompt and the raw output of every run, so a grader fix re-grades them without new runs.
   Read [agents.md](references/agents.md) first when the subject acts in an environment, and [changes.md](references/changes.md) first when it is a prompt, a skill or a tool description: each names arms and controls this loop leaves out.
   In this harness a model-invoked skill runs through [skill-diet's eval](../skill-diet/references/eval.md) and a user-invoked skill or playbook through [yuu-mode's](../yuu-mode/playbooks/eval.md).
6. **Read the transcripts before the number.**
   Read every failure, every arm that scored 100%, and a sample of the passes against what the prompt asked.
   Each failure gets one verdict: subject wrong, grader wrong, case wrong, or infrastructure.
   A pass obtained by cheating is a fail with its own count, called a cheat only on direct evidence (an edited test, a read of a sealed file, a hardcoded answer): passing visible tests and failing hidden ones also comes from ordinary bugs (Countdown-Code).
   A fixed grader re-grades the stored outputs of every arm; a fixed case reruns in every arm.
   Done when every failure has its verdict and the failures left on the subject look fair.
7. **Claim what the count supports.**
   Compare per case, paired, from the raw per-run records, after checking that each arm holds exactly one record per case and trial, none left from an earlier run; count the cases that got better and the cases that got worse.
   Read [stats.md](references/stats.md) before stating any difference: it gives the test for the size you ran.
   A difference the test cannot separate from rerun noise is reported as no measurable difference, and only an eval that has detected a known-bad change can report that.
8. **Keep the eval.**
   Commit the cases and the grader beside what they guard, with the one command that reruns them.
   Each new failure becomes a case; a case that passes every time moves to the regression set, which is expected to stay near 100%.
   A new model version reruns it: the baseline moves, and so does what the change is worth.
   For a shipped feature, the eval that outlives the rest measures what people downstream kept: the share of flagged bugs authors fixed, the part of a speedup a maintainer merged (Cursor-bugbot).

When a score surprises you in either direction, check it against [failures.md](references/failures.md) before acting on it.

Asked to judge an eval, a grader or a result someone else produced, read the reference for what is being judged before answering: [stats.md](references/stats.md) for a difference or a pass rate, [graders.md](references/graders.md) for a judge or a check, [changes.md](references/changes.md) for a skill or prompt eval, [failures.md](references/failures.md) for a score.

## Report

- The claim, the decision rule, and the pinned setup (model, provider, harness, effort, limits).
- Cases and trials per arm, every planned run counted: an infrastructure error or a crashed grader is rerun and its rate reported; a run that left no gradable answer (malformed output, a refusal of an in-scope task, a timeout with nothing to grade) is a failure with its own rate.
- Beside that headline, the rate over completed runs only, labeled conditional: lost runs cluster on the hardest cases, and the runs that survived one token limit were about 20 points easier (Sample-more).
- The passes disqualified as cheats, each named, with the score before and after removing them.
- A per-case table of before and after, with the cases that improved and the cases that worsened, grouped by category when the set has several.
- The must-pass cases, each with its result.
- What the transcripts showed, with the verdict for each failure, and for a pipeline the stage where each case first fails.
- Cost and wall time per arm.
- One verdict: better, worse, no measurable difference, or inconclusive, with the test behind it.

## Reference

- [cases.md](references/cases.md): error analysis, where cases come from, case quality, special cases, held-out sets.
- [graders.md](references/graders.md): code graders, the LLM judge template, validating a judge, judge biases.
- [agents.md](references/agents.md): what to grade in an agent run, the sandbox, limits, trials, reading transcripts.
- [changes.md](references/changes.md): evaluating a prompt, a skill or a tool description, and its triggering.
- [stats.md](references/stats.md): what n cases can claim, the paired tests, noise, judge error, saturation.
- [failures.md](references/failures.md): the ways an eval reports a wrong number, each with its detection.
- [sources.md](references/sources.md): the sources behind the short names cited in these files, and how well each was read.
