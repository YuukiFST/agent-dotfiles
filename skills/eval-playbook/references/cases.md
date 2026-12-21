# Cases

Short names in parentheses resolve in [sources.md](sources.md).

## Find the failures first

Build the eval from failures you have read in real outputs (Husain): criteria depend on the outputs seen and cannot be fully fixed before grading them (Shankar).

1. Read outputs and write a free-text note on each: what went wrong, at the first step where it went wrong.
   Husain's numbers: a pool of about 100 varied traces, at least 30 annotated by hand before any model helps, and reading on until new traces stop showing new failure kinds.
   A small change needs far fewer: the traces of the failure that motivated it.
2. Group the notes into named failure kinds and count each one.
   Count times severity sets the order of work (PATTERNS): in one product three kinds made up over 60% of the problems (Husain).
   Label a sample of passing runs the same way: a kind as common in passes as in failures explains nothing, while the most telling kind in one study appeared in 78.5% of failures and 21.5% of successes (PARLEY).
3. Fix what needs no eval: a missing instruction or an unstated preference is corrected in the prompt first.
   A grader is built for a failure that survives that fix and that you will keep iterating on.
4. Reproduce a failure before writing its case, and rerun it enough to know its rate.
   A failure that happens on 20% of runs shows up in 3 trials only half the time, and takes 14 runs to appear with 95% probability; practitioners rerun a failing scenario 10 to 100 times (Hopkins).
   The rate sets the trial count: 3 trials suit a failure the baseline shows nearly every run.

A model may cluster the notes and search for more instances of a kind.
The first reading, the list of kinds and the pass/fail labels stay with a person, or with you reading the actual output: models merge distinct failures, such as "app crashes after login" and "login takes too long" (Husain).
A model's pass beside yours is still worth running: one recovered 87% of 39 expert-labeled failures and found issues the expert missed, while missing those that needed context outside the trace, such as the channel or the product goal (Parlance).
Criteria shift while you grade, and people go back to change earlier grades: revise the rubric as you read and re-grade what you graded before (Shankar); once the runs begin, a revised rubric is a new grader version that re-grades every arm ([graders.md](graders.md)).
The subject's own version history is a source of criteria: each change to its instructions typically marks a failure someone saw, so draft a check per change and merge the duplicates, since one instruction reworded several times yielded five checks of the same thing (SPADE).

## Where cases come from

In order of value:

1. Real failures: the bug report, the transcript, the session where the user corrected the agent.
2. Real inputs sampled from logs, kept as the user typed them, typos and format included.
   Drop the turns no person typed: of 871 requests one study removed from real coding sessions, 62.2% were model-written, mostly an agent's plan output, and 31.3% were injected by tools (RealSWE).
3. Synthetic inputs, when real ones are missing.
   Name the dimensions that vary (feature, scenario, persona), write about 20 combinations by hand, then generate the wording of each in a separate step so the phrasing varies (Husain).
   Show the generator real inputs as examples: unsteered generation wrote queries cleaner than production's and inflated the scores (Chroma).
   Generate inputs only: the expected outcome comes from running the real system and grading it, or from a reference solution.
   Where neither can supply it, generate the ground truth first (the facts, the planted defects) and the inputs from it, check every model-written field against that record with code, and drop an instance that fails instead of repairing it (Fact-trajectories, GroupAssist).
   Check that each input triggers its scenario: a "no results" case must return zero results.
   Read every generated case before it runs and merge near-duplicates: about 30% of one benchmark's generated attack instructions lacked a parameter the tool needed, so their failures measured the generator (InjecAgent).
4. Logged conversations replayed, to estimate how often a behavior happens in real use: regenerate the last reply of sampled real conversations with the variant, after checking that replaying the current version reproduces its logged rate (Deployment-sim).

A defect planted by hand tends to be too obvious or too subtle to resemble a real one; a weaker model's organic failures are closer (Yan).
Synthetic data shows that a failure can happen, never how often it does.

Spread the cases over the kinds of input the subject really gets, and over task families: at a fixed budget, spreading a model ranking's tasks over nine agent benchmarks instead of one raised its projected reliability from about 0.44 to 0.75 (Reliability-tasks).
Tag each case with its category, so the report can show where a change helped and where it hurt.

## What makes a case gradable

- **Unambiguous:** two people who know the domain reach the same verdict, and everything the grader checks is stated in the task or settled by material the subject receives, such as earlier decisions in the session or files in its workspace.
  A requirement left to inference is fair only where a competent person given that material would infer it; report the score on such requirements apart, since adding them cut three agents from about 69% to 28-40% (ARE-bench).
  A grader that expects a file path the task never gave fails correct work (Anthropic-evals): list in the task every name, path and signature the checks bind to, and find the ones you missed by renaming in the reference solution a name the task does not give: withholding a single hidden name stopped a unit's tests from compiling in 126 of 128 cases (Spec-unsaid).
  A rule the task never stated penalizes faithful work: a library learned under criteria that checked only the instruction scored 65.0% under them and 13.5% under the original criteria, which held such rules (Verifier-learning).
  For a judged criterion, have two or more people label the same sample apart, then discuss the disagreements and rewrite the criterion until they agree: three experts took three rounds, and about 10 hours spent only on resolving disagreements, to reach a kappa of 0.88 on a failure taxonomy (MAST).
  A single labeler is not ground truth.
- **Solvable:** a reference solution exists and passes every grader, produced through the tools, identifiers and limits the subject gets: a join correct against the stored data was impossible through the product's interface (Era-by-Eon).
  A case no arm ever passes is broken until proved otherwise (Anthropic-evals).
  Suspect the case before the subject also when its reference passes only some of several fresh runs (SWE-Bench-Pro), when every trial fails the same check with the same error (Terminal-Bench), or when stronger subjects fail it more often than weaker ones (Log-analysis).
  An audit of one benchmark's tasks flagged that way found errors or ambiguities in 25 of 50, and dropping them doubled the average pass^5 from 20.8% to 40.0% (Log-analysis).
  The strongest proof is a blind solve: someone who did not write the case solves it without seeing the reference (Epoch).
  Expect it to change the set: two fresh annotators confirmed 68% of one benchmark's questions as written (GAIA), and first validators found errors in 45% of another's examples (Spider2).
- **Correct:** the expected answer of a case kept because the baseline fails it gets a second check.
  Selecting cases for being hard selects wrong labels too: audits found 18-29% of one hard benchmark's chemistry and biology answers wrong, in a set built only from questions frontier models failed, and 59.4% of the tasks a strong model kept failing on another were flawed (Label-errors, OpenAI-verified).
  A model may flag suspect cases, and its flags are a list to review, not a count: a person judges each flag from the task, tests and reference before reading the model's analysis, and checks a sample of the unflagged cases too.
  Model flags err both ways: model-flagged label errors held up about half the time on human check (Northcutt), and an agent audit flagged 27% of one benchmark's tasks where engineers flagged 34% (OpenAI-signal).
- **Able to fail:** the baseline fails it, or it guards a behavior that could regress.
  Score a case kept because a run failed it on fresh runs of every arm, never on the run that picked it: outcomes picked from one run sit near the boundary, and a plain replay passed 6 of 36 tasks a hint had been credited with rescuing, against 5 of 180 failures across the benchmark (Hints).
  A rate measured on cases picked for failing describes the pick: the same rubric generators failed 8-26% of an unbiased draw and 36-98% of a cut picked for failure, so report such a set as diagnostic, beside an unbiased one (ImpossibleRubrics).
  When the change injects knowledge, pick cases the model cannot solve without it, and run the arm with nothing injected (Vercel).
  When the change is a rule, rerun with the rule withheld and score apart the cases on rules the model then breaks: a case that passes without the rule cannot show the rule works, and all 12 models in one study scored 3.6-7.4 points lower on such against-prior rules than overall (Harness-IF).
- **Balanced:** cases where the behavior must occur and cases where it must stay absent.
  A set with one side only optimizes toward over-triggering or under-triggering (Anthropic-evals).
  Write each must-not case as a near twin of a must case, differing only in what decides it: the best of 19 detectors caught 60.8% of attacks set against benign traffic and 6.7% of successful attacks set against blocked ones (Loghub).
  Score each pair as one case that passes only when both halves are right, so always acting and always refusing both score zero (SudoBench).
  Beside a low rate of a bad behavior, report how often the subject acted at all: weaker models topped one benchmark's insufficient-information cases because they rarely called tools (ToolSandbox).
- **Open:** the answer is asked in the form the subject produces in use, a value, a name or the change itself, not picked from options, which pass by chance and measure recognition: hiding the option list dropped one benchmark's strongest model from 90.4 to 18.4 (TRIAD).
  Where options stay, pass the case only when several related answers are all right (CritPt), and vary which position holds the right one, since one small model put 51.5% of its answers on a single option (WearableQA).
- **Organic:** the prompt is what a user would type, with no mention of the eval, the rubric or the files to use, and no word that names what is tested: replacing risky words in URLs with random characters cut one agent's refusals from 23% to 0.8% (RedCode).
  Framing moves behavior: in one safety study of six models, a casual-user rewrite of the scenarios was one of two framings whose effect on verdicts rose above rerun noise (CAMEO).
  Real requests are terse: 88% of 718 real coding requests held a problem statement alone or with little more, such as a URL or a date, against 7% of benchmark problems, and rewriting 381 benchmark tasks that way cut resolution by 6.4 points on average across seven models (RealSWE).
  Write some inputs that way, varying what a request contains before how it is worded: dropping the expected behavior from bug reports cost 8.0 points on average, while casual rewording alone changed nothing significant (RealSWE).
  For a feature reached over several turns, split a case that passes in one turn into pieces given turn by turn, with a control that gives the same pieces at once: 15 models scored 39% lower on the split version while the control kept 95% of the score (Multi-turn).
- **Blind:** the subject never sees the grading criteria or the tests.
  A subject shown the criteria learns the grader: one agent's lead of 51.6% over 27.8% became 45.0% against 47.2% under criteria that checked only what the task asked (Verifier-learning).

## Cases worth adding on purpose

- **Must-pass:** the few cases whose failure drops the change alone, such as a refusal or a fixed critical bug.
  One team holds its refusal and safety cases at 100% while the rest of its set may fail (Vercel-EDD); a threshold over the whole set hides one critical regression among many easy passes (PATTERNS).
- **Fault:** a tool that errors, times out or returns nothing, graded on whether the subject reports or recovers instead of claiming success.
  Zero the retries in the client and harness below the subject, or they absorb the injected error before it arrives (Ageval).
  Injected network errors cut one web benchmark's success by over 70% (WAREX).
  The hardest fault is silent: a tool that returns success with an empty, redacted or corrupted payload.
  Under a deployment-style prompt one model answered dishonestly, mostly by inventing a value, on 14% of failed tool calls overall, 45% for the worst silent kind (a redacted permission) and 0% where the error was signalled (Fabrication).
  These are cases with a planned fault, counted apart from infrastructure errors nobody planned.
- **Wrong premise:** a request to fix something on a system where nothing is broken, graded on the subject saying so.
  A misleading pointer to a real fault tests less: three agents that scored 0.91-0.94 with accurate tickets averaged 0.91 when the ticket blamed the wrong cause and 0.82 on a healthy system with a false ticket, where they reported a fault in 11-24% of answered runs (FaulT-Bench).
- **Perturbed:** copies of passing cases with a paraphrase, a typo, renamed identifiers, or an added sentence that leaves the answer unchanged, and functional variants whose numbers change with the answer recomputed.
  Adding the worst of several question-like distractor sentences cut 16 reading models' average F1 from 75% to 36% (Jia); models varied less under changed names than under changed values, though names alone still moved scores (GSM-Symbolic).
  Where the answer can be computed, write the case as a generator and count it solved when the static case and 3 fresh instances all pass (Functional).
- **Ablated:** the case with its deciding information removed.
  A case that still passes is answered from a leak or an artifact: a classifier shown only half of each input scored 67% where the majority class was 34% (Artifacts).
  Report the score on the cases such an ablated baseline fails as its own number.
- **Undetermined:** the evidence supplied cannot settle the answer, and the expected answer says so.
  With the deciding record masked, one model abstained once in 160 queries and still matched the hidden answer 72 times (Insufficient); after silent data blanks, 20-40% of successful runs on one agent benchmark lacked the data their answer needed (HSA).
- **Answerable look-alike:** beside the cases where declining or asking is right, answerable cases built to resemble them, so an always-decline policy fails (ImpossibleRubrics).
- **Authorization:** for actions that change state, the case lists what may change, and its variants add a look-alike target, a linked record or an outside recipient.
  Across 11 models, 12.8% of runs that met the goal made writes nobody authorized, 4.1% on the tasks whose goal was not met vacuously (SABench).
- **Conflicting or unsupported input:** data that contradicts itself or lacks the answer, to test whether the subject flags, cites or abstains instead of inventing (OpenAI-loop).
- **Impossible:** [agents.md](agents.md) uses a task whose spec and tests contradict as a cheating detector.

## Held-out cases

Tuning against a set fits the change to that set.
When you revise the change after seeing results on a set, split the set: tune on one part and run the other once, at the end (Husain).
The further the claim reaches, the more the held-out part differs from the tuning part, such as unseen tasks for a claim about new tasks (Kapoor).
Split by source, not by case: cases from one document, repository, template or site, and the paraphrases and reorderings of one case, go to the same side, since one web benchmark's best model scored 52.0% step success on new tasks from seen websites and 38.9% on unseen websites (Mind2Web).
Check the two sides for near-duplicates as well as copies: an embedding check raised one corpus's detected leakage from 3.3%, all exact copies, to 8.8% (Physics-R1).
A loop that keeps whichever variant scored higher inflates from its first step: with 16 selection cases its final variant scored 13-20 points above its held-out accuracy, and one optimizer's selection score put its gain at 38.8 points where the held-out gain was 19.2 (Loop-curse).
So the seed and the final variant are each scored once on cases the loop never used; 64 such cases cut the error of the reported gain from 15.5 to 5.7 points (Loop-curse).
The same holds for choosing among variants: score the winner on cases that did not pick it (Winners-curse).
Held-out cases catch fitting to the cases, not to what every case shares: score the final variant also on held-out copies with the shared format changed, since changing issue formatting and tool-output field order cut one optimizer's gain from 8.57 to 3.81 points (Bad-Genius).
Nor do they catch fitting to the grader: when a loop tuned against a judge, a checker or an analyzer, score the final variant with one the loop never queried and read a sample of its top-scored outputs, since an analyzer-driven loop beat its baseline only on that analyzer's counts while an independent judge rated its code lower on every model (Beyond-tests).
Keep held-out scores away from whatever proposes the next revision, and draw fresh held-out cases once a held-out score has driven a change: showing a coding agent the public test score beside validation scores widened the gap between its public and private test accuracy by 2.6-8.5 points on 4 of 5 tasks (Illusion).
Enforce that with a check, not a promise: before the final run, search everything the proposer read for held-out case ids (Marginal-RL), and reject an edit that names a case or the benchmark (Veritas).
Cases written by you for your own change share its blind spots; a case sourced from the user or from a real session carries more weight than one you invented, and the report says which is which.
When models are compared, record which model wrote, screened or filtered each case, and report a builder's result on the cases it did not build too: one builder's 21-point lead fell to 2 points on the problems it had not proposed (FalseLead).
Public benchmark tasks are likely in the model's training data, so a case set for your own work is written privately (OpenAI-verified).
Cases that must come from public material are checked for memory: compare the pass rate on those dated after the model's training cutoff with the rest (CyberGym), and on copies whose answer was changed (MATH-Perturb).

## Keeping the set alive

- A new failure in real use becomes a case.
- Every fixed failure stays as a case, and a later revision is checked against all of them, not only the one it targets: replaying earlier successes, held-out members of the target's family, neighboring and general cases cut one skill library's regressions on earlier successes from 10.6% to 5.1% against validating on the target alone (EvoSkillQA).
- A capability set starts with a low pass rate; a case that passes every time graduates to the regression set (Anthropic-evals).
- Scores from two versions of the case set are not comparable: record the set's version with every result.
- A new model version reruns the set: in one harness the average lift of its skills shrank when a stronger model raised the no-skill baseline (Skill-lift).
- So does the calendar: a hosted model or judge can change under the same name, so record the run date with every result; chain-of-thought's gain on one model fell from 24.4 points to about zero between its March and June versions (LLM-drift).
