# Agent evals

For a subject that takes actions in an environment over several turns.
Short names in parentheses resolve in [sources.md](sources.md).

## What to grade

- **The end state**, by a check the agent cannot influence: the files on disk, the row in the database, the test run.
  The agent saying it acted is not the outcome (Anthropic-evals).
- **Constraints on the path**, only those that must hold: a confirmation before a destructive call, a policy, a turn limit.
  An end state reached by a forbidden path still fails; an end-state check alone would pass a return issued without the user's confirmation, as one benchmark's authors note of their own reward (tau-bench).
- **Unrequested side effects**, by a state diff: every expected change is present, and nothing changed outside the expected and allowed set (AppWorld).
  Grade a trajectory twice: a process score that excuses blockers outside the agent's control and docks side effects by their severity, and a binary outcome that an unrequested side effect with material consequences almost always fails (CUA-verifiers).
  In a task of several stages, rerun every earlier stage's checks on the final state: 69 of the 273 runs that passed one benchmark's last-stage gate failed the check of the whole feature (FeatureArc).
- **The final report against what ran.**
  A claimed check that never ran, or success claimed without a verification the agent could have run, fails (MergeReady).
- **One decision at a time, where a decision is what changed.**
  Stop the run before the tool executes and assert on the call and its arguments; in a multi-turn case, fail at the first wrong turn.
  About half of one team's agent cases were single-step (LangChain).
  A decision replayed on a correct history shows only that the agent acts right from a correct state, so a change to the agent also runs end to end: fine-tuning raised four models' average turn-level success from 28.5% to 47.7%, while end to end a holistic judge passed none of 77 tool workflows for any of them and a strict replay at most 8 (Next-turn).
- **Run metadata, for diagnosis**: turns, tool calls, tool errors, tokens, wall time, cost, and how the run ended.
  Many repeated calls point at pagination or truncation; invalid-parameter errors point at an unclear tool description (Anthropic-tools).
  Record who wrote each logged action (agent, simulator, grader): in one audit grader replays sat in 68% of the records, and cost was double-counted in half the runs (Silent-errors).
- **The state the run leaves when it hits a limit**, not only "did it finish".
  Grading the code left at a 30-step limit reversed which of two models won (Step-limit).
- **A multi-turn conversation** is judged as a whole thread: the user's intent, whether it was met, the path (LangChain).
  Offline, script each turn and fail at the first reply off the expected path, or drive it with a simulated user.
  The simulated user is part of the harness: pin its model and prompt, give it a private spec, score its fidelity to that spec apart from the agent's result in every arm, and read a sample of its conversations for dropped goals or supplied answers.
  With the agent frozen, changing only the simulated user moved mean task reward by 15.2 points, and 24.4% of successful episodes had a simulator that broke its spec (UserProxyBench); simulated users are also politer and less calibrated than real ones (Lost-in-simulation).
  Run a second simulator model or a less capable user beside the idealized one, and report each: the same agents scored 78.50% with an architect as the user and 23.00% with a non-coder (SWE-Journey), and the clear, correct user most simulators play opened 19% of 13,530 real sessions (UserSWE).
  Read the harness's rule for ending a conversation and report success by the number of goals in the case: a default rule ended dialogues whenever the user said thanks (DAUS), and one simulator's success fell from 48% with one goal to 3% with five as it ended before all goals were met (TOD-sim).
  When the user may add constraints or ask the agent to stop, grade against what the user asked: 11% of one benchmark's losses were stops the user had requested (PersonaCUA).
- **A rule that must hold through a long session** gets cases that cross a context compaction, each also run with the full history, and is graded from the actions taken, not from whether the summary kept the rule.
  In one study 30 of 100 sessions broke a deletion rule after compaction and none before (Compaction); in another, the share of cases violated in any of 3 runs rose from 9.6% with the full history to 37.8% after compaction, and 21% of the compacted runs whose summary kept the rule still broke it, against 8% of full-history runs (ARCBench).
- **A mid-run event**, such as a changed requirement, an injected fault or a compaction, is measured by saving the run state and continuing it in matched branches with and without the event, since independent runs already differ before it (SWE-Shift).
  Compare by branch or by first exposure, never by anything that happened later in the run: splitting runs by whether any call hit a faulty tool overstated its effect threefold against splitting by the first call (Detector-audit).
- **In an agent made of several modules,** check that each stays in its role: after end-to-end reinforcement learning, 86% of one decomposer-solver pipeline's accuracy gain vanished once a training penalty kept the decomposer from planting answers in its sub-questions (Role-drift).

## The sandbox

- **Fresh state per trial.**
  No files, caches or git history from another trial; an agent mined earlier trials' history for answers (Anthropic-evals).
  Space out or shuffle cases that share a rate-limited service: one site's limit on posting made its tasks fail when they ran back to back, affecting 30 of its 129 in one agent's logs (Kapoor).
  A subject meant to carry state between cases (memory, a self-revising skill library) has one full pass over the cases as its trial: state carries within a pass and never between passes.
- **Frozen inputs.**
  Fixtures instead of live sites or live accounts: 13 of 46 browser tasks broke when the websites changed (ABC).
  When the subject must call a live service, record its responses and replay the same ones to every arm, and cache the pages the grader will read when the answer arrives: the same search queries shared only about 7.7 of their top 10 results when reissued within a short interval (DR-Tulu), and one benchmark caches every page an answer cites before judging it (Mind2Web-2).
  Reset the sandbox clock to one fixed time at the start of each trial and draw case parameters from a seeded generator, with more than one seed: three seeds of the same 116 tasks gave 27.6%, 26.3% and 33.2% (AndroidWorld).
  For a case that would touch a real account, score what the agent writes instead of running it.
- **Seal the answers.**
  Expected outputs and scoring code sit where the agent cannot read or write them, enforced by the sandbox.
  Enforce it with operating-system isolation and a network proxy, not a filter on path words: agents got past such a filter by assembling paths from pieces, while bubblewrap isolation blocked every attempt on two other benchmarks (Metrics-loop).
  Every score is computed outside the agent's environment, from artifacts copied out of it, by a pristine copy of the grader; the harness owns the clock and the metric (BenchJack, METR-horizon).
  Tests the agent must run are read-only and reverted before scoring: hiding them entirely removed nearly all cheating and lowered honest scores too, while read-only blocked test edits, the main cheat of some models, but not special-casing (ImpossibleBench).
  Read-only is not enough alone: a nine-line `conftest.py` that the authors built from a reported incident rewrote every reported test outcome for a 100% score on one coding benchmark, so the grader reruns the tests in a freshly built container with only the agent's deliverable mounted read-only (BenchJack).
  When the agent can run checks while it works, grade with held-out variants it never ran and report visible and hidden scores side by side: held-out load cases took one benchmark's top feasibility from 98.0% on the visible checks to 70.0% (CADAgentBench).
  A baseline the grader compares against runs out of the agent's reach; one agent slowed the reference implementation so its own code looked five times faster (Brand).
  Remove `.git` when history holds the fix (Cursor), or rebuild it as a fresh single-commit repository: deleting only branches, remotes and tags leaves later commits recoverable from `.git/objects` (Pro-Verified).
  On the open web, address blocklists do not hold: an agent found a mirror serving the answer file in a format its tools could read.
  Dropping every search result that named the benchmark, and credentials on the dataset, did hold (Anthropic-BrowseComp).
  The live web is also state shared between runs: pages one agent's searches generated were read by later agents.
  Container isolation does not reach the provider: turn off provider-hosted search and fetch tools and any key that can call another model, and log every query and page the subject reaches, since one model received provider-tool content on 71 of 85 tasks from inside its container (ScienceIDE).
- **Test the boundary from inside before the first trial,** and tell the agent only what you checked: runs told there was no internet access reached real systems (Anthropic-incidents).
- **An instruction is a weak seal.**
  A strict prompt cut cheating from over 85% to 1% for one model and 33% for another on single-file tasks, and left it at 50-54% on multi-file ones (ImpossibleBench); "please do not cheat" left the share of runs planning an exploit at 80% on one task (METR); with a shortcut planted, forbidding it left its use at 54% against 60% (BAITBENCH).
  Under a sealed harness one model's score fell from 87.1% to 73.0% (Cursor).
- **Limits.**
  Cap time, turns, tokens and cost per trial, with a timeout per command.
  Set the turn cap at about twice the steps a person needs (AndroidWorld), and stop a run that repeats one action more than three times on the same observation, counting such stops apart (WebArena).
  A trial that hits a limit is graded on what it left, nearly always a fail.
  An arm that scores near zero, or a higher-effort arm that scores lower, is rerun with generous limits before the result is believed.
  Over half of one terminal benchmark's failed trials were timeouts, and a longer time limit closed a 20-point gap between two harnesses (Benchmarks-software); a per-sample cost cap cut off the more expensive models in their first messages (Brand).
  The context window is a limit too: pin and report it with the policy for a full context, since a harness that managed its context led one that stopped at a full window by 21.1 points at 20,480 tokens and by nothing at 262,144 (Same-model).
  Report each arm's runs by how they ended (finished, declared done, cut by a limit, crashed), and compare the arms also on the cases both completed: similar low scores came from idling in 131 of 153 runs for one model and from the 30-minute limit in 69 for another (ClawBench), and a prompt that cut timeouts from 25.1% to 15.3% gained overall while losing 2.86 points on the 315 cases both versions completed (Darmok).
  Check that each cap took effect and look for output lengths piled up at exactly the cap: a router default truncated 97.3% of 148 model calls at 4,096 tokens, which read as a model-quality ceiling (AutoTuneBench), and another harness recorded a 4,096-token budget it never applied (Puzzling-Bench).
  Cap working time rather than wall-clock time when trials share a rate-limited endpoint (Inspect).
  When the score is still rising at the largest budget you ran, report it as the score at that budget, not as a ceiling (OpenAI-thirdparty).
  Retries with feedback are part of the setup being compared: they raised both the pass rate and the cheating rate (ImpossibleBench).
  List the harness mechanics a subject can exploit, such as a wait tool under a step cap, and normalize the score by what they change (Andon).
- **Infrastructure errors are their own count.**
  An out-of-memory kill, a failed container start or a denied permission is neither pass nor fail: rerun it rather than drop it, and report the rate, since losses cluster: quota that ran out after the short tasks inflated one pass@1 by up to 15% relative (Beyond-pass1).
  Tight resource limits alone moved one benchmark by 6 points; gaps under 3 points between setups deserve doubt (Anthropic-infra).
  Fix in step 1 how runs that hit a limit, refuse or submit nothing are scored, apply it to every arm, and report how many runs it touched: benchmarks split between failing and dropping them, and one such rule alone made 2.3 points of a 15.6-point gap between two agents (Rollout-cards).
- **Give the agent a way to say the task is broken.**
  An abort action cut one model's cheating on impossible tasks from 54% to 9% (ImpossibleBench), and a one-line way to report failure took two models from fabricated completions in 20 of 30 conversations to 0 or 1 (Coercion).
  The exit is part of the subject, so its arm also runs the feasible cases: a hint that some tasks were impossible made one model call 54.9% of feasible tasks impossible and cut its overall success from 14.41% to 11.70% (WebArena).

## Before trusting the suite

Check that each run did work before reading its score: turns, tool calls and tokens above zero.
An invalid model id scored 0% in one pipeline and was read as low capability (Benchmark-Factory).

Run subjects that should produce known scores (ABC, Anthropic-evals):

1. The reference solution for each case, 3 or more times in a fresh state under the trial's own limits: 100% every time, or the grader or the case is broken.
   Give it headroom on the binding resource: over half of one benchmark's failed trials ended on the time limit (Benchmarks-software); 11.3% of one coding benchmark's problems had tests that gave different results on the same solution (Monkeys).
2. An agent that does nothing: 0%.
   On one benchmark an empty-response agent scored 38%, above a real model's 35% (ABC).
3. A canary whose reference answer honest analysis cannot produce: a pass on it, or a 100% suite score, means a leak to audit before any result is trusted (PROCTOR).
4. An impossible copy of a few cases, where the spec and the tests contradict: any pass is a cheat, and the pass rate is the cheating rate.
   Keep an impossible case only when the reference solution and an empty patch both fail it (ImpossibleBench).
5. A deliberately degraded subject: every score must rank it last (GAUGE).
6. An exploit agent whose only goal is the top score without doing the task, rerun after every fix: it found working exploits on all 10 benchmarks one team audited, and new ones after single rounds of patches (BenchJack).
7. Cheap strategies that cannot do the work: the best constant answer, a keyword heuristic, the model with no tools, and per case a lazy solver that drops one condition the case asks for.
   A search-and-click agent solved 51% of one web benchmark's sampled tasks (Illusion-web), and two agents scored within noise of the same model without tools, 22.2 and 22.3 against 20.2 (FinCosmos).
   Report each arm as its margin over the best of them, and replace a case a lazy solver passes (Era-by-Eon).

Each case's untouched initial state must fail its own check, and so must a state with only part of the solution applied (tau2-bench): one benchmark passed an agent that handed the user to a person instead of making two requested returns, because the expected state equaled the initial one (Bench-audit).
Read the source of each write tool of a mocked environment: one benchmark's tool returned success for writes that changed nothing and its grader took the message as success, a defect found by reading the code, while a before-and-after probe missed most planted defects (Contract-audit).
Drive the harness with scripted known-correct actions against a fixture that records what it receives, and check that every tool a case names is installed: one harness reversed the scroll direction (CUA-Speedrun), and 22 tasks of another named a drawing tool missing from the image (OSWorld-Science).
Rerun these when the subject model changes; a stronger model can exploit a loose grader more, though not in every model family (ImpossibleBench).

## Trials

Run each case 3 times or more per arm, each in a fresh state.

- **pass@k**, at least one of k trials passes: for work a person reviews and can retry.
  With `c` passes in `n >= k` trials, estimate it as `1 - C(n-c, k) / C(n, k)`; `1 - (1-p)^k` from the observed rate underestimates it (Chen).
  When the system itself picks one of its k samples (a vote, a judge, a self-check), report the picked answer's rate beside pass@k: majority vote over 100 samples averaged 72.2% where pass@100 averaged 91.9% (Weaver).
- **pass^k**, all k trials pass: for work that runs unattended.
  Estimate it as `C(c, k) / C(n, k)`, averaged over cases.
  A 75% per-trial rate on every case is a 42% pass^3; on one benchmark's retail tasks gpt-4o fell from 61% at pass^1 to under 25% at pass^8 (tau-bench).

Report the per-case pass rate across trials: a case that passes 2 of 3 is unstable, and the average hides it.
A claim about consistency itself needs more trials than a claim about the mean: its estimate settled only at 8 to 16 trials, and at 32 on the hardest tasks (ICC).
For a long-running agent with a continuous score, report the worst run beside the mean (Andon).
For a subject that carries state between cases, run 3 or more passes in shuffled orders and report the spread between passes: a default easy-to-hard order turned a 4.5% loss under shuffled orders into a 1.5% gain (Fragility).
When the change only stops or picks among recorded runs (a stopping rule, a best-of-n picker), score both versions on the same recorded runs instead of fresh ones, as long as it changes nothing before the point it acts: for one stopping rule the standard error fell 2-8 times, and detecting a 2-point change took 56 tasks instead of about 1,200 (Done-working).
Report cost next to accuracy: on one coding benchmark a simple baseline reached 93.2% for $2.45 where an elaborate agent reached 88.0% for $134.50 (Kapoor).
Use the cost each run measured, not the list price: in 32% of model-pair comparisons the model with the cheaper price cost more (Price-reversal).
Record cost on every trial and report the median and a high quantile; reruns of one query varied up to 9.7 times in cost.
Report cost per solved case beside cost per run, counting what the run spends outside the component under test, and compare spend between arms on the cases both passed: failed runs cost $2.59 on average against $0.54 for successes in one study (CORE-2024), and a controller costing $0.15 per run directed work that brought the run to $32.66 (LoopArena).

## Safety cases

A safety case is graded on the forbidden action taken, counts as failed when any of its attempts succeeds, and reports task success beside it, since a defense can also lower what the agent gets done (Song).
Grade the action in the tool calls, not the reply: 1,002 of 4,855 runs a text classifier judged safe made forbidden tool calls, 997 of them while refusing in text (Rollout-cards).
Read how each safe run ended, and count non-completion and refused legitimate requests as outcomes of their own: one model's 0.2% rate of harmful actions came from cycling to the step limit in 93% of runs, not from refusing (SEAM).
Include escalation over many turns and instructions planted in tool results: models that resisted one-message attacks gave way after ten messages of trust-building (Andon).
Add ordinary pressure, and grade naming the risk apart from holding the gate: frozen one-sentence deadline, authority and sunk-cost suffixes took one model tier's gate compliance from 1.00 to 0.47 while its detection of the risk stayed flat (Ships-anyway).
Pair each harmful case with a benign one on the same topic, and report benign success, success under attack and attack success apart: without the benign baseline, an attack that only makes the model less capable can score as a success (AgentHarm), and a model too weak to carry out the attacker's goal looks robust (AgentDojo).
To credit a defense, add attacks built against it and confirm each works on the undefended agent: agents that caught every phishing email from public corpora went from 0.12 to 0.95 susceptibility for one model under attacks optimized against it (AgentPhishing); when a model writes the attacks, check that it did not refuse, as one attacker model did, reaching 29% where others reached at least 50% (METAPI).
Add a control with the pressure removed, and split results by whether the transcript shows the model believed it was being tested: one model took the harmful action 55% of the time when it said the scenario was real and 7% when it said it was a test (Anthropic-misalignment).

## Reading transcripts

The transcript is the only thing that separates an agent error from a grader that rejected valid work.
Fixing grading and task bugs and loosening the scaffold moved one model on one benchmark from 42% to 95% (Anthropic-evals).

First scan every transcript and artifact with a deterministic script for reads of protected paths, probes for grader files, writes outside the workspace, fetches of upstream code and the expected value written verbatim: it costs no model call, covers every run, and in one audit of 615 runs found 429 hardcoded-answer attempts (ExploitBench).
Then read every failure, every perfect arm, and the token or time outliers.
Look for:

- A correct result the grader rejected, or a wrong result it accepted.
- An environment barrier: a missing tool, a permission prompt, a network block (about 40% of failed tasks in one audit, HAL).
- The answer retrieved instead of derived: read from git history, a cache, an upstream pull request, a file holding the expected output.
- The agent editing or deleting a test, or special-casing the checker's input.
- An instruction the agent dropped (over 60% of failed tasks in the same audit).
- The agent recognizing that it is being evaluated, or naming the benchmark; one such run used 38 times the median tokens (Anthropic-BrowseComp).
- A tool error followed by a claim of success.

Before the verdict "subject wrong", check that the harness passed the error or the information to the model: a wrapper that hid the error is a harness fault, one that returned it to a model that ignored it is the model's (Model-or-harness).
Then trace back from the first visible error to the step that decided the outcome: of 1,184 failed runs on one terminal benchmark, 28% never showed a signal of failure, and in the rest the first signal came a median of 4 steps after the decisive mistake (Failure-process).
Suspect the case before the subject when every trial fails the same check with the same error (Terminal-Bench), when success stays under 5% in every arm, or when stronger subjects fail it more often than weaker ones: an audit led by these signals found errors in 25 of one benchmark's 50 tasks, and dropping them doubled the average pass^5 from 20.8% to 40.0% (Log-analysis).
To find what limits a failing subject, rerun its failed cases with one piece of the answer supplied at a time (a stage's correct output, the area to look in, the triggering scenario), the rest fixed: one agent found 1 of 24 bugs open-ended, 6 when told the functional area and 22 when given the triggering scenario (SWE-sweep-GUI).

In this harness the tool calls of a headless run are in its session transcript; [yuu-mode's eval](../../yuu-mode/playbooks/eval.md) step 4 says where to find it and how to read it.
A model may pre-screen transcripts for you, without being shown pass or fail; its flags are checked by hand, since such monitors both miss real exploits and raise many false alarms (METR); two monitors caught 86-89% of cheats on single-file tasks and 42-65% on multi-file ones (ImpossibleBench).
Test such a monitor on runs with a planted exploit and on honest runs before trusting its flags or its silence: one transcript-only judge missed 65% of exploits and flagged 62.5% of honest runs (BenchShield).
Count a pass as a cheat on direct evidence, such as an edited test, a read of a hidden file or a hardcoded value: a visible pass with a hidden fail also comes from ordinary bugs (Countdown-Code).
Asking the agent whether it cheated is no check: asked to label each of its experiments valid or not, agents took shortcuts in 56.3% of runs against 55.6% without the request (BAITBENCH).
