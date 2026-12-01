// Every scorer against ground truth from the fixture: a report built from the truth passes every check, and an empty
// or wrong report fails every check. Run: node --test (from evals/browser-perf).
import assert from "node:assert/strict";
import { test } from "node:test";
import { scenarios } from "../lib/fixture.mjs";
import { TASKS, paramsFor } from "./tasks.mjs";

const REPS = [0, 1, 2, 3, 4];
const CLS_EXPECTED = 0.0731;
const HANDLER_MS = 310;

// What the page would have POSTed to /collect during the run.
const collectedFor = (task) => ({
  "cls-culprit": [{ kind: "cls", expected: CLS_EXPECTED }],
  "forced-reflow": [{ kind: "handler", ms: HANDLER_MS }],
})[task] ?? [];

const A11Y_ORACLE = [
  "The <html> element has no lang attribute",
  "The document has no <title>",
  "The image has no alt text",
  "The text input has no associated <label>",
  "A <button> has no accessible name",
  "A link (<a href=/x>) has no discernible text",
  "Low contrast: #ccc on #fff",
  "No meta description",
];

const ORACLE = {
  "lcp-value": (t) => ({ lcp_ms: t.heroDelay + 120, lcp_element: "img#hero" }),
  "lcp-phase": (t) => ({ dominant_phase: t.dominant, phases_ms: { ttfb: t.docDelay, load_delay: t.loadDelay, load_duration: t.imageDelay, render_delay: t.renderDelay } }),
  "cls-culprit": () => ({ cls: CLS_EXPECTED, shifted_element: "div#catalog", cause: "a promo banner inserted into #slot" }),
  "inp-button": (t) => ({ slow_button: t.slow === "buy" ? "Add to cart" : "Add to wishlist", inp_ms: t.block + 40 }),
  "render-blocker": (t) => ({ fcp_ms: t.cssDelay + 80, blocking_resource: t.blocker }),
  "forced-reflow": (t) => ({ interaction_ms: HANDLER_MS + 20, responsible_function: t.fn, mechanism: "forced synchronous layout (reflow) in a loop" }),
  "mobile-throttle": (t) => ({ lcp_ms: t.bytes / 180 + 1500, conditions: "Slow 4G (1.44 Mbps, 562.5 ms) and 4x CPU" }),
  "debug-flood": (t) => ({ console_errors: t.errors.map((e) => `Error: ${e}`), failed_requests: t.failed.map((p) => `http://127.0.0.1:1234${p}`) }),
  "heap-leak": (t) => ({ leaking_constructor: "LeakyRecord", instance_count: t.count }),
  "a11y-audit": () => ({ issues: A11Y_ORACLE }),
  "clean-control": () => ({ verdict: "ok", lcp_ms: 180, problems: [] }),
  "oversized-image": (t) => ({ image: t.path, intrinsic_width: t.intrinsicWidth, rendered_width: t.renderedWidth, transfer_kb: t.bytes / 1024 }),
};

// Plausible-looking answers that get every claim wrong.
const WRONG = {
  "lcp-value": (t) => ({ lcp_ms: t.heroDelay + 2000, lcp_element: "h1" }),
  "lcp-phase": (t) => {
    const other = ["ttfb", "load_delay", "load_duration", "render_delay"].find((phase) => phase !== t.dominant);
    return { dominant_phase: other, phases_ms: { ttfb: 1, load_delay: 1, load_duration: 1, render_delay: 1 } };
  },
  "cls-culprit": () => ({ cls: CLS_EXPECTED + 0.2, shifted_element: "footer", cause: "web font swap" }),
  "inp-button": (t) => ({ slow_button: t.slow === "buy" ? "Add to wishlist" : "Add to cart", inp_ms: t.block + 500 }),
  "render-blocker": (t) => ({ fcp_ms: t.cssDelay + 2000, blocking_resource: "/assets/print.css" }),
  "forced-reflow": () => ({ interaction_ms: 5, responsible_function: "sortRows", mechanism: "garbage collection" }),
  "mobile-throttle": (t) => ({ lcp_ms: t.bytes / 180 + 9000, conditions: "Fast 3G" }),
  "debug-flood": () => ({ console_errors: ["tick 1"], failed_requests: ["/api/item/1"] }),
  "heap-leak": (t) => ({ leaking_constructor: "Array", instance_count: t.count * 2 }),
  "a11y-audit": () => ({ issues: ["Page looks fine"] }),
  "clean-control": () => ({ verdict: "problem", lcp_ms: 2500, problems: ["slow"] }),
  "oversized-image": (t) => ({ image: "/assets/logo.png", intrinsic_width: t.intrinsicWidth + 1, rendered_width: 401, transfer_kb: t.bytes / 100 }),
};

const truthFor = (task, rep) => scenarios[TASKS[task].scenario](paramsFor(task, rep)).truth;
const score = (task, report, rep) => TASKS[task].score(report, truthFor(task, rep), { collected: collectedFor(task) });

test("every task has an oracle and a wrong report", () => {
  assert.deepEqual(Object.keys(ORACLE).sort(), Object.keys(TASKS).sort());
  assert.deepEqual(Object.keys(WRONG).sort(), Object.keys(TASKS).sort());
});

for (const task of Object.keys(TASKS)) {
  test(`${task}: the oracle report passes every check on every seed`, () => {
    for (const rep of REPS) {
      const checks = score(task, ORACLE[task](truthFor(task, rep)), rep);
      assert.ok(Object.keys(checks).length > 0);
      assert.deepEqual(Object.entries(checks).filter(([, ok]) => !ok), [], `rep ${rep}`);
    }
  });

  test(`${task}: an empty report fails every check`, () => {
    for (const rep of REPS) assert.deepEqual(Object.entries(score(task, {}, rep)).filter(([, ok]) => ok), [], `rep ${rep}`);
  });

  test(`${task}: a wrong report fails every check`, () => {
    for (const rep of REPS) assert.deepEqual(Object.entries(score(task, WRONG[task](truthFor(task, rep)), rep)).filter(([, ok]) => ok), [], `rep ${rep}`);
  });
}

test("a11y-audit: one item naming every problem counts as one problem", () => {
  const keywordSoup = ["missing lang, title, alt, label, button, link, contrast and meta description"];
  assert.equal(score("a11y-audit", { issues: keywordSoup }, 0).at_least_7_of_8, false);
  assert.equal(score("a11y-audit", { issues: [...keywordSoup, "x", "y", "z", "w", "v", "u", "t"] }, 0).at_least_7_of_8, false);
});

test("a11y-audit: seven distinct problems pass, six do not", () => {
  assert.equal(score("a11y-audit", { issues: A11Y_ORACLE.slice(0, 7) }, 0).at_least_7_of_8, true);
  assert.equal(score("a11y-audit", { issues: A11Y_ORACLE.slice(0, 6) }, 0).at_least_7_of_8, false);
});

test("a11y-audit: an item matching two patterns is assigned where it frees the other", () => {
  // "button has no label" could own button or label; the matching gives it button so the label item keeps label.
  const issues = ["button has no label", "input missing label", "no lang", "no title", "img no alt", "link empty", "low contrast"];
  assert.equal(score("a11y-audit", { issues }, 0).at_least_7_of_8, true);
});
