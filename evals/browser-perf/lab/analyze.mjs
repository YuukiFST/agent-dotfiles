#!/usr/bin/env node
// Prints the lab's tables as Markdown. Applies the per-metric rules in README.md against the axi baseline.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { bootstrapDiffCi, fitLine, median, quantile } from "../lib/stats.mjs";

const flags = process.argv.slice(2);
const out = resolve(flags.includes("--out") ? flags[flags.indexOf("--out") + 1] : join(tmpdir(), "browser-perf-out"));
const records = readFileSync(join(out, "lab.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
const of = (block, tool, x) => records.filter((r) => r.block === block && (tool === undefined || r.tool === tool) && (x === undefined || r.x === x));
const round = (value, digits = 0) => (value === null || value === undefined || Number.isNaN(value) ? "n/a" : Number(value).toFixed(digits));
const table = (headers, rows) => console.log([`| ${headers.join(" | ")} |`, `|${headers.map(() => "---").join("|")}|`, ...rows.map((row) => `| ${row.join(" | ")} |`)].join("\n") + "\n");
const lastCollected = (record, kind) => record.collected.filter((c) => c.kind === kind).at(-1);

const METRICS = [
  { title: "LCP vs planted image delay", block: "lcp", value: (r) => r.result.lcp_ms, truth: (r) => r.x },
  { title: "TTFB vs planted document delay", block: "ttfb", value: (r) => r.result.ttfb_ms, truth: (r) => r.x },
  { title: "INP vs handler self-time", block: "inp", value: (r) => r.result.inp_ms, truth: (r) => lastCollected(r, "handler")?.ms },
  { title: "Long task vs task self-time", block: "longtask", value: (r) => r.result.long_task_ms ?? (r.result.tbt_ms ? r.result.tbt_ms + 50 : null), truth: (r) => lastCollected(r, "task")?.ms },
  { title: "CLS vs closed-form geometry", block: "cls", value: (r) => r.result.cls, truth: (r) => lastCollected(r, "cls")?.expected, unit: "", digits: 4 },
  { title: "FCP vs planted CSS delay", block: "renderblock", value: (r) => r.result.fcp_ms, truth: (r) => r.x },
];

function metricTable(metric) {
  const tools = [...new Set(of(metric.block).map((r) => r.tool))].sort();
  const digits = metric.digits ?? 0;
  const baseline = of(metric.block, "axi");
  const axiError = baseline.filter((r) => typeof metric.value(r) === "number" && typeof metric.truth(r) === "number").map((r) => Math.abs(metric.value(r) - metric.truth(r)));
  const rows = tools.map((tool) => {
    const all = of(metric.block, tool);
    const valid = all.filter((r) => typeof metric.value(r) === "number" && typeof metric.truth(r) === "number" && !r.result.error);
    const points = valid.map((r) => [metric.truth(r), metric.value(r)]);
    const fit = points.length > 2 ? fitLine(points) : null;
    const absolute = valid.map((r) => Math.abs(metric.value(r) - metric.truth(r)));
    const spread = Math.max(...valid.length ? [...new Set(valid.map((r) => r.x))].map((x) => { const at = valid.filter((r) => r.x === x).map(metric.value); return quantile(at, 0.75) - quantile(at, 0.25); }) : [0]);
    const [low, high] = tool === "axi" ? [null, null] : bootstrapDiffCi(absolute, axiError);
    const obtained = valid.length / all.length;
    const excess = median(absolute) - median(axiError);
    const margin = Math.max(metric.digits ? 0.005 : 20, 0.05 * median(valid.map((r) => metric.truth(r))));
    const matches = tool === "axi" ? "baseline" : obtained >= 0.95 && (!fit || Math.abs(fit.slope - 1) <= 0.05) && excess <= margin ? "yes" : "NO";
    return [tool, `${valid.length}/${all.length}`, fit ? round(fit.slope, 3) : "n/a", fit ? round(fit.intercept, digits) : "n/a", fit ? round(fit.residualSd, digits ? digits : 1) : "n/a", round(median(absolute), digits), round(spread, digits), tool === "axi" ? "" : `${round(median(absolute) - median(axiError), digits)} [${round(low, digits)}, ${round(high, digits)}]`, matches];
  });
  console.log(`### ${metric.title}\n`);
  table(["tool", "obtained", "slope", "intercept", "residual SD", "median abs err", "worst cell IQR", "err minus axi [95% CI]", "matches axi"], rows);
}

for (const metric of METRICS) metricTable(metric);

console.log("### LCP subparts: dominant phase and its error against the planted delay\n");
{
  const planted = { ttfb: "docDelay", load_delay: "loadDelay", load_duration: "imageDelay", render_delay: "renderDelay" };
  const rows = [...new Set(of("subparts").map((r) => r.tool))].sort().flatMap((tool) =>
    Object.keys(planted).map((phase) => {
      const runs = of("subparts", tool, phase);
      const withPhases = runs.filter((r) => r.result.phases);
      const correct = withPhases.filter((r) => Object.entries(r.result.phases).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1))[0][0] === phase);
      const errors = withPhases.map((r) => Math.abs((r.result.phases[phase] ?? 0) - r.truth[planted[phase]]));
      return [tool, phase, `${withPhases.length}/${runs.length}`, `${correct.length}/${runs.length}`, round(median(errors))];
    }),
  );
  table(["tool", "planted dominant", "phases returned", "dominant correct", "median abs err ms"], rows);
}

console.log("### Throttling reached the page\n");
{
  const rows = [...new Set(of("throttle").map((r) => r.tool))].sort().map((tool) => {
    const work = (x) => of("throttle", tool, x).map((r) => lastCollected(r, "work")?.ms).filter(Number.isFinite);
    const lcp = (x) => of("throttle", tool, x).map((r) => r.result.lcp_ms).filter(Number.isFinite);
    const failures = of("throttle", tool).filter((r) => r.result.error).length;
    return [tool, failures, round(median(work("baseline"))), round(median(work("slow4g-cpu4"))), round(median(work("slow4g-cpu4")) / median(work("baseline")), 2), round(median(lcp("baseline"))), round(median(lcp("slow4g-cpu4")))];
  });
  table(["tool", "errors", "work ms base", "work ms 4x", "ratio", "LCP base", "LCP Slow 4G + 4x"], rows);
}

console.log("### Debugging under load: 800 requests, 800 console lines\n");
{
  const rows = [...new Set(of("flood").map((r) => r.tool))].sort().map((tool) => {
    const runs = of("flood", tool);
    const seen = median(runs.map((r) => r.result.requests_seen ?? 0));
    const failed = median(runs.map((r) => r.truth.failed.filter((path) => (r.result.failed ?? []).some((line) => line.includes(path))).length));
    const errors = median(runs.map((r) => r.truth.errors.filter((error) => (r.result.console_errors ?? []).includes(error)).length));
    return [tool, runs.length, `${round(seen)}/${runs[0].truth.requests}`, `${failed}/3`, `${errors}/2`, round(median(runs.map((r) => r.result.tool_ms ?? 0))), round(median(runs.map((r) => r.result.output_chars ?? 0)))];
  });
  table(["tool", "runs", "requests seen", "failed found", "console errors found", "tool ms", "output chars"], rows);
}

console.log("### Heap snapshot\n");
{
  const rows = [...new Set(of("leak").map((r) => r.tool))].sort().flatMap((tool) =>
    [...new Set(of("leak", tool).map((r) => r.x))].map((x) => {
      const runs = of("leak", tool, x);
      const exact = runs.filter((r) => r.result.instances?.count === x).length;
      return [tool, x, `${exact}/${runs.length}`, round(median(runs.map((r) => r.result.tool_ms ?? 0))), runs.find((r) => r.result.instances === null) ? "no snapshot" : ""];
    }),
  );
  table(["tool", "planted instances", "exact count", "tool ms", "note"], rows);
}

console.log("### Lighthouse: planted audits found\n");
{
  const rows = [...new Set(of("lighthouse").map((r) => r.tool))].sort().map((tool) => {
    const runs = of("lighthouse", tool);
    const found = runs.map((r) => r.truth.audits.filter((id) => (r.result.audits ?? []).includes(id)).length);
    return [tool, runs.length, `${median(found)}/${runs[0].truth.audits.length}`, round(median(runs.map((r) => r.result.tool_ms ?? 0))), round(median(runs.map((r) => r.result.output_chars ?? 0)))];
  });
  table(["tool", "runs", "median found", "tool ms", "output chars"], rows);
  const perf = of("lighthouse-perf");
  if (perf.length) console.log(`Lighthouse CLI performance category on the LCP page (800 ms planted): ${perf.map((r) => `${r.tool} score ${r.result.performance_score}, LCP ${round(r.result.lcp_ms)} ms`).join("; ")}. axi's \`lighthouse\` passes no performance category.\n`);
}

console.log("### Cost of a clean-page measurement\n");
{
  const rows = [...new Set(of("overhead").map((r) => r.tool))].sort().map((tool) => {
    const runs = of("overhead", tool);
    return [tool, runs.length, round(median(runs.map((r) => r.result.lcp_ms))), round(median(runs.map((r) => r.result.tool_ms))), round(median(runs.map((r) => r.result.output_chars)))];
  });
  table(["tool", "runs", "LCP ms", "tool ms", "output chars"], rows);
}

console.log("### Start-up\n");
{
  const rows = ["axi", "harness", "hybrid"].flatMap((tool) => ["cold", "warm"].map((x) => { const runs = of("coldstart", tool, x); return [tool, x, runs.length, round(median(runs.map((r) => r.result.tool_ms)))]; }));
  table(["tool", "call", "runs", "median ms"], rows);
}

console.log("### Hidden tab, headed Chrome\n");
for (const record of of("visibility").sort((a, b) => a.tool.localeCompare(b.tool) || String(a.x).localeCompare(String(b.x)) || a.rep - b.rep)) if (record.rep === 0) console.log(`- ${record.tool} ${record.x}: ${JSON.stringify(record.result).slice(0, 200)}`);
