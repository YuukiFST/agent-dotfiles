# Browser performance tool eval

Can `browser-harness` take over the performance, Lighthouse and DevTools work now routed to `chrome-devtools-axi`, so the agent carries one browser tool instead of two?

`GLOBAL.md`, `skills/yuu-mode/SKILL.md` and `skills/web-perf/` route that work to axi.
Commit `3678fc1` justified the split with a matched run of ten browsing tasks; it never measured performance work.
This eval measures it, in two layers.

## Layers

**Lab** (`lab/`, no LLM) asks whether each tool *can* produce the right number.
It plants faults of known size in a local site and reads them back through each tool, ten repetitions per cell in seeded random order.
Truth never comes from a measured tool: `lib/fixture.mjs` takes it from server-side delays and logs, and from the page timing itself or computing closed-form geometry.
Each tool gets its own isolated Chrome of the same binary and flags.
The browser-harness probe gets its strongest fair shot: the same trace categories and throttling profiles axi uses, and a parser for what axi takes from the DevTools trace engine.

**Agent** (`agent/`) asks whether an agent *does* get the right answer, and at what cost.
Twelve tasks, `claude -p`, graded from `report.json` against hidden truth with one deterministic check per claim, never from the agent's own account.
Parameters are seeded per task and repetition, so every arm meets the same pages.

| Arm | Skills | Stands for |
|-----|--------|------------|
| `axi` | `web-perf`, `chrome-devtools-axi` | Today's routing |
| `harness-raw` | `browser-harness` | Replacing axi with nothing added |
| `harness-recipe` | `web-perf` with sections 3-5 rewritten, `browser-harness`, the lab's probe as a script | Replacing axi as it would actually ship |
| `hybrid` | `web-perf` with sections 3-5 rewritten for `bperf`, `browser-harness` | One tool: browser-harness drives Chrome, the DevTools trace engine reads the trace offline |

Isolation: `--setting-sources project`, `--strict-mcp-config` and `CLAUDE_CODE_DISABLE_CLAUDE_MDS=1` hide hooks, MCP servers and instructions without touching login files.
User skills stay listed regardless, so no arm gets the Skill tool: each arm's instructions go straight into its system prompt, which measures the tool and leaves skill discovery out.
Each arm's PATH holds only its own tool, and a run whose commands name the other tool is flagged as contaminated.

## Decision rules

Written before any agent run, so results cannot move them.

**Lab, per metric.** A browser-harness route matches axi when all three hold:

1. It returns the metric in at least 95% of attempts.
2. Its dose-response slope against planted truth is within 1 ± 0.05, for metrics with a dose.
3. Its median absolute error exceeds axi's by at most max(20 ms, 5% of truth).

CLS has no unit, so its floor in rule 3 is 0.005 instead of 20 ms, as `lab/analyze.mjs` applies it.

**Agent, overall.** `harness-recipe` can replace axi when all four hold:

1. Its pass rate is at most 5 points below `axi`.
2. No task is a MISS: `axi` passing at least 4 of 5 and the arm passing at most 1 of 5.
3. Its median cost per task is at most 1.25 times `axi`'s.
4. No run is contaminated, at most 5% of runs are inconclusive, and at most 5% never call the arm's own tool.

Otherwise the two tools stay, or the gap gets named and fixed before a rerun.
`harness-raw` passing the same rules means no recipe is needed at all.

A rerun after a change to probes, tasks or recipe replaces the affected runs in every arm.
Scorer changes rescore all runs and get reported.

Statistical power, noted after the rules and without changing them: 12 tasks at 5 repetitions give 60 runs per arm, where one run is 1.7 points.
A 95% Wilson interval on 48 of 60 runs spans 68% to 88%, so a 5-point gap is three runs and sits well inside the noise.
Rule 1 therefore decides on the point estimate alone; report the per-task 95% CI that `agent/analyze.mjs` prints next to it, and read a verdict whose CI crosses -5 points as unsettled.
Rule 2 has the same limit per task: 4 of 5 has a Wilson interval of 38% to 96%.

## Is the hybrid better

Written before the hybrid produced a single measurement.
The hybrid (`hybrid/`, command `bperf`) has to beat `axi` and `harness-raw` separately, on each of three dimensions.
Lab and agent run all arms interleaved in one seeded order, so no arm inherits a quieter machine.

**Accuracy.** Lab: `hybrid` matches `axi` under the per-metric rules above, on every metric, and obtains the heap count and the Lighthouse performance category that `axi` does not.
Agent: pass rate against each rival, with a 95% CI from resampling whole tasks.

**Speed.** Lab: median `tool_ms` of one measurement. Agent: wall seconds per run.

**Cost.** Agent: USD per run, and output characters per measurement in the lab.

For speed and cost, the agent comparison takes the median per task, then the median ratio across tasks, with a 95% CI from resampling whole tasks.

| Verdict | Pass rate | Speed or cost ratio |
|---------|-----------|---------------------|
| Better | CI of the difference above 0 | CI of the ratio entirely below 1 |
| Worse | Point estimate more than 5 points below | CI of the ratio entirely above 1.10 |
| No measurable difference | Otherwise | Otherwise |

`hybrid` may be called better than a rival only when it is better on at least one dimension and worse on none.
No run may be contaminated, at most 5% of runs may be inconclusive, and at most 5% may never call the arm's own tool.
Any other outcome gets reported as it stands, including a loss.

## Run

Needs Node, Chrome, `chrome-devtools-axi`, `browser-harness`, and a Claude Code login for the agent layer.

```bash
(cd hybrid && npm ci --ignore-scripts)                 # the DevTools engine and Lighthouse, pinned
node lab/run.mjs --out <dir> --reps 10 --visibility   # about 90 min; --visibility opens a Chrome window for 1 min
node lab/analyze.mjs --out <dir>
node agent/run.mjs --out <dir> --reps 5 --parallel 3 --spend-cap 60
node agent/analyze.mjs --out <dir>
```

Both runners keep finished work, so a rerun fills in what is missing.
The agent runner also redoes inconclusive runs, and runs whose inputs hash (every arm's kit instructions, `agent/tasks.mjs`, `lab/harness_probe.py`, `hybrid/bperf.mjs`) no longer matches; each `result.json` records that hash, the repo SHA and the versions of `claude`, `chrome-devtools-axi`, `browser-harness` and Chrome.
`agent/analyze.mjs` gives no verdict until every arm and task has the same number of usable runs from one model, and lists the cells short of it.
`node --test` from this directory runs the scorer and statistics tests.
Timing runs in series in the lab; the agent layer runs three sessions at once on a 4-core machine, which task tolerances absorb and which falls evenly on the arms.
