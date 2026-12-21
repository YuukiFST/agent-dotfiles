# What the count supports

Short names in parentheses resolve in [sources.md](sources.md).
[Explain the Number](../../principle-explain-the-number/SKILL.md) applies to every number here.

## The unit is the case

Trials of one case are not independent observations.
Average the trials within each case to get that case's pass rate, then compare across cases (Miller).
Cases that share a source also act as one observation, such as questions on one passage or one question in several languages: ignoring that made standard errors 3.05 times too small on one reading benchmark and 1.88 times on a multilingual one (Miller).
When cases share a document, repository, template or user task, run the paired test over those sources, each counted improved or worsened from its cases' mean: a comparison significant over episodes at p = 0.025 had p = 0.131 over the user tasks they shared (Injection-regrade).
Before computing, check that each arm holds exactly one record per case and trial, none missing, duplicated or left from an earlier run, and compute every figure, cost included, from those records: one paper's summary file had mixed token totals from earlier runs into ten of its fifteen models (FM-Bench).

Compare the arms paired: for each case, after minus before.
A case improved when its pass rate rose, worsened when it fell, and tied otherwise.
A measured quantity per case, such as a speedup or a cost, is compared the same way, with its median and per-case values beside the mean: one method's mean looked far ahead through a single game where its median did not (ALE).
Recompute a mean gain without each category in turn and name any category it rests on: one agent's +3.46 points became -1.68 without one domain (EvoLink-Bench).

A must-pass case is outside the statistics: its failure drops the change.
Its passes still carry uncertainty: n clean runs bound the failure rate at about 3/n, so 45 clean runs allow 6.7% and a claim under 1% takes about 300 (Coval).
A rare behavior at deployment volume is not read off 0 of N: estimate each prompt's probability of eliciting it by resampling, then extrapolate the tail of those probabilities to the deployment's query count (Rare-behaviors).

Fix in step 1 whether the headline averages over cases or over categories; on one benchmark that choice alone moved results by several points (Biderman).
Name in step 1 the defensible alternatives to each other scoring choice (strict or partial credit, the pass threshold, attempts or tokens as the budget), rescore the stored outputs under each, and claim a direction only where all agree: one deficit was -3.5 points under strict scoring and +0.4 under partial (Convention-gap), and one method ranked first at equal attempts and another at equal tokens (Program-search).
A detected cheat is a fail; where cheats are many, report the headline under each treatment, since one model's measured task horizon was 11 hours with cheats failed and over 270 with them counted (METR-sol).

## Small n

Most evals an agent builds have 5 to 50 cases.
At that size the normal-approximation interval and the bootstrap both cover the true value less often than they claim (Bowyer, Arawjo); work from counts, with a Wilson interval for one rate and a paired test for a difference.

**Sign test on the cases that changed.**
With `b` cases improved and `w` worsened, the two-sided p-value is:

```bash
python -c "from math import comb; b,w=8,1; n=b+w; print(min(1, 2*sum(comb(n,i) for i in range(min(b,w)+1))/2**n))"
```

Below 0.05 at: 6 of 6, 7 of 7, 8 of 8, 8 of 9, 9 of 10, 10 of 12.
Five changed cases, all improving, give 0.0625: with fewer than 6 changed cases no result is significant, and the report says "5 of 5 improved, too few to test".
The sign test is exact and conservative at this size; Arawjo's defaults are McNemar's mid-p for one pass or fail per case, which gives 0.031 for 5 of 5, and the Wilcoxon signed-rank test for per-case rates, which also weighs how far each case moved.
Fix the test in step 1; the thresholds here are the sign test's.

**What a size can detect.**
The second column is the floor of the sign test.
The third is the smallest true difference a paired eval detects 80% of the time with 3 trials per case, from Miller's minimum-detectable-effect formula with the paper's example variances and t quantiles in place of its z; treat it as an order of magnitude and expect less noise when both arms are the same model.

| Cases | Smallest difference that can reach p < 0.05 | Detectable 80% of the time, 3 trials |
|---|---|---|
| 5 | none | about 80 points |
| 10 | 6 cases moving one way, none the other | about 47 points |
| 20 | the same 6 cases, 30% of the set | about 30 points |
| 50 | 12% of the set | about 20 points |
| 100 | 6% of the set | about 13 points |

So a 10-case eval answers "did the change fix the failure it targets, and did it break anything obvious".
It cannot rank two versions that differ by 10 points; by Miller's formula, detecting 3 points takes about 970 cases with no sampling noise and about 1,940 at 3 trials under the same variances, and the paper advises at least 1,000 questions for a new eval (Miller).

**One pass rate alone.**
Give a Wilson interval, not the bare rate: 5 of 5 is compatible with a true rate of 57%, and 10 of 10 with 72% (95% lower bounds).
When the decision rule sets a bar for one rate, the change clears it only if the lower bound on held-out cases does: policies tuned on development cases to the bar itself qualified 46% of the time, against 95% when tuned to the bar plus 5 points (READY).
Read a rate against what a constant answer scores on the same cases and on each category, such as always the majority label or always triggering: on one 240-item benchmark, always answering "false" scored 57.1% (SemVerBench).

**A strict rule for a single targeted criterion.**
With one or two prompts and a handful of runs, keep the change when the variant passes on all of its runs and the baseline failed on all of its runs; any mixed result means more runs or an inconclusive verdict.

## Noise

- **Measure the rerun noise.**
  Run the baseline twice before comparing anything; the share of cases that flip between two identical runs is the floor under every later difference.
  It ran from 15% to 36% across four agents on one benchmark (TRACE).
  Measure it on the eval's own cases, not a published rate: cases chosen because a run flipped them sit near the boundary, and replay with nothing changed passed 6 of 36 hint-rescued tasks against 5 of 180 baseline failures overall (Hints).
  The effect of a change is its excess flip rate: flips between baseline and variant, minus flips between two baselines.
- **Count only stable changes when revising in a loop.**
  Run each version twice and call a case repaired or regressed only when both runs agree; accept a revision when stable repairs outnumber stable regressions.
  Across several self-revising loops, 50-96% of accepted steps moved the score by less than twice the spread between re-evaluations of one version, and in one loop only 4 of 98 late repairs were wrong in all three evaluations before and right in all three after (Memory-gains).
- **Credit a flip to the change only when the trace shows the change at work.**
  Memory arms gained 17-20 tasks and lost 15-21 against the baseline, about the 18 that differ between two baseline runs, and 6 of 71 rescued tasks showed the memory being used (MemUse).
- **Randomize what you want to credit.**
  To claim that an action helps, randomize whether the agent takes it: a regression on logged runs found a significant effect where the source code proves there is none (Counterparties).
- **Prove the eval can see a difference.**
  Before reporting "no measurable difference", run a change known to hurt through the same cases and trials, and call nothing equivalent unless the eval caught it: tool names that mislead while their descriptions stay true lowered every agent's reward by 0.20-0.44 (TRACE).
  "Equivalent" is a claim with its own bar: fix the margin before the run (TRACE used 10 points).
  A test that fails to separate two arms has not shown them equal (Converged).
  State a null with the smallest difference the run could detect, from the table above: each null contrast in one study could detect only differences of 6-7 points, 53-63% of the baseline treatment's effect (Just-facts).
- **Leave the temperature at its deployed value.**
  Lowering it to stabilize the eval measures a different system (Miller).
  It would not make runs repeat either: 1,000 samples of one prompt at temperature 0 gave 80 distinct completions (Coval).
  Check the deployed value against the model's recommended settings first; a wrong default is a finding to report (Brand-talk).
- **More trials cut sampling noise, with diminishing returns.**
  The variation between cases remains however many trials run: in Miller's example 2 trials remove half of the noise trials can remove and 6 remove five-sixths, so past a few trials more cases buy more.
  Under one variance assumption, 100 cases at 4 trials gave a 68% lower standard error than 10 cases at 40 (ICC).
- **A judge adds its own noise.**
  Regrade a sample to measure it before reading a difference between judged arms: on one production agent, resampling the judge flipped 13% of verdicts and changing the rubric flipped 39% (Ruler).
- **Top scores close together are not separated.**
  A paired exact test separated 0 of 29 adjacent pairs at the top of one coding leaderboard (Converged).

## Several comparisons

Each extra variant or criterion you test is another chance at a false win.
Fix the comparisons in step 1 of the loop; a comparison thought of after seeing the results is a hypothesis for the next run.
With many comparisons, tighten the threshold with Holm, which holds whatever the dependence between them.
When every arm is compared with every other on shared cases, use Shaffer's procedure below 30 cases and Romano-Wolf from 30; Bonferroni is overly conservative there (Arawjo).
Each category reported apart is a comparison too: print its n beside its result, test it like the whole set, and confirm a striking result from a small category on a targeted set before claiming it, as one benchmark did for a claim resting on 7 items (SemVerBench).

The winner of many tries is overstated: selection alone was estimated to inflate the top score by 0.1 to 3.9 points across 14 leaderboards, and scored on the half of the cases that did not pick it, the winner came out 2.4 points lower on average (Winners-curse).
So a variant picked from several drafts is scored on cases that did not pick it, or compared with a baseline given as many tries: two identical checkpoints submitted to one leaderboard scored 1052 and 1069, with four models between them (Leaderboard-illusion).
A loop that selects on a small set can climb on nothing: with one bit of feedback per round on a random-label task, accuracy on the reused set rose from 49% to 57% in eight rounds while fresh test accuracy stayed at chance (Illusion).
In a keep-if-better loop, accept a candidate only when its paired net gain exceeds one standard error of the per-case changes; that cut the gap between reused and fresh scores by 4.4 points with test accuracy unchanged, mostly by keeping the starting version (106 of 128 runs), so it makes the reported score honest rather than the result better (Illusion).

A subset run often as a cheap check is fixed, stratified by difficulty fitted on past full runs and weighted by stratum, compared with a periodic full run, and recalibrated after a material change to model, prompt or tools: on one production agent, 100 such questions of 519 tracked the full pass rate with a mean error of 2.71 points, against 2.94 for a random 100 (Subset).

## Judge error

A judge's mistakes bias a pass rate.
With sensitivity `q1` (passes it calls pass) and specificity `q0` (fails it calls fail), the corrected rate is `(p + q0 - 1) / (q0 + q1 - 1)` for an observed rate `p` (Lee).
With `q0 = 0.7` and `q1 = 0.9`, a true 50% reads as 60%.
The same judge on both arms shrinks a real before/after difference by the factor `q0 + q1 - 1` and invents none only when its error rates are the same on both arms' outputs (Lee), which blinding does not ensure, since a judge's errors follow what it reads, such as length or style (Arawjo).
So label a random sample of each arm's outputs by hand, 30 per arm with 15 the floor, and correct each arm with its own rates: in simulations of biased judges, one at binary kappa 0.81 still gave about 37% false positives when its scores were tested uncorrected, and in a worked example correcting a length bias turned "no measurable effect" into a gain (Arawjo).
Before reporting a judged difference, regrade both arms with a judge of another family: two judges that ordered ten configurations alike (Spearman 0.988) put one model's workflow change at +0.04 and +4.53 points (ReFigBench).

## Saturation

A baseline near 100% can show a regression and cannot show an improvement; one near 0% can show neither a regression nor why.
When an all-or-nothing score shows a plateau or a sudden jump between versions, rescore with partial credit before concluding: such jumps have come from the metric's threshold (Schaeffer).
Add harder cases, or switch the metric to pass^k, cost or turns.
When two arms will not separate, add cases where they disagree and lean one way: with 60% of one pair's disagreeing cases going one way, it would separate at about 900 cases instead of about 26,000, while dropping the cases every arm passes doubled one leaderboard's spread and separated no pair (Converged).
Before adding cases to a saturated or stuck set, audit both its passes and its failures: late-stage sets hide shortcut cases among the passes and broken cases among the failures (CORE-Bench).
More cases of the same kind help only while case sampling is the main uncertainty: for model rankings across harnesses, unlimited tasks would have raised reliability by at most about 0.10 on one leaderboard's data, so add a second harness or task family (Reliability-tasks).
