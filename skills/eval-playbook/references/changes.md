# Evaluating a prompt, a skill or a tool description

The subject here is a piece of text that steers a model, so the eval is a controlled comparison: the same model with and without the change.
Short names in parentheses resolve in [sources.md](sources.md).

## Arms

- **Before** and **after**, on the same cases.
- **None**, with the text absent, for a skill or a rule set.
  A case that none passes marks a rule the model follows anyway, whose line can go.
  Curated skills raised the average pass rate from 33.9% to 50.5%, and made 13 of 87 tasks worse (SkillsBench): report the per-case differences, not only the mean.
- **Cheapest fix**, beside none: the one-line instruction, format hint or handwritten rule a person would try first, and the change is credited only with its gain over that arm.
  On one coding benchmark an evolved harness gained 10.5 points over a neutral start and 2.0 over a one-line format hint (LiteEvo), and a model-written safety repair did no better than one handwritten rule (Safe-RSI).
- **Oracle**, when the change supplies information (docs, examples, a memory, a plan): the cases with the right information pasted in by hand, and the gap from none to oracle bounds what any wording of the change can gain (Why-bother).
  Hand-picked function docs moved one text-to-SQL method only from 5.68% to 5.85%, so its failures lay in using the functions, not in knowing them (Spider2).
- **Leave-one-out**, when the change bundles several rules, so a clause that moves nothing does not ride along with the one that does.
  Also remove together any two parts that can stand in for each other: two backup mechanisms cost 5 and 4 clues when removed alone and 99 when removed together (Darmok).
- **Placebo**, when the question is whether the content helps or any loaded text does: filler of the same length, loaded the same way.
  In one study irrelevant skills moved results about as much as relevant ones (Skill-following), and a lorem-ipsum prompt of matched length raised one math model from 49.4% to 68.8% on MATH-500, above every task-specific prompt tried (Spurious-rewards).
  A stricter placebo keeps the form and breaks the content (random labels, randomly picked examples, a reminder with its payload removed): random emotion labels raised one model from 0.158 to 0.215 where the real labels reached 0.513 (VoiceLongMemEval).
- **Matched budget**, when the change alters what a run spends: samples, retries, turns, tokens.
  The control for "this text helped" is the same extra spend without it, and plain resampling explains much: on one small model's 79 coding failures, eight unhinted samples at temperature 0.8 solved 46, among them 31 of the 36 a relevant hint rescued, and one unrelated hint rescued 19 (Hints).
  Name which budget is matched, and match the one the deployment spends: one comparison was +5.35 points at equal iterations, -4.82 at equal evaluations and +24.90 at equal wall time (EGGROLL).
  Count every generated token, critiques and verification included, and report what each arm used, not what was requested: at matched generated tokens none of 36 method settings (reflection, debate, planning and others, on three Qwen2.5 sizes) beat plain repeated sampling significantly, and 10 did worse (Sample-more).
  Where an API's token counts are unreliable, match the requested budget and say so: at an equal requested thinking budget a single agent matched or beat five multi-agent designs (Single-agent).
  When the subject returns a list (findings, bugs, flags), also score each arm at an equal item count: higher effort's 1.6 to 11.5 point recall gains in code review vanished once its reviews were cut to the low-effort comment count (AI-review-cost, FalseLead).
  A variant reported at its best of several prompts, seeds or tries is set against a baseline given as many and picked by the same rule: on one benchmark the best of six prompts scored 71 where the six averaged 57 (ReAct).
  When the claim is which setup to ship rather than whether the design beats extra spend, plot quality against measured cost per arm instead of matching (Coordination).
- **Fire rate**, when the change adds a part that triggers itself: a retry, a reflection step, a router branch.
  Report how often it ran, as the load rate is reported for a skill: Reflexion's self-check on Qwen2.5-1.5B called every first answer right and never fired, so what was measured under its name was a single chain of thought, while on the 3B model it stopped at once on 31-77% of questions (Sample-more).

## The comparison is on and off, same task

Compare a case with the text switched on against the same case with it switched off.
Comparing the runs that happened to load a skill with the runs that did not is biased, in either direction: one model showed +46 that way and -23 on the paired test (Skill-following).
Before reading any result, check the logged requests: the changed text is in every variant run and in no baseline run, and the comparison stops at the first variant run without it, since one A/B's variant arm replayed its baseline byte for byte because the treatment never reached a prompt (AutoTuneBench).
Report the load rate of each arm; in one study the agent loaded every provided skill in only 49% of runs (Skills-wild).
A change that never moved behavior the way it was meant to is a failed manipulation check: report it as inconclusive, not as no effect (CompoundingKernel).
When the arms differ only from some point in a run, run the shared part once and branch every arm from the same saved state, so their differences start where the change does (Research-security, SecondChance).

## Pin the rest

Model and harness are one unit.
One model led another by 7.9 points in one harness and trailed it by 30.2 in a second, on 63 tasks run once (Harness-fit); the same model scored 94.9% and 51.3% under two scaffolds (CORE-Bench).
The model usually carries most of the difference, 81-91% of the variance where models and scaffolds were crossed (Model-or-scaffold), but the pair's share is never zero, so the test runs in the harness that ships.

- Same model, provider, deployment, harness, reasoning effort, sampling settings, tools, permissions and limits in every arm, recorded in the report.
- Confirm the endpoint served what you asked for, and record per run what the response reports it used (model id, reasoning tokens) rather than what was requested: one provider silently lowered the reasoning effort (Brand-talk), and 47 of 105 routes ignored a requested temperature of 0 (One-word).
- Pin the dated model snapshot and the date the system prompt states, in both arms.
  Changing only the date flipped a median 6.6% of items on six open models, and none of 11 eval stacks surveyed pinned it (Date).
  Run both arms in the same window, not against a stored result: one hosted model's rate on an unchanged brief rose from 18 of 30 in June to 29 and 30 of 30 in August (Coercion).
- Give every arm a home directory and working-directory ancestors holding only the instruction, memory and skill files that arm should load, and before the trials run a listing probe in that same setup ("list every CLAUDE.md, AGENTS.md or memory file in your context").
  `claude -p` read the user-level instruction file through the home directory whatever the configuration directory, and the leaked file put 67 of one model's 288 paragraph answers in the telegraphic style it asked for (Ownership-label).
- Use the output format and prompt layout that ship.
  Formatting alone moved few-shot accuracy by up to 76 points for one 13B model, with a median spread of 7.5 points over 53 tasks (FormatSpread), and moving the same demos to the end of the user message flipped over 30% of predictions on QA tasks (Demo-position).
  A claim beyond the shipped prompt reports the range over several meaning-preserving formats (FormatSpread).
  When the software asks for JSON, so does the eval, above all where many answers are acceptable: on 31 open one-word prompts asked of 44 models, requesting JSON shifted 76 of the 144 stable answer defaults found (Structured-output).
- Run in the runtime the text ships in: tool latencies, failure modes and shell quirks shape behavior, and an eval in another runtime misses the regressions they cause (Lee-runtime).
- Say whether the claim is about the text in this setup or about the text in general.
  A claim meant to hold across models or harnesses runs on several of each: one study ranked model-harness pairs with reliability 0.935-0.994 on all nine benchmarks, and the underlying models at 0.148-0.841 (Reliability-tasks).
  The same text can change sign across models, so text a stronger model wrote also runs on the weakest model that will read it: one forced opening moved MATH-500 accuracy by +24.2 points on one model and -28.6 on another (Spurious-rewards), and hints from the strongest tier broke 17.7% of the weakest tier's correct attempts while no tier's hints broke more than 3.1% of the strongest tier's (Env-duels).
- Treat reasoning effort as an arm, not a safe default: higher effort gave equal or lower accuracy in 21 of 36 model, scaffold and benchmark combinations of one audit (HAL) and higher scores for all five models of another (Agent-Arena), and the arm that spends more can hit a time or cost limit first (Brand-talk).

## Triggering is a separate eval

Whether a skill or tool is reached at all is decided by its name and description, and the content eval says nothing about it.
In one study the skill was never invoked in 56% of cases, and its pass rate matched no skill at all (Vercel).

- Content: each prompt names the skill, so the run measures the body.
  That number is the ceiling, not the deployed effect: told to read and apply a skill, agents scored 82%; with the skill merely installed, 38%; with no skill, 19% (MedSkill).
- Natural use: the skill installed and the prompt naming nothing.
  This arm gives the effect a user gets, and it is the one to report as such.
- Triggering: prompts that name nothing, in four kinds: explicit, implicit, contextual, and should-not-trigger (OpenAI-skills).
  Grade from the trace whether the skill loaded, and from the output whether it was applied: on tasks where the skill was opened in both arms, an explicit instruction still raised accuracy from 69.2% to 85.2% under Claude Code and from 64.0% to 84.2% under Codex (MedSkill).
  The description carries most of it: editing only the description kept 85% of that gain, and the rate of opening the skill ran from 12% in one harness to 65% in another.
- Run triggering the way the text is really reached: the baseline arm withholds only the target skill and keeps the other installed skills, with some realistic decoys.
  One agent scored 51.2% with the curated skills beside it, 43.5% with decoys added, 40.1% retrieving them from 34,000 skills and 38.4% with them gone from that pool, against 35.4% with no skill (Skills-wild).
  When the target alone beats the target among decoys, suspect that its name and description do not separate it from its neighbors (Skill-lift).

## What does not substitute for the runs

- **A lint or a structure score.**
  Static scores of 62 skills had no correlation with their measured lift (Skill-lift).
- **Length.**
  Comprehensive skills added 0.7 points where focused ones added far more, and bundles of 4 or more skills helped about half as much as 2-3 (SkillsBench).
- **A model's own skill, unmeasured.**
  Self-generated skills scored 8-12 points below no skill at all (SkillsBench): text you wrote for another agent gets the none arm before it ships.
- **The belief that context helps.**
  Repository context files did not significantly raise task success in one study: generated ones cost 0.5-2 points and added 20-23% to cost, and developer-written ones added 2.4 points, not significant (AGENTS-eval).
  Check from the trace that each instruction in such a file was followed, and score its benefit apart: the tools the files named were used far more often, with no gain in success.
- **One optimizer run.**
  A prompt an optimizer produced is one draw: repeat the optimization and compare methods with intervals, on tasks outside the optimizer's prior knowledge (ReAPO).
  Set it against best-of-N candidates sampled from the seed at the same number of candidate evaluations, and report the median candidate beside the best: one optimizer's best scored 40.2 where best-of-N reached 44.2 (Meta-Harness).
- **A skill tested on the tasks it was written from.**
  That number is an upper bound, so the claim rests on tasks the skill was not written from; one study takes skills written for its tasks and loaded by force as its ceiling (Skills-wild).
  Before scoring a skill, a few-shot set, a memory or a generated candidate, read it for anything specific to a case (file names, paths, magic numbers, expected outputs, the reference's commands): a hit is a leak, as in one benchmark's few-shot agent that carried benchmark examples (SkillsBench, HAL).
  Reject a generated candidate with a leak unscored, so its inflated score never wins a selection round (RRSI).

## Tool descriptions

Evaluate a tool with tasks that need it, graded on the end state, and read the trace for wrong tool choice, invalid parameters and repeated calls (Anthropic-tools).
Put realistic look-alike tools in the registry, in more than one position: thirty look-alikes listed after the real tools cost three of six models 5.8-9.1 points and, shuffled in among them, up to 24.3 for one model, while removing every description left pooled success flat and changed the tool paths of all three models traced (HSA).
When an agent tunes the description against the eval, a held-out task set decides whether the gain is real.
