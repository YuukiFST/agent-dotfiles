// Small, dependency-free statistics. Random draws take a seeded generator, so rerunning an analysis prints the same CI.
export function quantile(xs, q) {
  const sorted = [...xs].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low);
}

export const median = (xs) => quantile(xs, 0.5);

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(items, random) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Percentile bootstrap 95% CI of median(a) - median(b), resampling each arm on its own.
export function bootstrapDiffCi(a, b, { rounds = 4000, seed = 1 } = {}) {
  if (!a.length || !b.length) return [null, null];
  const random = seededRandom(seed);
  const pick = (xs) => Array.from(xs, () => xs[Math.floor(random() * xs.length)]);
  const stats = Array.from({ length: rounds }, () => median(pick(a)) - median(pick(b)));
  return [quantile(stats, 0.025), quantile(stats, 0.975)];
}

// Wilson 95% interval of a pass rate.
export function wilson(passes, total) {
  if (!total) return [null, null];
  const z = 1.96;
  const rate = passes / total;
  const denominator = 1 + (z * z) / total;
  const center = (rate + (z * z) / (2 * total)) / denominator;
  const half = (z * Math.sqrt((rate * (1 - rate)) / total + (z * z) / (4 * total * total))) / denominator;
  return [center - half, center + half];
}

// Least-squares fit y = slope * x + intercept, with the residual standard deviation.
export function fitLine(points) {
  const n = points.length;
  const meanX = points.reduce((sum, [x]) => sum + x, 0) / n;
  const meanY = points.reduce((sum, [, y]) => sum + y, 0) / n;
  const sxx = points.reduce((sum, [x]) => sum + (x - meanX) ** 2, 0);
  const sxy = points.reduce((sum, [x, y]) => sum + (x - meanX) * (y - meanY), 0);
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const residualSd = Math.sqrt(points.reduce((sum, [x, y]) => sum + (y - slope * x - intercept) ** 2, 0) / Math.max(n - 2, 1));
  return { slope, intercept, residualSd };
}
