#!/usr/bin/env node
// Lab layer: no LLM. Measures planted faults through each tool on isolated Chrome instances and appends one JSON line
// per measurement to <out>/lab.jsonl. Finished measurements are kept, so a rerun fills in what is missing.
// Run:     node lab/run.mjs --out <dir> [--reps 12] [--seed 7] [--blocks lcp,cls] [--visibility]
// Analyze: node lab/analyze.mjs --out <dir>
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { launchChrome } from "../lib/chrome.mjs";
import { startFixture } from "../lib/fixture.mjs";
import { seededRandom, shuffle } from "../lib/stats.mjs";
import { axiDebug, axiHeap, axiLighthouse, axiTrace, countInstances, failedAudits } from "./axi_probe.mjs";
import { axiClient, bperfClient, harnessClient, shell } from "./tools.mjs";

const flags = process.argv.slice(2);
const flag = (name, fallback) => (flags.includes(`--${name}`) ? flags[flags.indexOf(`--${name}`) + 1] : fallback);
const out = resolve(flag("out", join(tmpdir(), "browser-perf-lab")));
const reps = Number(flag("reps", "12"));
const seed = Number(flag("seed", "7"));
const only = flag("blocks")?.split(",");
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const dose = (scenario, xs, key, extra = {}) => xs.map((x) => ({ scenario, params: { [key]: x }, x, settle: Math.max(3, x / 1000 + 2), ...extra }));
const TRACE_TOOLS = ["axi", "harness-trace", "harness-observer", "hybrid"];

const BLOCKS = {
  lcp: { tools: TRACE_TOOLS, cells: dose("lcp", [200, 800, 1600, 3200], "heroDelay") },
  ttfb: { tools: TRACE_TOOLS, cells: dose("ttfb", [100, 400, 1200], "docDelay") },
  cls: { tools: TRACE_TOOLS, cells: dose("cls", [0, 60, 150, 300], "shift") },
  inp: { tools: TRACE_TOOLS, cells: dose("inp", [100, 300, 600], "block", { interact: true }) },
  longtask: { tools: TRACE_TOOLS, cells: dose("longtask", [200, 600, 1500], "block") },
  subparts: {
    tools: TRACE_TOOLS,
    cells: [
      { x: "ttfb", params: { docDelay: 1200, loadDelay: 100, imageDelay: 100, renderDelay: 0 } },
      { x: "load_delay", params: { docDelay: 50, loadDelay: 1200, imageDelay: 100, renderDelay: 100 } },
      { x: "load_duration", params: { docDelay: 50, loadDelay: 100, imageDelay: 1200, renderDelay: 100 } },
      { x: "render_delay", params: { docDelay: 50, loadDelay: 100, imageDelay: 100, renderDelay: 1200 } },
    ].map((cell) => ({ ...cell, scenario: "subparts", settle: 4 })),
  },
  renderblock: { tools: TRACE_TOOLS, cells: dose("renderblock", [300, 900], "cssDelay") },
  throttle: {
    tools: ["axi", "harness-trace", "hybrid"],
    cells: [
      { x: "baseline", scenario: "throttle", params: { kb: 500 }, settle: 6 },
      { x: "slow4g-cpu4", scenario: "throttle", params: { kb: 500 }, settle: 12, cpu: 4, network: "Slow 4G" },
    ],
  },
  flood: { tools: ["axi", "harness-default", "harness-pump", "hybrid"], cells: [{ x: 800, scenario: "flood", params: { requests: 800, logs: 800 }, settle: 4 }] },
  leak: { tools: ["axi", "harness-default", "harness-pump", "hybrid"], cells: dose("leak", [2000, 20000], "count") },
  lighthouse: { tools: ["axi", "lighthouse-cli", "hybrid"], reps: 5, cells: [{ x: "planted", scenario: "a11y", params: {} }] },
  "lighthouse-perf": { tools: ["lighthouse-cli", "hybrid"], reps: 3, cells: [{ x: 800, scenario: "lcp", params: { heroDelay: 800 } }] },
  overhead: { tools: TRACE_TOOLS, cells: [{ x: "clean", scenario: "clean", params: {}, settle: 3 }] },
};

const logFile = join(out, "lab.jsonl");
mkdirSync(out, { recursive: true });
const finished = new Set(existsSync(logFile) ? readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line).key) : []);

const fixture = await startFixture();
const home = mkdtempSync(join(tmpdir(), "bp-harness-"));
const scratch = mkdtempSync(join(tmpdir(), "bp-scratch-"));
const chromes = { axi: await launchChrome({ port: 9522 }), harness: await launchChrome({ port: 9523 }), hybrid: await launchChrome({ port: 9526 }) };
const axi = axiClient(chromes.axi.url, "bplab");
const harness = harnessClient(chromes.harness.url, "bplab", home);
const hybridHome = mkdtempSync(join(tmpdir(), "bp-harness-"));
const hybrid = bperfClient(chromes.hybrid.url, "bphybrid", hybridHome, scratch);

async function measure(tool, block, cell, rep) {
  const request = { url: fixture.url, settle: cell.settle, cpu: cell.cpu, network: cell.network };
  if (tool === "axi") {
    if (block === "flood") return axiDebug(axi, request);
    if (block === "leak") {
      const heapPath = join(scratch, `axi-${cell.x}-${rep}.heapsnapshot`);
      return { ...(await axiHeap(axi, { url: fixture.url, heapPath })), instances: finishHeap(heapPath) };
    }
    if (block === "lighthouse") {
      const reportDir = mkdtempSync(join(scratch, "lh-"));
      return axiLighthouse(axi, { url: fixture.url, reportDir });
    }
    return axiTrace(axi, { ...request, interact: cell.interact ? "Add to cart" : undefined });
  }
  if (tool === "hybrid") return hybridRun(block, cell);
  if (tool === "lighthouse-cli") {
    const path = join(scratch, `lh-cli-${rep}.json`);
    const port = new URL(chromes.harness.url).port;
    const call = await shell("npx", ["-y", "lighthouse@latest", fixture.url, `--port=${port}`, "--output=json", `--output-path=${path}`, "--quiet", "--preset=desktop", "--throttling-method=provided", "--only-categories=accessibility,seo,best-practices,performance"], { timeout: 180_000 });
    if (!existsSync(path)) return { error: call.output.slice(-400) };
    const report = JSON.parse(readFileSync(path, "utf8"));
    return { audits: failedAudits(report), performance_score: report.categories.performance?.score ?? null, lcp_ms: report.audits["largest-contentful-paint"]?.numericValue ?? null, tool_ms: call.wallMs, output_chars: call.output.length };
  }
  const pump = tool === "harness-pump";
  if (block === "flood") return harnessRun({ mode: "debug", pump, url: fixture.url, settle: cell.settle });
  if (block === "leak") {
    const heapPath = join(scratch, `${tool}-${cell.x}-${rep}.heapsnapshot`);
    const parsed = await harnessRun({ mode: "heap", pump, url: fixture.url, heap_path: heapPath });
    return { ...parsed, instances: finishHeap(heapPath) };
  }
  if (block === "lighthouse") return { error: "no Lighthouse in browser-harness" };
  return harnessRun({ mode: tool === "harness-trace" ? "trace" : "observer", ...request, interact: cell.interact ? "buy" : undefined });
}

// Start-up cost of the first and of a later call, with no page work: what one more tool call costs an agent.
async function coldStart() {
  const emit = (tool, phase, rep, ms) => appendFileSync(logFile, `${JSON.stringify({ key: `coldstart|${phase}|${tool}|${rep}`, block: "coldstart", x: phase, tool, rep, result: { tool_ms: ms } })}
`);
  for (let rep = 0; rep < 5; rep++) {
    await axi.stop();
    emit("axi", "cold", rep, (await axi.call("pages")).wallMs);
    emit("axi", "warm", rep, (await axi.call("pages")).wallMs);
    await harness.stop();
    emit("harness", "cold", rep, (await harness.raw("print(page_info())")).wallMs);
    emit("harness", "warm", rep, (await harness.raw("print(page_info())")).wallMs);
    await hybrid.stop();
    fixture.show("clean");
    emit("hybrid", "cold", rep, (await hybrid.call("debug", fixture.url, "--settle", "0")).wallMs);
    emit("hybrid", "warm", rep, (await hybrid.call("debug", fixture.url, "--settle", "0")).wallMs);
  }
}

// A headed Chrome, because a background tab only exists there. Opens a visible window for about a minute.
async function visibility() {
  const headed = { axi: await launchChrome({ port: 9524, headed: true }), harness: await launchChrome({ port: 9525, headed: true }) };
  const headedAxi = axiClient(headed.axi.url, "bpvis");
  const headedHarness = harnessClient(headed.harness.url, "bpvis", home);
  const headedHybrid = bperfClient(headed.harness.url, "bpvishybrid", hybridHome, scratch);
  const emit = (tool, x, rep, result) => appendFileSync(logFile, `${JSON.stringify({ key: `visibility|${x}|${tool}|${rep}`, block: "visibility", x, tool, rep, result })}
`);
  const facts = "() => JSON.stringify({ vis: document.visibilityState, frames: window.__frames, lcp: performance.getEntriesByType('largest-contentful-paint').length, fcp: performance.getEntriesByName('first-contentful-paint').length })";
  try {
    for (let rep = 0; rep < 5; rep++) {
      fixture.show("visibility");
      await headedAxi.call("newpage", fixture.url, "--background", "--no-snapshot");
      await sleep(3000);
      const background = await headedAxi.call("eval", facts);
      emit("axi", "background", rep, { raw: background.output.slice(0, 200) });
      await headedAxi.call("newpage", fixture.url, "--no-snapshot");
      await sleep(3000);
      const front = await headedAxi.call("eval", facts);
      emit("axi", "front", rep, { raw: front.output.slice(0, 200) });
      for (const activate of [false, true]) emit("harness", activate ? "front" : "background", rep, (await headedHarness.probe({ mode: "visibility", url: fixture.url, activate })).parsed);
      emit("hybrid", "default", rep, (await headedHybrid.call("trace", fixture.url)).parsed);
    }
  } finally {
    await headedAxi.stop();
    await headedHarness.stop();
    await headedHybrid.stop();
    await headed.axi.stop();
    await headed.harness.stop();
  }
}

async function hybridRun(block, cell) {
  const settle = String(cell.settle ?? 3);
  const conditions = [...(cell.cpu ? ["--cpu", String(cell.cpu)] : []), ...(cell.network ? ["--network", cell.network] : [])];
  const argv = {
    flood: ["debug", fixture.url, "--settle", settle],
    leak: ["heap", fixture.url],
    lighthouse: ["lighthouse", fixture.url],
    "lighthouse-perf": ["lighthouse", fixture.url, "--performance"],
  }[block] ?? ["trace", fixture.url, "--settle", settle, ...conditions, ...(cell.interact ? ["--click", "#buy"] : [])];
  const call = await hybrid.call(...argv);
  const waited = ["trace", "debug"].includes(argv[0]) ? Number(settle) * 1000 : 0;
  const shared = { tool_ms: call.wallMs - waited, output_chars: call.output.length };
  if (call.parsed.error) return { error: String(call.parsed.error).slice(0, 400), ...shared };
  if (block === "leak") return { ...shared, instances: { count: call.parsed.constructors.find((row) => row.name === "LeakyRecord")?.count ?? 0 } };
  if (block === "lighthouse" || block === "lighthouse-perf") return { ...shared, audits: call.parsed.failed.map((audit) => audit.id), performance_score: call.parsed.scores.performance ?? null, lcp_ms: call.parsed.lcp_ms ?? null };
  return { ...call.parsed, ...shared };
}

async function harnessRun(request) {
  const call = await harness.probe(request);
  return { ...call.parsed, tool_ms: call.wallMs - (request.settle ?? 0) * 1000, output_chars: call.output.length };
}

function finishHeap(path) {
  if (!existsSync(path)) return null;
  try {
    const bytes = statSync(path).size;
    const instances = countInstances(path, "LeakyRecord");
    rmSync(path, { force: true });
    return { bytes, count: instances };
  } catch (error) {
    return { invalid: String(error).slice(0, 200) };
  }
}

try {
  console.log(`lab: ${chromes.axi.version}, out ${out}`);
  const random = seededRandom(seed);
  for (const [block, spec] of Object.entries(BLOCKS)) {
    if (only && !only.includes(block)) continue;
    for (let rep = 0; rep < (spec.reps ?? reps); rep++) {
      const jobs = shuffle(spec.tools.flatMap((tool) => spec.cells.map((cell) => ({ tool, cell }))), random);
      for (const { tool, cell } of jobs) {
        const key = `${block}|${cell.x}|${tool}|${rep}`;
        if (finished.has(key)) continue;
        const truth = fixture.show(cell.scenario, cell.params);
        const startedAt = Date.now();
        let result;
        try {
          result = await measure(tool, block, cell, rep);
        } catch (error) {
          result = { error: String(error).slice(0, 400) };
        }
        await sleep(100);
        const served = fixture.requests();
        const record = { key, block, x: cell.x, tool, rep, truth, result, collected: fixture.collected(), served: served.filter((r) => r.path !== "/").length, requests: served.filter((r) => r.path !== "/" && !r.path.startsWith("/api/item/")).slice(0, 12), startedAt, wallMs: Date.now() - startedAt };
        appendFileSync(logFile, `${JSON.stringify(record)}\n`);
        console.log(key, result.error ? `ERROR ${result.error}` : "ok");
      }
    }
  }
  if (!only || only.includes("coldstart")) await coldStart();
  if (flags.includes("--visibility")) await visibility();
} finally {
  await axi.stop();
  await harness.stop();
  await hybrid.stop();
  await chromes.axi.stop();
  await chromes.harness.stop();
  await chromes.hybrid.stop();
  await fixture.stop();
  rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  rmSync(hybridHome, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
