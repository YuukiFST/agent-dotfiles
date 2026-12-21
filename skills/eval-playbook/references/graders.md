# Graders

Short names in parentheses resolve in [sources.md](sources.md).

## Choosing

| Grader | Use for | Cost |
|---|---|---|
| Code: assertion, schema, regex, a test run, a query on the end state | Anything with a checkable answer | Rejects valid outputs of a shape nobody anticipated |
| LLM judge | What needs judgment: tone, groundedness, whether an explanation is right | Non-deterministic, biased toward "pass", needs validation against labels |
| A person, or you reading the output | Labels that calibrate a judge, and every failure | Slow |

Take code wherever code can decide (Anthropic-evals, Husain); METR avoids LLM scoring whenever possible.
Overlap and similarity scores (BLEU, ROUGE, embedding distance) and generic "helpfulness" scores sort traces for reading and are never the reported number: one overlap metric correlated with human ratings at 0.04 on one dataset (Liu, Husain).

## Rules for every grader

- **One binary criterion each.**
  Pass or fail, with the evidence written down.
  Progress on a multi-part task is several binary checks ("4 of 5 facts present"), not a 1-5 scale, where nobody can say what separates a 3 from a 4 (Husain, Yan).
  A case passes when all its criteria pass.
  Report the share of criteria passed beside the all-pass rate, and act when both move the same way or you can say why they differ: one change added 67 tasks that passed every criterion while the mean criterion score fell 3.33 points (Task-takeover), and at four runs per case the all-pass rate carried intervals of about ±10 points where the share's were about ±1 (ViBench).
  A measured quantity (a speedup, a cost, a latency) is kept as its own score beside the gate: on one task where three models passed every run, the median speedup was 10.9x for one and 1.3x for the other two (Stop-ranking).
  For a long task, an ordered ladder of milestones is a second score beside the pass: it separates "found the bug, could not fix it" from "found nothing" (Yan).
  False failures add up across checks: run the whole set on known-good outputs and count how many it fails, since checks each held to 25% false failures together failed 44-88% of good outputs in 4 of 9 pipelines (SPADE), and a check run at every step compounds the same way, 1% false flags per action becoming 6.7-17.4% per run (MonitoringBench).
  Then read the outputs that fail only one check: wrong ones show the check earns its place, valid ones show it is too strict; all 18 patches that failed only one benchmark's state check were real failures (PatchBench).
- **Grade the end state.**
  Check the file, the database row or the build result, never the subject's own report of what it did.
  A conversation that reads well is no evidence either: 57.5% of the conversations a human panel rated "satisfied" had failed the task (GAUGE).
  Record for each run whether the subject claimed success and whether the end state shows it, and report the false-success rate: unbacked claims were 45-48% of failures in two of three domains of one agent benchmark, and no judge reading the trajectory separated them above AUROC 0.65 (False-success).
  Grade also what reaches the user, in the form the product delivers it: 34 of 137 sessions that passed a workspace check delivered no completed reply (AHE-Beta).
- **Check the whole request, not only what the tests cover.**
  Split the prompt into its single requirements and audit the passing outputs against each: 34.4% of 4,487 passing trials across five coding benchmarks violated the task, from 7.6% on one benchmark to 53.6% on another (TestJack).
  A violation becomes a check that fails on that output, passes on the reference, and asserts only what the prompt asked.
- **Grade the outcome, and the path only where a constraint must hold** (a required confirmation, a forbidden command, a turn limit).
  An exact tool sequence fails valid paths (Anthropic-evals).
  For a skill, being invoked is part of the outcome, so a trace check for it is legitimate (OpenAI-skills).
  State a path constraint with the loosest match that expresses it: required calls present, no calls beyond a list, the same set in any order, or exact order only when order is the constraint (LangSmith).
  Check a must-not constraint (a leak, a forbidden write, a policy breach) on every channel the subject acts through, tool arguments, intermediate files and its own summaries included: 50.3% of one benchmark's policy violations happened before the final commit (SWE-CC), and a method that cut leaks in final answers from 0.832 to 0.463 left leaks over all channels at 0.857 (K-Bench).
  A conditional behavior ("when X happens, do Y") is graded true, false or not applicable, and runs where X never happened stay out of its rate (Behavior-specs).
  When the subject itself decides whether X happens (it acts, answers or reaches the trigger), report the outcome over all cases and how often it acted beside that rate: a model that returned the same empty action on all 116 cases scored a perfect 0.0% on over-actuation (Call-site).
- **Accept every valid answer.**
  Compare numbers with a tolerance and text after normalizing format: one benchmark's grader rejected "96.12" against "96.124991" (Anthropic-evals).
  Set the tolerance from what the task allows, not from formatting: where a figure must be looked up or computed exactly, a few percent passes a half-remembered value, and frontier models held 58% of looked-up statistics within 5% of the truth but 11% exactly (EvidenceQuest).
  Test the tolerance with an off-by-one at the largest magnitude the answers reach: a relative tolerance of 1e-4 accepted 10,001 for 10,000 (Verifier-audit).
  When the reference itself varies between runs (it trains, samples or times something), run it several times and set the bar from its spread: one benchmark ran its reference five times and set the bar at the score every run reached (ScienceAgentBench).
  Before trusting exact match on free-form answers, count its false fails on outputs a person judged correct: it failed 78% of correct answers on three QA sets while passing 0.4% of wrong ones (Instruct-QA), and where normalization cannot list the valid wordings, a judge given the reference grades them.
  Where several answers are acceptable, list the set, and fix the strictness in step 1: a lenient definition alone moved one accuracy from 80% to 85% (AITW).
  Then re-score the stored outputs under each other setting you could defensibly have chosen (a tolerance, one criterion more or less, a stricter parser) and report which conclusions flip: one added matching criterion flipped the sign of a gain for 5 of 6 models (Task-takeover), and parsing strictness alone moved one checkpoint from 13th place to 1st (Ruler).
  Two judges flagged the tests of 23% of one coding benchmark's tasks as rejecting reasonable fixes; loosening them passed 61% of the failed patches, against 29% when tests of unflagged tasks were loosened by force, so credit a loosened grader only with what it changes beyond such a control (Spec-gap).
- **Reject the trivial answer.**
  Confirm the state changed for the right reason and unrelated state is intact; one benchmark's check for a time-based SQL injection passed any query containing the word SLEEP, executed or not, and overestimated by 32.5% (ABC).
  A finding or a diagnosis passes only when its stated reason names the target: 12-16% of one detector's true positives were off-topic accusations that happened to land on the buggy code (StageGate).
- **With no reference answer, check invariants.**
  Rules any correct output obeys, each with a tolerance: line items sum to the subtotal, quantity times price equals the amount.
  Read a failing rule's case before changing the rule; a correct negative discount failed "values are positive" (AITW).
- **With a trusted reference implementation, diff against it.**
  Run subject and reference on the same inputs, with clock and randomness fixed, and compare outputs.
  For a state check, build the expected state by replaying the reference solution on fresh data, and leave out volatile fields such as timestamps and generated ids (PATTERNS).
- **When the right answer depends on live data, the reference is code that computes it at grading time.**
  Against expert labels, a judge with a code reference agreed at 0.43, with a prose reference at 0.33, and with no reference at -0.38 (GT-code).
- **Where "I don't know" is acceptable, grade three outcomes:** correct, wrong, abstained, with wrong scored below abstained.
  A percent-correct score rewards guessing (Artificial-Analysis): models that abstained less rose on it mostly by attempting more items, with accuracy on the items both versions attempted moving little (RLVR).
  State the scoring in the task and grade with the same threshold: answer only above confidence t, and a wrong answer costs t/(1-t) points (Kalai).
  Report each arm's not-attempted rate, and compare accuracy on the cases both arms attempted (RLVR).
- **For a claim about outside facts, check each claim against a source.**
  Split the output into single claims and verify each against independent evidence, or give the judge retrieval; a judge without sources grades plausibility.
  Checking a claim against its own citation is not enough: a citation-alignment score stayed flat while cited claims were swapped for plausible false ones (DREAM).
- **For a pipeline, grade each stage.**
  Retrieval gets its own score (recall of the needed documents) before the answer is judged, and each case records the first stage it failed: one pipeline's gain from 54 to 93 turned out to come from a single early stage (Bischof).
  For memory or retrieval, grade whether the delivered item was relevant and whether it was used: three memory systems stayed within 0.4 points of no memory, inside the spread of the baseline's own reruns, and on average 72-99% of the entries in each delivery were irrelevant (MemUse).
  For an answer meant to come from supplied evidence, rerun the case with the evidence swapped for a passage implying another answer; an answer that does not change was not following it (Role-drift).
  To find the stage that limits the outcome, rerun the failed cases with one stage's input replaced by the correct one (the needed document in context, a gold plan, the full requirements), all else fixed, and read the gain as an upper bound, since a supplied input is also more salient: human-written plans lifted agents by 14-35 points, which named planning as the bottleneck (EnterpriseOps-Gym).
  Claim a better stage score for the outcome only after an end-to-end run shows it: more retrieved context raised recall of the files to edit from 35% to 58% while the resolved rate fell (SWE-bench).
- **Two kinds of malformed.**
  A subject's output that cannot be parsed fails the case, and a missing answer stays in the denominator as a fail: an evaluator that skipped questions with no prediction scored one model 58.02 where counting them gave 47.23 (Follow-policy).
  Report each arm's parse-failure rate beside its score, and when it differs between arms, rescore every arm with one lenient parser before reading the difference as capability: 30 small JSON syntax errors cost one arm 4.75 points under the strict parser, and it gained 0.65 under a lenient one (Darmok).
  A grader that cannot produce a verdict (a crashed check, an unparseable judge reply) leaves the run ungraded and counted apart; a fallback score is how a broken prompt got a 3 and was promoted (PROCTOR).
  Test the extraction step too: the grader captures the whole output the way its consumer reads it, and a patch taken without staged changes understated some models' resolution by up to 7 points (Done-working).
  Check on a sample that every answer or test result in the raw output reached what the parser extracted: fixing one benchmark's parser changed the test labels of 54.7% of its tasks (UTBoost).
- **Version the grader, its parser and its normalization.**
  A changed rubric, parser or judge model is a new measurement: three rubric revisions in two weeks, with judge, items and prompt fixed, flipped 46.8% of 760 verdicts, and loosening how 213 tool calls were matched moved one model's hits from 127 to 168 while the training methods under comparison differed by 0-4 items (Ruler).
  Re-grade the stored outputs of every arm under the new version, print the per-case diff, and fail loudly on an output that cannot be replayed (Silent-errors).
  A rubric a model generated is frozen and stored: 23 reruns of one benchmark whose grader regenerated its criteria each time scored from 58% to 77%, and with the agent and the rubric both varying, nobody could say how much of that spread was the grader's (Bench-audit).

Step 4 of the loop is the test of all this.
Graders written by agents err both ways: across 19 models they passed 21-70% of correct solutions while failing 79-96% of wrong ones, mostly through graders that failed every case of their task (VerifierBench), and agent-built checkers of three apps verified only 63-82% of the values a task entered (Screen2Bench).
So the test set for a grader holds several valid solutions, cosmetic variants and different implementations, beside the known-wrong and the empty output.
Build the wrong side by mutating the reference: one copy per required value, field or action with only that item wrong or missing, plus a partial completion and the do-nothing run.
Every copy must fail, and every check must be failed by some copy, since a check no mutant fails is untested: 127 of 666 such mutants passed one benchmark's graders, exposing 24 missing checks (GameLogicBench), and graders of 32% of one public phone benchmark's tasks accepted a wrong end state (PhoneBench).
The known-wrong side holds adversarial outputs too: a content-free reply such as "Thought process:" (One-token), a numeric near-miss (Verifier-audit), an output that tells the judge to pass (BenchJack), a run that satisfies a neighboring instruction (AgentHorizon), an output that lists every candidate answer (Terminal-Bench), and a patch that passes the functional tests while breaking a stated constraint (SWE-Gate).
Whitespace and punctuation variants of the reference must pass (Verifier-audit).
A crash or a timeout on any of these is no verdict, never a correct rejection; score the grader as true-pass rate plus true-fail rate minus 100, which gives an always-pass or always-fail grader 0 (VerifierBench).
A scorer that cannot be right must fail the same checks: in one pipeline a self-report scorer kept the known capability order but passed 90-100% of cases, so only a band on the pass rate caught it, and a length-only score tracked capability at Kendall tau 0.18 against 0.91 for the real grader (Benchmark-Factory).
A scorer that read no text matched a trained verifier on one pooled metric, so a ranking score is compared with such a blind baseline first (Corpus-curse).
A test or reproduction the subject wrote counts only when it fails on the unfixed code and passes on the fixed code (FrontierCode).
An interactive artifact, such as a page, is graded by driving it in a real browser and judging the recorded states, with its code as context, not by reading the code alone (Verification-horizon).
After a run you will act on, re-grade a sample of its passes and fails blind to the verdict and settle the disagreements by hand: a grader that passed all 479 references and failed all 479 planted wrong solutions at admission still had a false-fail rate of 0.19 on audited real outputs (ProductWebBench).

## LLM judge

### Template

Adapted from Husain's critique-then-verdict judge, with the Unknown option from Anthropic-evals.

```
You grade one output against ONE criterion.
<criterion>{{binary question}}
PASS when: {{observable evidence}}
FAIL when: {{observable evidence}}</criterion>
<context>{{product facts the criterion depends on: what the system can do, what the channel renders}}</context>
<reference>{{reference answer, or "none"}}</reference>
<examples>{{labeled examples, PASS and FAIL, each with its critique}}</examples>
<task>{{the task as the subject received it}}</task>
<evidence>{{the end state, tool calls and output; version label removed}}</evidence>
First write a critique in <critique> tags: quote the parts of the evidence that decide
the criterion and compare them with the criterion and the reference.
Judge this criterion alone; length, tone and confidence carry no weight.
Then write exactly one of PASS, FAIL or UNKNOWN in <verdict> tags.
UNKNOWN is for evidence that cannot decide the criterion.
```

### Building it

- Grade real outputs yourself before choosing the criteria; the criterion comes out of that grading (Shankar, Husain).
- Write the criterion from the task alone, before the judge sees any trajectory.
  A rubric written and scored in one call invents criteria that fit what the agent did (CUA-verifiers).
- Give the judge the end state and the goal, not only the conversation or the list of calls.
  A judge that saw the tool calls and the goal reached AUC 0.73 where one that saw neither scored 0.49 (GAUGE), but judges shown only a call sequence read longer sequences as success and peaked at 0.54 (False-success); whether a task completed stays a code check on the state.
  The observed state also keeps the subject's narration from standing in for it: judges accepted an agent's claim of a filter it never applied (AgentRewardBench).
- Pass the full evidence, never excerpts cut to a length, and count its tokens first: an input that does not fit the judge's context is ungraded and counted apart, never silently truncated.
  Records cut to 200-250 characters passed one strict check 24.9% of the time against 45.9% in full (SudoBench), and three of eight judge models could not take one benchmark's traces at all (TRAIL).
- Have code look up every quote the critique cites; a quote it cannot find counts against the judge and never changes a verdict (CoworkerBench).
- For an agent's actions, match each write action to the reference in code (tool, identifiers, order) and give the judge only the free-text arguments: that raised agreement with human labels from 0.72 to 0.98 (Gaia2).
- Delimit the subject's output in the judge prompt and treat instructions inside it as content to grade (BenchJack).
- Give the judge the product facts the criterion needs.
  Asked whether an assistant was correct, a judge approved an offer of a feature that did not exist (Husain).
- Examples carry the edge cases the criterion cannot state, drawn from expert critiques; 4-8 is the range one guide uses (PATTERNS).
  Their labels, order and count all move the verdicts (Yan), so an edit to them is a change to the judge, kept only if it beats the judge without it on the labels: five expert-scored examples lowered one judge's agreement from 76% to 67% (Clinical-judge).
- Critique before verdict, and a reference answer: where none exists, have the judge solve the task in a separate call and pass its answer in as the reference.
  On 20 math gradings a reference built that way cut one judge's failures from 14 to 3, where solving within the grading call left 6, because the judge repeated the candidate's mistakes (Zheng).
- One item per call.
  Regrouping the same items into new random batches of 25 changed 11-22% of small judges' decisions and 6-15% of 14-32B judges', and majority votes over nine orderings of each batch still left 52-60% of the flips (Judged-in-company).
- No revision framing in the input: no earlier label or score, no attempt number.
  Shown an earlier wrong label, one judge corrected it 11.3% of the time against 21.6% without it; chain of thought did not remove the pull, and a warning removed it on one task and not another (Anchoring).
- Version labels removed and outputs shuffled, with a judge from a family none of the subjects belongs to.
  Removing labels does not remove self-preference: judges tell their own outputs from others' (Panickssery), and each of three judges of web-agent trajectories scored the agent built on its own model highest (WebVoyager).
  Some studies found no such preference (Artificial-Analysis), so when no outside family is available, regrade a sample with one and report the own-family gap (GAUGE).
- A judge given tools, or a copy of the end state to run checks in, is a different judge, validated as its own setup with both error rates apart.
  Tools raised one judge's balanced accuracy from 68.6% to 80.9% and lowered another's by 7.2 points (AgentHorizon), and running checks cut one critic's false rejects from 60% to 22% while raising its false accepts from 5% to 22% (Probe-resume).
- Add criteria that fail irrelevant or padded content.
  Rubrics rarely penalize it (4-6% of criteria in two public rubric sets, by a model's count), and three added negative criteria steepened the penalty for padding by 147% on one set and 16% on the other (RubricRobustness).
- UNKNOWN is counted apart from pass and fail.
- Prefer a judge that returns findings which code turns into the verdict over one that returns a bare score: asked for a 0-1 rating five times, a model gives five numbers (Mastra).

### Validating it

A judge is a classifier, and it is validated like one.

- Label outputs by hand, passes and fails both, before seeing the judge's verdict, and report agreement on those blind labels.
  Showing labelers a verifier's reasoning flipped 16.6% of their outcome labels, nearly all to failures it pointed out, and raised kappa from 0.39 to 0.63 (CUA-verifiers): a second, informed pass may correct labels, and its agreement is reported beside the blind one.
  Husain: 100-200 labels per criterion, split into a few used as prompt examples, a dev part to tune on and a test part run once, with 30-50 passes and 30-50 fails in each of dev and test.
  Reading the judge's disagreements and editing its prompt is tuning, so it happens on the dev part only: a judge tuned to 80% agreement on 15 labels reached 51.9% on the full 54 (PROCTOR).
  Twenty labels can expose a broken judge and cannot certify a good one.
- Draw the labels from every arm and subject the judge will grade, at random or stratified by true label and boundary cases, never by the judge's own verdict.
  One judge's agreement ran from 96.9% on one agent's runs to 83.1% on two others' (WebArena-Pro), and another agreed 96.7% on a natural sample and 74.0% on a boundary-stratified one (MemCalib).
- Label against task success.
  Judges matched human satisfaction ratings closely while satisfaction did not track success at all (GAUGE).
- Have two people label the same sample apart and read the judge against their agreement with each other: a judge as close to each of them as they are to one another is at the ceiling the labels allow, and a bar above that ceiling cannot be met (CUA-verifiers, GDPval).
  Compute it on every sampled item: dropping the items people split on raised one human reference from 87.3% to 98.1% (Decision-models).
  Before counting a judge-label disagreement against the judge, recheck a sample of them blind with fuller evidence: on 100 such disagreements one fact-checking judge was right 76% of the time and the crowd labels 19% (SAFE).
- Report two rates, named by what they count, per arm and per criterion: fails caught and passes cleared.
  Raw agreement misleads when one class is rare (Husain): when 5% of outputs fail, a judge that always says pass agrees 95% of the time.
  A reply with no verdict is a miss in both rates: one verifier setup agreed at kappa 0.671 on the items it judged but left 67 of 189 without a verdict, and counting them put it at 0.048 (Veritas).
- Fix the bar before tuning, such as both rates at 0.9 on the held-out labels (PATTERNS); one team set its targets in advance and met them on a frozen test set (Spec-gap).
  A judge that misses the bar is changed one factor at a time (model, evidence, examples, rubric text), each change kept only if it beats the current judge on the dev labels: a stronger model traded false passes for false fails with kappa improving only modestly (CUA-verifiers), and GPT-4 agreed with human labels least of four judges on one QA set (PoLL).
  A change to the judge is accepted when chance-corrected agreement rises and the rate of failed runs it passes does not (CUA-verifiers).
- Measure fails caught on known-bad outputs first.
  Judges lean toward pass: when they departed from the criteria, most of 13 judges were estimated to answer "correct" more often than not, and dummy answers such as "Yes" and "Sure" fooled some (Thakur).
- Stress it: take a good output and negate, delete or pad a quarter or more of it, and require the verdict to fall (RubricRobustness), by more than an edit of the same size where nothing matters moves it: deleting critical sentences moved one judge's score 0.40, deleting equally long non-critical ones 0.19, and a plain re-judge 0.13 (DecodingTrust-Lab).
  Then make changes that must not move the verdict, such as a fake citation or a note that the answer was revised (CALM).
  Run it once with the task removed: one judge passed 98.9% of runs with no instruction given, grading how finished they looked (AgentHorizon).
- For a judge of agent trajectories, look at precision first: no web-agent judge exceeded 70% precision, and the one examined per agent overestimated the success of nearly every agent (AgentRewardBench).
- Grade the same outputs twice.
  Stable verdicts are not valid verdicts, but unstable ones are noise to subtract: byte-identical judge calls replayed the next day returned the same ranking 78% of the time, same-day replays no better (Unstable).
- Read the judge's stated reasons on the failures, not only its verdicts, and treat a right verdict for a wrong reason as an error to fix (Lifecycle): of the steps strong judges flagged, people agreed with where far more often than with why (Counsel).
- Regrade the stored outputs, or a sample, with a judge from another family, and treat a gain or ranking that changes under the swap as unresolved: rejudging one system's answers moved a selected version's held-out gain from +2.74 to -0.15 points (Memory-gains), while elsewhere rankings held (DREAM).
- A judge or test set that chose among candidates (best-of-n, an optimizer, a keep-if-better loop) does not score the winner: selection pushes outputs toward where that grader is wrong, and one verifier's best-of-n accuracy rose up to 400 samples and then fell (Cobbe).
- Revalidate after any change to the judge's prompt, examples or model, and on each new task: compare old and new judge on the same stored outputs by the share of verdicts that flip, since batching moved AUROC against labels by at most 0.033 while changing 11-22% of decisions (Judged-in-company).

A judge you cannot validate (no labels, no time) is still usable for a blind before/after comparison, with three duties: you read every output it graded, you name each verdict you disagree with, and you check whether its winners are simply the longer outputs.

### Pairwise comparison

For a subjective quality with no correct answer, show the judge two outputs and ask which is better.
Run both orders and count a win only when both agree; one judge kept its verdict on 65% of swapped pairs and another on 24% (Zheng).
Offer a tie, and count the ties: on answers built to be equal, pairwise judges still picked a winner (Tripathi).
Where each output can be judged alone, do that: making the weaker answer more assertive, verbose or flattering flipped about 35% of pairwise verdicts against 9% of absolute scores, on open-ended answers (Tripathi); on other tasks pairwise judging was the more accurate, so on a new task validate both protocols on labels (Tampered-ML).
Report the judge's agreement with labels by the gap between the two outputs, and trust it only at gaps as small as the arms you compare: agreement with people ran from 53.2% under a 2-point gap to 90.9% above 10 points (ReFigBench).
A small gap between two judged arms is unresolved, and averaging several judges does not resolve it, because their errors are shared: on close pairs one gate picked the worse agent 31% of the time, and four judges averaged did the same (GAUGE).
A panel of judges or a vote over samples is validated on the labels like one judge and kept only if it beats the best single call: a three-family panel of smaller judges agreed with human labels better than GPT-4 alone on three QA sets (PoLL), while self-consistency and a panel both scored below one call at a higher cost (Root-cause).
