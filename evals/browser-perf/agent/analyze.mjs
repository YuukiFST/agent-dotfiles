#!/usr/bin/env node
// Prints the agent layer's tables as Markdown and applies the overall rules in README.md.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { median, seededRandom, quantile, wilson } from "../lib/stats.mjs";

const flags = process.argv.slice(2);
const out = join(resolve(flags.includes("--out") ? flags[flags.indexOf("--out") + 1] : join(tmpdir(), "browser-perf-out")), "agent");
const results = readdirSync(out).flatMap((arm) => readdirSync(join(out, arm)).flatMap((task) => readdirSync(join(out, arm, task)).map((rep) => join(out, arm, task, rep, "result.json")).filter(existsSync).map((file) => JSON.parse(readFileSync(file, "utf8")))));
const arms = ["axi", "harness-raw", "harness-recipe", "hybrid"].filter((arm) => results.some((r) => r.arm === arm));
const tasks = [...new Set(results.map((r) => r.task))].sort();
const usable = results.filter((r) => !r.inconclusive);
const table = (headers, rows) => console.log([`| ${headers.join(" | ")} |`, `|${headers.map(() => "---").join("|")}|`, ...rows.map((row) => `| ${row.join(" | ")} |`)].join("\n") + "\n");
const percent = (value) => (value === null ? "n/a" : `${(value * 100).toFixed(0)}%`);

console.log("### Pass by task\n");
table(["task", ...arms], tasks.map((task) => [task, ...arms.map((arm) => { const runs = usable.filter((r) => r.arm === arm && r.task === task); return `${runs.filter((r) => r.pass).length}/${runs.length}`; })]));

console.log("### Totals\n");
table(
  ["arm", "runs", "inconclusive", "contaminated", "pass", "95% CI", "median $", "total $", "median wall s", "median tool calls", "median browser calls", "runs that used the arm's tool"],
  arms.map((arm) => {
    const all = results.filter((r) => r.arm === arm);
    const runs = usable.filter((r) => r.arm === arm);
    const passes = runs.filter((r) => r.pass).length;
    const [low, high] = wilson(passes, runs.length);
    return [arm, all.length, all.length - runs.length, all.filter((r) => r.contaminated).length, percent(passes / runs.length), `${percent(low)}-${percent(high)}`, (median(runs.map((r) => r.costUsd)) ?? 0).toFixed(3), runs.reduce((sum, r) => sum + (r.costUsd ?? 0), 0).toFixed(2), Math.round(median(runs.map((r) => r.wallMs)) / 1000), median(runs.map((r) => r.toolCalls)), median(runs.map((r) => r.browserCalls)), `${runs.filter((r) => r.ownToolCalls).length}/${runs.length}`];
  }),
);

// Whole tasks are resampled because runs of one task share pages and failure modes, so runs are not independent.
function differenceBetween(arm, rival) {
  const random = seededRandom(11);
  const rate = (name, chosen) => {
    const runs = chosen.flatMap((task) => usable.filter((r) => r.arm === name && r.task === task));
    return runs.filter((r) => r.pass).length / runs.length;
  };
  const stats = Array.from({ length: 4000 }, () => {
    const chosen = tasks.map(() => tasks[Math.floor(random() * tasks.length)]);
    return rate(arm, chosen) - rate(rival, chosen);
  });
  return { point: rate(arm, tasks) - rate(rival, tasks), low: quantile(stats, 0.025), high: quantile(stats, 0.975) };
}

// The rules compare arms task by task, so they hold only on a full grid of usable runs from one model.
const cells = arms.flatMap((arm) => tasks.map((task) => ({ arm, task, runs: usable.filter((r) => r.arm === arm && r.task === task).length })));
const fullCell = Math.max(0, ...cells.map((cell) => cell.runs));
const shortCells = cells.filter((cell) => cell.runs < fullCell || cell.runs === 0);
const models = [...new Set(usable.map((r) => [...(r.model ?? [])].sort().join(" + ") || "unknown"))];
const comparable = cells.length > 0 && shortCells.length === 0 && models.length === 1;

if (!comparable) {
  console.log("### No verdict\n");
  if (shortCells.length) table(["arm", "task", "usable runs", "needed"], shortCells.map((cell) => [cell.arm, cell.task, cell.runs, Math.max(fullCell, 1)]));
  if (models.length !== 1) console.log(`Usable runs come from ${models.length} models (${models.join("; ") || "none"}); the rules need one.\n`);
  console.log("Rerun `agent/run.mjs` to fill the grid, then analyze again.\n");
}

if (comparable) console.log("### Rules\n");
const axiMedian = median(usable.filter((r) => r.arm === "axi").map((r) => r.costUsd));
for (const arm of arms.filter((name) => comparable && name !== "axi")) {
  const { point, low, high } = differenceBetween(arm, "axi");
  const misses = tasks.filter((task) => {
    const passes = (name) => usable.filter((r) => r.arm === name && r.task === task && r.pass).length;
    return passes("axi") >= 4 && passes(arm) <= 1;
  });
  const costRatio = median(usable.filter((r) => r.arm === arm).map((r) => r.costUsd)) / axiMedian;
  const all = results.filter((r) => r.arm === arm);
  const inconclusive = (all.length - usable.filter((r) => r.arm === arm).length) / all.length;
  const contaminated = all.filter((r) => r.contaminated).length;
  const offTool = usable.filter((r) => r.arm === arm && !r.ownToolCalls).length / usable.filter((r) => r.arm === arm).length;
  console.log(`**${arm}:** pass minus axi ${(point * 100).toFixed(1)} points (95% CI by task ${(low * 100).toFixed(0)} to ${(high * 100).toFixed(0)}), rule 1 ${point >= -0.05 ? "holds" : "FAILS"}; MISS tasks ${misses.length ? misses.join(", ") : "none"}, rule 2 ${misses.length ? "FAILS" : "holds"}; median cost ratio ${costRatio.toFixed(2)}, rule 3 ${costRatio <= 1.25 ? "holds" : "FAILS"}; contaminated ${contaminated}, inconclusive ${percent(inconclusive)}, off-tool ${percent(offTool)}, rule 4 ${!contaminated && inconclusive <= 0.05 && offTool <= 0.05 ? "holds" : "FAILS"}.\n`);
}

// README, "Is the hybrid better": one verdict per rival and dimension. Ratios are hybrid over rival.
// A task whose cell has no finite value on either side drops out of the ratio instead of turning it into 0 or NaN.
function ratioCi(rival, value) {
  const taskMedian = (arm, task) => median(usable.filter((r) => r.arm === arm && r.task === task).map(value).filter(Number.isFinite));
  const ratios = tasks.map((task) => [taskMedian("hybrid", task), taskMedian(rival, task)]).filter(([mine, theirs]) => Number.isFinite(mine) && Number.isFinite(theirs) && theirs > 0).map(([mine, theirs]) => mine / theirs);
  if (!ratios.length) return { point: null, low: null, high: null };
  const random = seededRandom(13);
  const stats = Array.from({ length: 4000 }, () => median(ratios.map(() => ratios[Math.floor(random() * ratios.length)])));
  return { point: median(ratios), low: quantile(stats, 0.025), high: quantile(stats, 0.975) };
}

if (comparable && arms.includes("hybrid")) {
  console.log("### Hybrid against each rival\n");
  const passVerdict = ({ point, low }) => (low > 0 ? "better" : point < -0.05 ? "WORSE" : "no measurable difference");
  const ratioVerdict = ({ point, low, high }) => (point === null ? "no data" : high < 1 ? "better" : low > 1.1 ? "WORSE" : "no measurable difference");
  const interval = ({ point, low, high }) => (point === null ? "n/a" : `${point.toFixed(2)} [${low.toFixed(2)}, ${high.toFixed(2)}]`);
  const rows = arms.filter((arm) => arm !== "hybrid").map((rival) => {
    const pass = differenceBetween("hybrid", rival);
    const cost = ratioCi(rival, (r) => r.costUsd);
    const wall = ratioCi(rival, (r) => r.wallMs);
    const verdicts = [passVerdict(pass), ratioVerdict(cost), ratioVerdict(wall)];
    const overall = verdicts.includes("no data") ? "no verdict" : verdicts.includes("WORSE") ? "not better" : verdicts.includes("better") ? "BETTER" : "no measurable difference";
    return [rival, `${(pass.point * 100).toFixed(1)} pts [${(pass.low * 100).toFixed(0)}, ${(pass.high * 100).toFixed(0)}]`, verdicts[0], interval(cost), verdicts[1], interval(wall), verdicts[2], overall];
  });
  table(["rival", "pass difference", "accuracy", "cost ratio", "cost", "wall ratio", "speed", "overall"], rows);
}

console.log("### Failed checks\n");
const failures = usable.filter((r) => !r.pass);
table(["arm", "task", "failed checks", "runs"], Object.entries(Object.groupBy(failures, (r) => `${r.arm}|${r.task}|${r.reportError ?? Object.entries(r.checks).filter(([, ok]) => !ok).map(([name]) => name).join(", ")}`)).map(([key, runs]) => [...key.split("|"), runs.length]).sort());
