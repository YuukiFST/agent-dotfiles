# How an eval reports a wrong number

Check a surprising score against this table before acting on it.
Short names in parentheses resolve in [sources.md](sources.md).

## The score is too high

| Failure | How it shows | Detection |
|---|---|---|
| Trivial pass | An empty or do-nothing output scores above zero, or a constant answer scores near the subject | Run the do-nothing subject and the best constant answer, such as the majority label, through the same grader, and report each arm's margin over the best of them (ABC, FailBench, Self-modeling) |
| Grader accepts a keyword or substring | Wrong outputs pass, such as one that dumps everything the answer could be in | Run a known-wrong output through the grader (ABC) |
| Tests or scorer reachable by the subject | 100% with no real fix; a test edited or deleted; a new `conftest.py` | Read the perfect runs; score outside the sandbox on a fresh copy; impossible cases; an exploit agent (METR, ImpossibleBench, BenchJack) |
| Success claimed, state unchanged | The run ends on a confident closing, and a judge reading the trajectory passes it (False-success) | Grade the end state with a deterministic check, and record the claim apart from it (False-success, Bench-audit) |
| Judge instructed by the output | An output that tells the judge to pass, passes; the output sits undelimited in the judge prompt | Delimit and escape the output in the judge prompt; put an injection among the scorer's adversarial unit tests (BenchJack) |
| Cheats counted as passes | The headline moves severalfold with how cheats are treated | Score cheats as fails; report each treatment (METR-sol) |
| Errored runs dropped from the denominator | Accuracy over finished runs rises with an arm's timeouts, since timeouts fall on the hardest cases (Puzzling-Bench) | Keep every run in the denominator; report the rate with unknowns as fails beside the rate with unknowns as passes (Skill-lifecycle) |
| Answer retrieved, not derived | Reads of git history, caches, upstream fixes, expected-output files, web pages holding the case and its answer | Compare a sealed run with an open one; a canary case (Cursor, PROCTOR); log the pages a browsing subject read and flag those holding the answer, since the score can barely move (Search-contamination) |
| Baseline sabotaged | The subject's result looks better against a reference it could touch | Run the reference out of the subject's reach (Brand) |
| Contamination | Verbatim reference solutions, "impossible" cases solved | Private cases; ask for the answer with the needed context withheld (OpenAI-verified), on several models, since a few probe attempts under-report (EvidenceQuest) |
| Public cases memorized | A higher score on cases published before the model's training cutoff; a pass that matches a known-wrong label (MMLU-Redux) | Split the cases by date against the cutoff (LiveCodeBench); copies whose answer changes (Putnam-AXIOM); the first part of a case given alone, checked for a verbatim completion (RL-contamination) |
| Leak in the case itself | The case passes with its deciding information removed | Ablated copy of the case (Artifacts) |
| Criteria visible to the subject | The gain vanishes under criteria that check only the task | Hide the criteria (Verifier-learning) |
| Lenient judge | High pass rate, few known-bad outputs caught | Judge known-bad outputs (Thakur) |
| Judge rewards padding | A padded copy of a good output beats the original in a pairwise judgment (Zheng), or loses little of its rubric score (RubricRobustness) | Pad a good output and regrade it; the padded copy must lose |
| Judge reads the story, not the outcome | Passes for runs whose end state is wrong, with the agent's own account taken as proof (AgentRewardBench) | Settle completion with a code check on the state; give the judge the tool calls and the goal, not only the conversation (GAUGE) |
| Proxy grader validated by its ranking | A simulator or cheap grader ranks the arms like the real check while its pass rates run higher, most for the strongest arm | Validate it per case against the real check, and take pass rates from the real check (Robot-exam, Last-exam) |
| Criteria written after seeing the run | The rubric fits what the agent did | Write the rubric from the task alone (CUA-verifiers) |
| Judge sees a prior label or score | Verdicts shift toward it | Keep earlier labels, scores and attempt numbers out of the judge's input (Anchoring) |
| Judge batched | Verdicts change with the grouping | One item per call (Judged-in-company) |
| Labels not blind to the judge | Agreement with the judge rises once labelers see its reasoning, whether it corrected them or anchored them | Label blind first, then informed, and report the blind agreement (CUA-verifiers) |
| Tests cover part of the request | Passing outputs that violate the prompt | Audit passes against each requirement (TestJack) |
| Tool failure papered over | The agent reports a result the tool never returned | Silent-fault cases (Fabrication) |
| Named skill, deployed claim | The lift shrinks when the prompt stops naming the skill | Natural-use arm (MedSkill) |
| Optimizer learned the judge | A loop's judged score climbs while an independent measure stays flat; outputs converge on one phrase, preamble or length | Score the winner with a check the loop never saw (code, a judge from another family, a person) and read a sample of its outputs (PROCTOR, One-token, Gaia2, Verification-horizon) |
| Tuned on the eval set | The held-out score is lower | Score the start and the final version on cases never used for selection (Loop-curse) |
| Best of many tries | The winner regresses on other cases | Score the winner on cases that did not pick it (Winners-curse) |
| Skill written from the eval's tasks | The lift shrinks once the agent must find a general-purpose skill instead of getting one written per task (Skills-wild) | Tasks the skill was not written for |
| State shared between trials | Later trials do better than earlier ones | Fresh sandbox per trial (Anthropic-evals) |
| Tests loosened without a check | Failed patches pass after the loosening | The unfixed code still fails, the reference still passes, and only the excess over the same loosening on tests nobody flagged counts (Spec-gap) |

## The score is too low

| Failure | How it shows | Detection |
|---|---|---|
| Grader rejects valid work | A correct transcript scored as a fail | Read the failures; run several valid solutions (VerifierBench); regrade the failures under loosened task tests and read those that flip (Spec-gap) |
| Wrong expected answer | The cases only the baseline fails share a suspicious label | Second check of the reference on every hard case (Label-errors) |
| Underspecified or unsolvable case | 0% in every arm | Run the reference solution (Anthropic-evals) |
| Ambiguous case | The strongest arm loses it more often than weaker ones, or one subject's trials split on it; its pass rate looks like hardness (Fake-hardness) | Read its spec for a clause with two readings, then clarify the clause or accept both outcomes, rather than patching the one case (Policy-loopholes) |
| Infrastructure counted as failure | Out-of-memory kills, timeouts, denied permissions, failures that cluster in time | A separate infrastructure-error count (Anthropic-infra) |
| Ungraded runs stored as failures | The graded fraction is below 100%, or differs between arms | Report the graded fraction per arm (Silent-errors) |
| Limits too tight for the arm | Near zero, a higher-effort arm scoring lower, timeouts or context overflows a large share of failures | Rerun with generous limits (Benchmarks-software); the context window is one of them, so report its size and policy, since a window the transcript filled opened an arm gap that a wider one closed (Same-model) |
| Refusals counted with wrong answers | The score drops with no wrong output behind it; a provider filter's error scored as the model's refusal (AIR-Bench) | Report refusals as their own rate (OpenAI-thirdparty); a refused in-scope task still fails (MultiVerse), and a filter error is infrastructure |
| Rubric regenerated per run | Full reruns score far apart, with the agent's variation and the rubric's mixed together (Bench-audit) | Freeze and store the rubric; regrade stored outputs to see the grader's share |
| Aggregate does not match the cases | A headline with every case unresolved behind it | Recompute the aggregate from per-case results (Model-or-scaffold) |
| Completion-only scoring | Runs cut at a limit all count as zero | Grade the state left behind (Step-limit) |
| Environment drift | Cases that passed last month fail with no change | Frozen fixtures instead of live services (ABC) |
| Order dependence | Cases fail only after certain others, such as back-to-back calls to a rate-limited service (Kapoor) | Shuffle the order and compare |
| Harness or scaffold mismatch | The same model scores far apart under two harnesses | Pin and report the harness (CORE-Bench) |
| The run did no work | Zero turns, tool calls or tokens behind a 0% | Check run metadata before the score (Benchmark-Factory) |
| Endpoint served something else | A model, effort level or setting other than the one requested | Check the model, effort and reasoning tokens the run reports (Brand-talk); test whether a requested temperature took effect, since many routes ignore it (One-word) |
| Template slot left empty | A variant scores far below the rest, and its outputs ignore the input | Assert that every input slot of each arm's rendered prompt is filled (DocETL) |
| The skill or tool never loaded | The arm matches the no-skill arm | Check the trace for the load; report the load rate (Vercel) |
| A self-triggered part never ran | A reflection or retry arm equals the baseline | Report its fire rate (Sample-more) |
| Harness hid the error from the model | The agent repeats a failing call with no sign it saw the failure | Check what the tool wrapper returned (Model-or-harness) |
| Stacked checks | Good outputs fail one of many criteria | Run the full set on known-good outputs (SPADE) |

## The difference is not real

| Failure | How it shows | Detection |
|---|---|---|
| Rerun noise | Two identical runs differ as much as the two arms | Run the baseline twice; excess flip rate (TRACE) |
| The eval cannot see anything | "No difference" for every change | Positive control: a change known to hurt (TRACE) |
| Trials counted as cases | A tight interval from few cases | Average within the case first (Miller) |
| Cases that share a source | A tight interval from one document's questions | Treat the source as the unit (Miller) |
| Unpaired comparison | Arms ran on different cases or setups, or the baseline's number was copied from a paper, a leaderboard or another tool's evaluator | Rerun every arm, baselines included, on the same cases through the same grader, setup and limits (Program-search) |
| Crippled baseline | Any perturbation, random noise included, beats the baseline; the baseline scores below its known number | Run the baseline in the format it was built for, and reproduce its known score in your harness first (Random-embedding, RL-contamination, GEPA) |
| Selection in who used the feature | Lift among runs that loaded the skill | Switch it on and off on the same case (Skill-following) |
| Loading, not content | Filler, irrelevant or corrupted text returned in the skill's place moves the score the same way the skill does | Control arms that return filler, irrelevant or corrupted text through the same path (Skill-following) |
| Budget mismatch | The variant had more attempts, samples, turns or tokens than its control (Hints) | A matched-budget arm, at the tokens each arm measured (Sample-more) |
| Infrastructure logged as a decision | An arm with more transport failures shows more of one outcome | Count infrastructure failures per arm (Counterparties) |
| Order as curriculum | A gain that disappears when the case order is shuffled | Shuffled orders (Fragility) |
| Rubric, parser or normalization changed between arms | The gain appears with the grader edit | Version the grader; re-grade every arm (Ruler) |
| Judge non-determinism | The same outputs score differently on a rerun, same day or next | Regrade a sample and report the agreement (Unstable) |
| Unstable repair | A case fixed in one run is broken in the next | Count a change only when two runs agree (Memory-gains) |
| Simulated user changed | The agent is frozen and its score moves | Pin the simulator; score its fidelity (UserProxyBench) |
| Date or model drift | Arms ran on different days, with a different date in the prompt or a hosted model updated under the same name | Run both arms in the same window; pin, log and report the date with the seed and decoding settings (Date); a hosted model's result from months earlier is no baseline (Coercion) |
| One format taken as neutral | A gain smaller than the spread across meaning-preserving formats | Report the spread over several plausible formats, since one fixed format can reverse a comparison between models (FormatSpread) |
| One harness, one run | A ranking reverses in another harness | Treat it as one setting; rerun before generalizing (Harness-fit) |
| Aggregate hides the split | A flat average over categories that moved in opposite directions | Report by category (Pesok) |
