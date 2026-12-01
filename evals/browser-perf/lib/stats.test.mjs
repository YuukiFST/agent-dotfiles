// The statistics behind every CI the analyzers print. Run: node --test (from evals/browser-perf).
import assert from "node:assert/strict";
import { test } from "node:test";
import { bootstrapDiffCi, fitLine, median, quantile, seededRandom, shuffle, wilson } from "./stats.mjs";

const close = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

test("quantile interpolates between order statistics and ignores input order", () => {
  assert.equal(quantile([3, 1, 2, 4], 0), 1);
  assert.equal(quantile([3, 1, 2, 4], 1), 4);
  close(quantile([3, 1, 2, 4], 0.5), 2.5);
  close(quantile([10, 20, 30, 40, 50], 0.25), 20);
  assert.equal(quantile([], 0.5), null);
});

test("median of odd and even lengths, and of nothing", () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), null);
});

test("seededRandom repeats per seed, differs across seeds, stays in [0, 1)", () => {
  const draw = (seed) => Array.from({ length: 50 }, seededRandom(seed));
  assert.deepEqual(draw(7), draw(7));
  assert.notDeepEqual(draw(7), draw(8));
  assert.ok(draw(7).every((x) => x >= 0 && x < 1));
});

test("shuffle returns a permutation and leaves its input alone", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8];
  const shuffled = shuffle(items, seededRandom(3));
  assert.deepEqual(items, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), items);
  assert.deepEqual(shuffled, shuffle(items, seededRandom(3)));
});

test("wilson matches the closed form and handles the edges", () => {
  const [low, high] = wilson(5, 10);
  close(low, 0.2365895936, 1e-9);
  close(high, 0.7634104064, 1e-9);
  assert.deepEqual(wilson(0, 0), [null, null]);
  const [zeroLow, zeroHigh] = wilson(0, 20);
  close(zeroLow, 0);
  assert.ok(zeroHigh > 0 && zeroHigh < 0.2);
  const [allLow, allHigh] = wilson(20, 20);
  assert.ok(allLow > 0.8 && allLow < 1);
  close(allHigh, 1);
});

test("bootstrapDiffCi brackets the true difference, repeats per seed, and refuses empty arms", () => {
  const a = Array.from({ length: 40 }, (_, i) => 100 + (i % 7));
  const b = Array.from({ length: 40 }, (_, i) => 50 + (i % 5));
  const [low, high] = bootstrapDiffCi(a, b);
  assert.ok(low <= median(a) - median(b) && median(a) - median(b) <= high);
  assert.ok(low > 0);
  assert.deepEqual(bootstrapDiffCi(a, b, { seed: 4 }), bootstrapDiffCi(a, b, { seed: 4 }));
  assert.deepEqual(bootstrapDiffCi([], b), [null, null]);
  assert.deepEqual(bootstrapDiffCi(a, []), [null, null]);
});

test("fitLine recovers an exact line and measures scatter", () => {
  const exact = fitLine([[0, 3], [1, 5], [2, 7], [3, 9]]);
  close(exact.slope, 2);
  close(exact.intercept, 3);
  close(exact.residualSd, 0);
  const noisy = fitLine([[0, 0], [1, 2], [2, 2], [3, 4]]);
  close(noisy.slope, 1.2);
  close(noisy.intercept, 0.2);
  assert.ok(noisy.residualSd > 0);
});
