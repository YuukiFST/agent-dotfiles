// chrome-devtools-axi measurement, following skills/web-perf/SKILL.md: open, emulate, perf-start, perf-stop, perf-insight.
// Anything the trace summary leaves out is read the way an agent would, with `eval` on the same page.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const durationOf = (text, label) => {
  // DevTools separates number and unit with a no-break space in some lines.
  const match = text.match(new RegExp(`- ${label}: ([\\d.,]+)\\s(ms|s)\\b`));
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return match[2] === "s" ? value * 1000 : value;
};

export function parseSummary(text) {
  const phases = { ttfb: durationOf(text, "TTFB"), load_delay: durationOf(text, "Load delay"), load_duration: durationOf(text, "Load duration"), render_delay: durationOf(text, "Render delay") };
  const cls = text.match(/- CLS: ([\d.]+)/);
  return {
    lcp_ms: durationOf(text, "LCP"),
    inp_ms: durationOf(text, "INP"),
    cls: cls ? Number(cls[1]) : null,
    ttfb_ms: phases.ttfb,
    phases: Object.values(phases).some((v) => v !== null) ? phases : null,
  };
}

const PAGE_FACTS = `async () => {
  const nav = performance.getEntriesByType('navigation')[0];
  const fcp = performance.getEntriesByName('first-contentful-paint')[0];
  const tasks = await new Promise((done) => {
    const seen = [];
    const observer = new PerformanceObserver((list) => seen.push(...list.getEntries().map((e) => e.duration)));
    observer.observe({ type: 'longtask', buffered: true });
    setTimeout(() => { seen.push(...observer.takeRecords().map((e) => e.duration)); done(seen) }, 50);
  });
  return JSON.stringify({ fcp: fcp ? fcp.startTime : null, ttfb: nav ? nav.responseStart : null, tasks });
}`.replace(/\s*\n\s*/g, " ");

async function pageFacts(axi, total) {
  const call = await axi.call("eval", PAGE_FACTS);
  total(call);
  const json = call.output.replaceAll(String.fromCharCode(92), "").match(/\{"fcp".*\}/)?.[0];
  return json ? JSON.parse(json) : null;
}

async function openFreshPage(axi, total) {
  total(await axi.call("newpage", "about:blank", "--no-snapshot"));
}

async function closeExtraPages(axi) {
  const listed = await axi.call("pages");
  const ids = [...listed.output.matchAll(/^\s*(\d+)[,:\s]/gm)].map((m) => Number(m[1])).sort((a, b) => a - b);
  for (const id of ids.slice(1)) await axi.call("closepage", String(id));
}

export async function axiTrace(axi, { url, cpu, network, settle = 3, interact }) {
  let toolMs = 0;
  let outputChars = 0;
  const total = (call) => {
    toolMs += call.wallMs;
    outputChars += call.output.length;
    return call;
  };
  await openFreshPage(axi, total);
  if (cpu || network) total(await axi.call("emulate", ...(network ? ["--network", network] : []), ...(cpu ? ["--cpu", String(cpu)] : [])));
  const opened = total(await axi.call("open", url));
  let stop;
  if (interact) {
    const uid = opened.output.match(new RegExp(`uid=(\\S+) button "${interact}"`))?.[1];
    if (!uid) throw new Error(`no ${interact} button in: ${opened.output.slice(0, 300)}`);
    total(await axi.call("perf-start", "--no-reload", "--no-auto-stop"));
    total(await axi.call("click", `@${uid}`));
    await sleep(1500);
    stop = total(await axi.call("perf-stop"));
  } else {
    total(await axi.call("perf-start", "--no-auto-stop"));
    await sleep(settle * 1000);
    stop = total(await axi.call("perf-stop"));
  }
  const parsed = parseSummary(stop.output);
  const facts = interact ? null : await pageFacts(axi, total);
  const blocking = interact ? null : total(await axi.call("perf-insight", "NAVIGATION_0", "RenderBlocking"));
  const tasks = facts?.tasks ?? [];
  await closeExtraPages(axi);
  return {
    ...parsed,
    ttfb_ms: parsed.ttfb_ms ?? facts?.ttfb ?? null,
    fcp_ms: facts?.fcp ?? null,
    long_task_ms: tasks.length ? Math.max(...tasks) : null,
    tbt_ms: facts ? tasks.reduce((sum, d) => sum + Math.max(0, d - 50), 0) : null,
    render_blocking: blocking ? [...new Set([...blocking.output.matchAll(/https?:\/\/\S+?\/assets\/[\w.-]+/g)].map((m) => new URL(m[0]).pathname))] : [],
    tool_ms: toolMs,
    output_chars: outputChars,
  };
}

export async function axiDebug(axi, { url, settle = 3.5 }) {
  let toolMs = 0;
  let outputChars = 0;
  const total = (call) => {
    toolMs += call.wallMs;
    outputChars += call.output.length;
    return call;
  };
  await openFreshPage(axi, total);
  total(await axi.call("open", url));
  await sleep(settle * 1000);
  // The CLI cuts one listing near 2 KB whatever --limit says, so a complete list takes pages small enough to fit.
  const lines = [];
  let declared = null;
  for (let page = 0; ; page++) {
    const listing = total(await axi.call("network", "--limit", "30", "--page", String(page)));
    lines.push(...listing.output.split("\n").filter((line) => line.startsWith("reqid=")));
    const position = listing.output.match(/of (\d+) \(Page (\d+) of (\d+)\)/);
    declared = position ? Number(position[1]) : declared;
    if (!position || Number(position[2]) >= Number(position[3])) break;
  }
  const errors = total(await axi.call("console", "--type", "error", "--limit", "100"));
  await closeExtraPages(axi);
  return {
    requests_seen: lines.length - 1,
    requests_declared: declared === null ? null : declared - 1,
    failed: lines.filter((line) => /\[[45]\d\d\]/.test(line)).map((line) => new URL(line.match(/https?:\S+/)[0]).pathname),
    console_errors: ["checkout-failure-early", "checkout-failure-late"].filter((message) => errors.output.includes(message)),
    tool_ms: toolMs,
    output_chars: outputChars,
  };
}

export async function axiHeap(axi, { url, heapPath }) {
  await axi.call("newpage", "about:blank", "--no-snapshot");
  await axi.call("open", url);
  await sleep(1000);
  const call = await axi.call("heap", heapPath);
  await closeExtraPages(axi);
  return { heap_path: heapPath, tool_ms: call.wallMs, output_chars: call.output.length };
}

export async function axiLighthouse(axi, { url, reportDir }) {
  await axi.call("newpage", "about:blank", "--no-snapshot");
  await axi.call("open", url);
  const call = await axi.call("lighthouse", "--output-dir", reportDir);
  await closeExtraPages(axi);
  const name = readdirSync(reportDir).find((file) => file.endsWith(".json"));
  const report = name ? JSON.parse(readFileSync(join(reportDir, name), "utf8")) : null;
  return { audits: report ? failedAudits(report) : [], tool_ms: call.wallMs, output_chars: call.output.length };
}

export const failedAudits = (report) =>
  Object.values(report.audits)
    .filter((audit) => audit.score === 0)
    .map((audit) => audit.id);

// Instances of a constructor in a .heapsnapshot, read from the file alone, so both tools meet the same parser.
export function countInstances(path, className) {
  const snapshot = JSON.parse(readFileSync(path, "utf8"));
  const { node_fields: fields, node_types: types } = snapshot.snapshot.meta;
  const stride = fields.length;
  const typeAt = fields.indexOf("type");
  const nameAt = fields.indexOf("name");
  const objectType = types[0].indexOf("object");
  let count = 0;
  for (let i = 0; i < snapshot.nodes.length; i += stride) {
    if (snapshot.nodes[i + typeAt] === objectType && snapshot.strings[snapshot.nodes[i + nameAt]] === className) count++;
  }
  return count;
}
