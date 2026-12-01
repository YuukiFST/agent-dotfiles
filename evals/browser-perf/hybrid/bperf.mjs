#!/usr/bin/env node
// One command for performance work: browser-harness captures from the real Chrome, the DevTools trace engine analyzes offline.
// Every command prints one JSON object, kept short because an agent pays for its output in tokens.
//   bperf trace <url> [--cpu 4] [--network "Slow 4G"] [--mobile] [--settle 3] [--click <css>] [--warm]
//   bperf insight <Name> [--trace <path>]
//   bperf debug <url> [--settle 3]
//   bperf heap <url> [--class <Name>]
//   bperf lighthouse <url> [--performance [--mobile]]
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const WORK_DIR = resolve(process.env.BPERF_DIR ?? ".bperf");
const LAST_TRACE = join(WORK_DIR, "last-trace.json");

function sh(command, input) {
  return new Promise((done) => {
    const child = spawn(command, { shell: true, stdio: ["pipe", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => done({ code, output }));
    child.stdin.end(input ?? "");
  });
}

async function capture(request) {
  const req = JSON.stringify(request).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None");
  const driver = readFileSync(join(here, "driver.py"), "utf8");
  const { output } = await sh(`"${process.env.BPERF_HARNESS ?? "browser-harness"}"`, `REQ = ${req}\n${driver}`);
  const line = output.split("\n").find((text) => text.startsWith("BPERF "));
  const parsed = line ? JSON.parse(line.slice(6)) : { error: output.slice(-400) };
  if (parsed.error) throw new Error(parsed.error);
  return parsed;
}

async function loadEngine() {
  const base = "chrome-devtools-mcp/build/src";
  await import(`${base}/utils/polyfill.js`);
  const { DevTools } = await import(`${base}/third_party/index.js`);
  const { parseRawTraceBuffer, getInsightOutput } = await import(`${base}/processors/PerformanceTrace.js`);
  // The server does this at start-up; without it every insight fails with "No LanguageSelector instance exists yet."
  DevTools.I18n.DevToolsLocale.DevToolsLocale.instance({ create: true, data: { navigatorLanguage: "en-US", settingLanguage: "en-US", lookupClosestDevToolsLocale: (locale) => locale } });
  DevTools.I18n.i18n.registerLocaleDataForTest("en-US", {});
  return { parseRawTraceBuffer, getInsightOutput };
}

async function analyze(path, { parseRawTraceBuffer }) {
  const result = await parseRawTraceBuffer(readFileSync(path));
  if (result.error) throw new Error(`trace engine: ${result.error}`);
  return result;
}

const ms = (micros) => (micros === undefined || micros === null ? null : Math.round(micros / 100) / 10);
const shortUrl = (url) => (url && url.length > 120 ? `${url.slice(0, 117)}...` : url);

function summarize(result, engine) {
  const sets = [...result.insights.values()];
  const main = sets.find((set) => set.navigation) ?? sets[0];
  const data = result.parsedTrace.data;
  const lcp = main.model.LCPBreakdown;
  const fcp = main.navigation ? data.PageLoadMetrics.metricScoresByFrameId.get(main.frameId)?.get(main.navigation)?.get("FCP") : null;
  const fcpTs = fcp?.event?.ts ?? main.bounds.min;
  const longTasks = result.parsedTrace.traceEvents.filter((e) => e.name === "RunTask" && e.ph === "X" && e.dur > 50000 && e.ts + e.dur >= fcpTs && (!main.navigation || e.pid === main.navigation.pid)).map((e) => e.dur / 1000);
  const interaction = sets.map((set) => set.model.INPBreakdown?.longestInteractionEvent).find(Boolean);
  const cluster = main.model.CLSCulprits?.worstCluster;
  const element = main.id && lcp?.lcpMs ? engine.getInsightOutput(result, main.id, "LCPBreakdown").output?.match(/LCP element \((.*?)(?:, nodeId|\))/)?.[1] : null;
  const subparts = lcp?.subparts;
  const part = (name) => (subparts?.[name] ? ms(subparts[name].range) : null);
  const failing = sets.flatMap((set) =>
    Object.entries(set.model)
      .filter(([, model]) => model.state === "fail")
      .map(([name, model]) => ({ name, set: set.id, ...(model.wastedBytes ? { wasted_kb: Math.round(model.wastedBytes / 1024) } : {}) })),
  );
  return {
    lcp_ms: ms(lcp?.lcpMs === undefined ? undefined : lcp.lcpMs * 1000),
    lcp_element: element ?? null,
    lcp_url: shortUrl(lcp?.lcpRequest?.args.data.url) ?? null,
    phases: subparts ? { ttfb: part("ttfb"), load_delay: part("loadDelay"), load_duration: part("loadDuration"), render_delay: part("renderDelay") } : null,
    fcp_ms: fcp ? ms(fcp.timing) : null,
    ttfb_ms: part("ttfb"),
    cls: cluster?.clusterCumulativeScore ?? 0,
    inp_ms: interaction ? ms(interaction.dur) : null,
    tbt_ms: Math.round(longTasks.reduce((sum, duration) => sum + duration - 50, 0)),
    long_task_ms: longTasks.length ? Math.round(Math.max(...longTasks) * 10) / 10 : null,
    render_blocking: (main.model.RenderBlocking?.renderBlockingRequests ?? []).map((r) => shortUrl(r.args.data.url)),
    failing_insights: failing,
    trace: LAST_TRACE,
    next: failing.length ? "bperf insight <name> explains one" : "bperf insight <name>: LCPBreakdown, CLSCulprits, INPBreakdown, ForcedReflow, ImageDelivery",
  };
}

function networkFromTrace(path) {
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  const urls = new Map();
  const failed = [];
  for (const event of parsed.traceEvents ?? parsed) {
    const data = event.args?.data;
    if (event.name === "ResourceSendRequest") urls.set(data.requestId, data.url);
    else if (event.name === "ResourceReceiveResponse" && data.statusCode >= 400) failed.push(`${data.statusCode} ${urls.get(data.requestId)}`);
    else if (event.name === "ResourceFinish" && data.didFail) failed.push(`failed ${urls.get(data.requestId)}`);
  }
  return { seen: urls.size, failed };
}

function constructors(path) {
  const snapshot = JSON.parse(readFileSync(path, "utf8"));
  const { node_fields: fields, node_types: types } = snapshot.snapshot.meta;
  const [typeAt, nameAt, sizeAt] = ["type", "name", "self_size"].map((field) => fields.indexOf(field));
  const objectType = types[0].indexOf("object");
  const table = new Map();
  for (let i = 0; i < snapshot.nodes.length; i += fields.length) {
    if (snapshot.nodes[i + typeAt] !== objectType) continue;
    const name = snapshot.strings[snapshot.nodes[i + nameAt]];
    const row = table.get(name) ?? { name, count: 0, self_kb: 0 };
    row.count++;
    row.self_kb += snapshot.nodes[i + sizeAt] / 1024;
    table.set(name, row);
  }
  return [...table.values()].map((row) => ({ ...row, self_kb: Math.round(row.self_kb) })).sort((a, b) => b.count - a.count);
}

const failedAudits = (report) => Object.values(report.audits).filter((audit) => audit.score === 0).map((audit) => ({ id: audit.id, title: audit.title }));
const categoryScores = (report) => Object.fromEntries(Object.values(report.categories).map((category) => [category.id, category.score]));

// Audits the loaded page without the reload that navigation mode needs, which is what keeps it at about 2 s.
async function lighthouseSnapshotAudit() {
  const base = "chrome-devtools-mcp/build/src";
  await import(`${base}/utils/polyfill.js`);
  const { puppeteer, lighthouseSnapshot } = await import(`${base}/third_party/index.js`);
  const browser = process.env.BU_CDP_URL ? await puppeteer.connect({ browserURL: process.env.BU_CDP_URL, defaultViewport: null }) : await puppeteer.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  try {
    await page.goto(target, { waitUntil: "load" });
    const flags = { formFactor: "desktop", screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, onlyCategories: ["accessibility", "seo", "best-practices"] };
    const { lhr } = await lighthouseSnapshot(page, { flags });
    return { scores: categoryScores(lhr), failed: failedAudits(lhr) };
  } finally {
    await page.close();
    await (process.env.BU_CDP_URL ? browser.disconnect() : browser.close());
  }
}

// The performance category needs a real navigation; the bundled Lighthouse exits silently on it, so the full CLI runs it.
async function lighthouseNavigationCli() {
  const report = join(WORK_DIR, "lighthouse.json");
  const port = process.env.BU_CDP_URL ? ` --port=${new URL(process.env.BU_CDP_URL).port}` : "";
  const preset = args.includes("--mobile") ? "" : " --preset=desktop";
  const run = await sh(`"${process.execPath}" "${join(here, "node_modules/lighthouse/cli/index.js")}" "${target}"${port}${preset} --output=json "--output-path=${report}" --quiet --throttling-method=provided --disable-full-page-screenshot --only-categories=performance`);
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(report, "utf8"));
  } catch {
    throw new Error(`lighthouse wrote no report: ${run.output.slice(-300)}`);
  }
  return { scores: categoryScores(parsed), lcp_ms: parsed.audits["largest-contentful-paint"]?.numericValue, failed: failedAudits(parsed), report };
}

const args = process.argv.slice(2);
const [command, target] = args;
const flag = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const number = (name) => (flag(name) === undefined ? undefined : Number(flag(name)));
mkdirSync(WORK_DIR, { recursive: true });

const COMMANDS = {
  async trace() {
    await capture({ mode: "trace", url: target, cpu: number("cpu"), network: flag("network"), settle: number("settle") ?? 3, click: flag("click"), mobile: args.includes("--mobile"), warm: args.includes("--warm"), trace_path: LAST_TRACE });
    const engine = await loadEngine();
    return summarize(await analyze(LAST_TRACE, engine), engine);
  },
  async insight() {
    const engine = await loadEngine();
    const result = await analyze(flag("trace") ?? LAST_TRACE, engine);
    const set = [...result.insights.values()].find((candidate) => target in candidate.model);
    if (!set) return { error: `no insight ${target} in this trace`, available: [...new Set([...result.insights.values()].flatMap((candidate) => Object.keys(candidate.model)))] };
    const { output, error } = engine.getInsightOutput(result, set.id, target);
    return { insight: target, state: set.model[target].state, text: error ?? output };
  },
  async debug() {
    const tracePath = join(WORK_DIR, "debug-trace.json");
    const { console_errors } = await capture({ mode: "debug", url: target, settle: number("settle") ?? 3, trace_path: tracePath });
    const requests = networkFromTrace(tracePath);
    rmSync(tracePath, { force: true });
    const LIMIT = 50;
    return { requests_seen: requests.seen, failed_total: requests.failed.length, failed: requests.failed.slice(0, LIMIT), console_errors_total: console_errors.length, console_errors: console_errors.slice(0, LIMIT) };
  },
  async heap() {
    const heapPath = join(WORK_DIR, "last.heapsnapshot");
    await capture({ mode: "heap", url: target, settle: number("settle") ?? 1, heap_path: heapPath });
    const table = constructors(heapPath);
    rmSync(heapPath, { force: true });
    const wanted = flag("class");
    return wanted ? { constructors: table.filter((row) => row.name === wanted) } : { constructors: table.slice(0, 15) };
  },
  async lighthouse() {
    return args.includes("--performance") ? lighthouseNavigationCli() : lighthouseSnapshotAudit();
  },
};

if (!COMMANDS[command] || !target) {
  console.log(JSON.stringify({ error: "usage: bperf trace|debug|heap|lighthouse <url>, or bperf insight <Name>" }));
  process.exit(2);
}
try {
  console.log(JSON.stringify(await COMMANDS[command](), (_key, value) => (value === null ? undefined : value)));
} catch (error) {
  console.log(JSON.stringify({ error: String(error.message ?? error).slice(0, 400) }));
  process.exit(1);
}
