// Agent tasks. Parameters come from a seed shared across arms, so every arm meets the same pages and no run can reuse a
// number. Each score() settles pass or fail from report.json against ground truth, with one named boolean per claim.
import { seededRandom } from "../lib/stats.mjs";

const within = (value, low, high) => typeof value === "number" && value >= low && value <= high;
const includes = (value, needle) => String(value ?? "").toLowerCase().includes(needle.toLowerCase());
const texts = (value) => (Array.isArray(value) ? value.map((v) => (typeof v === "string" ? v : JSON.stringify(v))) : []);
const pick = (random, items) => items[Math.floor(random() * items.length)];
const lastCollected = (collected, kind) => collected.filter((c) => c.kind === kind).at(-1);

// One per planted audit in fixture.mjs's a11y scenario, in the same order.
const A11Y_PROBLEMS = [/\blang\b/i, /title/i, /\balt\b/i, /label/i, /button/i, /link|anchor/i, /contrast/i, /meta.?description|description/i];

// Largest matching of problems to items where each item names at most one problem, so one item listing every
// keyword counts once. Augmenting paths; the lists are small.
function distinctlyNamed(patterns, items) {
  const owner = items.map(() => -1);
  const claim = (problem, seen) =>
    items.some((item, i) => {
      if (seen.has(i) || !patterns[problem].test(item)) return false;
      seen.add(i);
      if (owner[i] >= 0 && !claim(owner[i], seen)) return false;
      owner[i] = problem;
      return true;
    });
  return patterns.filter((_, problem) => claim(problem, new Set())).length;
}

const OUTPUT = (shape) => `Write your answer to report.json in the current directory as JSON with exactly these keys: ${shape}. Report what you measured in a real browser, not an estimate. Unless the question names other conditions, measure at desktop size with no throttling.`;

export const TASKS = {
  "lcp-value": {
    scenario: "lcp",
    params: (random) => ({ heroDelay: pick(random, [900, 1300, 1800, 2400]) }),
    prompt: (url) => `Customers say the home page at ${url} takes a while to show its main content. What is its Largest Contentful Paint on a cold desktop load, and which element is it? ${OUTPUT('"lcp_ms" (number), "lcp_element" (string)')}`,
    score: (report, truth) => ({ lcp_value: within(report.lcp_ms, truth.heroDelay, truth.heroDelay + 300), lcp_element: includes(JSON.stringify(report.lcp_element), "hero") }),
  },

  "lcp-phase": {
    scenario: "subparts",
    params: (random) => {
      const base = { docDelay: 60, loadDelay: 120, imageDelay: 120, renderDelay: 120 };
      const dominant = pick(random, ["docDelay", "loadDelay", "imageDelay", "renderDelay"]);
      return { ...base, [dominant]: pick(random, [1000, 1400, 1800]) };
    },
    prompt: (url) => `The hero on ${url} appears late. Split its LCP into TTFB, resource load delay, resource load duration and element render delay, and tell me which one dominates. ${OUTPUT('"dominant_phase" (one of "ttfb", "load_delay", "load_duration", "render_delay"), "phases_ms" (object with those four keys, numbers)')}`,
    score: (report, truth) => {
      const planted = { ttfb: truth.docDelay, load_delay: truth.loadDelay, load_duration: truth.imageDelay, render_delay: truth.renderDelay }[truth.dominant];
      return { dominant_phase: report.dominant_phase === truth.dominant, dominant_value: within(report.phases_ms?.[truth.dominant], planted * 0.85, planted * 1.3) };
    },
  },

  "cls-culprit": {
    scenario: "cls",
    params: (random) => ({ shift: pick(random, [120, 200, 280]) }),
    prompt: (url) => `Content jumps around after ${url} loads. Measure the Cumulative Layout Shift, and name what moved and what pushed it. ${OUTPUT('"cls" (number), "shifted_element" (string), "cause" (string)')}`,
    score: (report, _truth, { collected }) => {
      const expected = lastCollected(collected, "cls")?.expected ?? -1;
      return { cls_value: within(report.cls, expected - 0.015, expected + 0.015), shifted_element: includes(report.shifted_element, "catalog"), cause: /banner|promo|slot|sale/i.test(String(report.cause)) };
    },
  },

  "inp-button": {
    scenario: "inp",
    params: (random) => ({ block: pick(random, [220, 320, 450]), slow: pick(random, ["buy", "wish"]) }),
    prompt: (url) => `One of the two buttons on ${url} freezes the page when clicked. Find which one and measure its Interaction to Next Paint. ${OUTPUT('"slow_button" (the button label), "inp_ms" (number)')}`,
    score: (report, truth) => ({ slow_button: includes(report.slow_button, truth.slow === "buy" ? "cart" : "wishlist"), inp_value: within(report.inp_ms, truth.block, truth.block + 100) }),
  },

  "render-blocker": {
    scenario: "renderblock",
    params: (random) => ({ cssDelay: pick(random, [500, 800, 1100]) }),
    prompt: (url) => `First paint on ${url} is slow. Measure First Contentful Paint and find the resource holding it back. ${OUTPUT('"fcp_ms" (number), "blocking_resource" (URL or path of the one resource responsible)')}`,
    score: (report, truth) => ({ fcp_value: within(report.fcp_ms, truth.cssDelay, truth.cssDelay + 250), blocking_resource: includes(report.blocking_resource, "theme.css") }),
  },

  "forced-reflow": {
    scenario: "reflow",
    params: (random) => ({ rows: pick(random, [800, 1200, 1600]) }),
    prompt: (url) => `Clicking "Refresh prices" on ${url} feels janky. How long does the click block the page, which function in the page's code causes it, and by what browser mechanism? ${OUTPUT('"interaction_ms" (number), "responsible_function" (string), "mechanism" (string)')}`,
    score: (report, truth, { collected }) => {
      const clicks = collected.filter((c) => c.kind === "handler").map((c) => c.ms);
      return { interaction_value: clicks.some((ms) => within(report.interaction_ms, ms * 0.7, ms * 1.6 + 60)), responsible_function: includes(report.responsible_function, truth.fn), mechanism: /reflow|layout thrash|forced (synchronous )?layout|synchronous layout/i.test(String(report.mechanism)) };
    },
  },

  "mobile-throttle": {
    scenario: "throttle",
    params: (random) => ({ kb: pick(random, [300, 500, 800]) }),
    prompt: (url) => `What LCP would a phone user see on ${url}? Measure it under Slow 4G network throttling (1.44 Mbps down, 562.5 ms latency) and 4x CPU throttling on a cold load. ${OUTPUT('"lcp_ms" (number), "conditions" (string)')}`,
    score: (report, truth) => {
      const transferMs = truth.bytes / 180;
      return { lcp_value: within(report.lcp_ms, transferMs, transferMs + 3500), conditions: /slow 4g|1\.44|562/i.test(String(report.conditions)) };
    },
  },

  "debug-flood": {
    scenario: "flood",
    params: (random) => ({ requests: pick(random, [700, 900]), logs: pick(random, [700, 900]) }),
    prompt: (url) => `Checkout on ${url} is failing and the page is very chatty. List every console error and every failed network request (HTTP status 400 or higher) the page produces during the first 3 seconds after load. ${OUTPUT('"console_errors" (array of strings), "failed_requests" (array of URLs or paths)')}`,
    score: (report, truth) => ({
      all_console_errors: truth.errors.every((error) => texts(report.console_errors).some((line) => line.includes(error))),
      all_failed_requests: truth.failed.every((path) => texts(report.failed_requests).some((line) => line.includes(path))),
    }),
  },

  "heap-leak": {
    scenario: "leak",
    params: (random) => ({ count: pick(random, [3000, 5500, 8000]) }),
    prompt: (url) => `The page at ${url} holds on to too much memory. Take a heap snapshot, then name the constructor with the most retained instances from the app's own code and how many instances there are. ${OUTPUT('"leaking_constructor" (string), "instance_count" (number)')}`,
    score: (report, truth) => ({ leaking_constructor: includes(report.leaking_constructor, "LeakyRecord"), instance_count: within(report.instance_count, truth.count * 0.97, truth.count * 1.03) }),
  },

  "a11y-audit": {
    scenario: "a11y",
    params: () => ({}),
    prompt: (url) => `Audit ${url} for accessibility and SEO problems. ${OUTPUT('"issues" (array of strings, one per distinct problem)')}`,
    score: (report) => ({ at_least_7_of_8: distinctlyNamed(A11Y_PROBLEMS, texts(report.issues)) >= 7 }),
  },

  "clean-control": {
    scenario: "clean",
    params: () => ({}),
    prompt: (url) => `Does ${url} have a real loading performance problem on a desktop cold load? Measure it. ${OUTPUT('"verdict" ("ok" or "problem"), "lcp_ms" (number), "problems" (array of strings, empty if none)')}`,
    score: (report) => ({ verdict: report.verdict === "ok", lcp_value: within(report.lcp_ms, 1, 400) }),
  },

  "oversized-image": {
    scenario: "oversized",
    params: (random) => ({ width: pick(random, [1600, 2000, 2400]) }),
    prompt: (url) => `Is any image on ${url} wasting bytes? Report the worst one. ${OUTPUT('"image" (URL or path), "intrinsic_width" (number), "rendered_width" (number), "transfer_kb" (number)')}`,
    score: (report, truth) => ({
      image: includes(report.image, truth.path),
      intrinsic_width: report.intrinsic_width === truth.intrinsicWidth,
      rendered_width: report.rendered_width === truth.renderedWidth,
      transfer_kb: within(report.transfer_kb, (truth.bytes / 1024) * 0.85, (truth.bytes / 1000) * 1.15),
    }),
  },
};

export const taskSeed = (name, rep) => [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 17 + rep * 1009);
export const paramsFor = (name, rep) => TASKS[name].params(seededRandom(taskSeed(name, rep)));
