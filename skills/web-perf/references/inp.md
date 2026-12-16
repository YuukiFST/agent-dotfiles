# INP: Interaction to Next Paint

Read when field INP is poor, an interaction trace shows a slow interaction, a lazily loaded component opens late, or `INPBreakdown`, `ForcedReflow`, `DOMSize`, or `ThirdParties` flags main-thread cost.

A load trace has no INP.
Record one with `chrome-devtools-axi perf-start --no-reload --no-auto-stop`, perform the interaction (`click`, `type`, `press`), then `perf-stop`, and query `perf-insight NO_NAVIGATION INPBreakdown`.

## CPU rate

`emulate --cpu 4` is Lighthouse's default and a mid-tier phone only on some hosts.
Once per machine, after `emulate`, run `chrome-devtools-axi lighthouse --device mobile --output-dir <dir>` and read `environment.benchmarkIndex` in `report.json`: about 1000 is a mid-tier phone, 264 a low-tier one.
On an i7-9700F, `--cpu 2` read 840 and `--cpu 4` read 440.
Pick the rate that lands on the phone you mean, and record the index beside the rate.

## Diagnose the phase first

| Phase | Evidence | Typical fix |
|-------|----------|-------------|
| Input delay | Long tasks already on the main thread before the callback starts | Cut startup work, split long tasks, delay third parties |
| Processing | Event callbacks and the synchronous work they trigger | Remove work, simplify handlers, move CPU-heavy work to a Web Worker |
| Presentation delay | Style, layout, paint, or later work before the next frame | Shrink DOM scope (`DOMSize`), avoid layout invalidation (`ForcedReflow`) |

Optimize the handler only after the trace shows which phase dominates.

## Yield long work

```javascript
async function processLargeArray(items) {
  for (let i = 0; i < items.length; i += 100) {
    items.slice(i, i + 100).forEach(expensiveOperation);
    if (globalThis.scheduler?.yield) await scheduler.yield();
    else await new Promise((r) => setTimeout(r, 0));
  }
}
```

Choose chunk boundaries from the trace; a fixed item count does not guarantee short tasks on slow devices.

## Paint feedback before deferred work

```javascript
button.addEventListener('click', async () => {
  button.classList.add('loading');
  if (globalThis.scheduler?.yield) await scheduler.yield();
  else await new Promise((r) => setTimeout(r, 0));
  updateUI(calculateComplexThing());
  if ('requestIdleCallback' in window) requestIdleCallback(() => trackEvent('click'));
  else setTimeout(() => trackEvent('click'), 0);
});
```

Yielding helps only when the visual update can paint before the remaining work; confirm the frame in the trace.
In React, `startTransition` marks non-urgent state updates so urgent input renders first.

## Common causes

- **Forced reflow**: reading layout (`offsetHeight`, `getBoundingClientRect`) after a style write in the same task. Batch all reads, then all writes; schedule visual writes in `requestAnimationFrame`.
- **Large DOM**: virtualize long lists, or apply `content-visibility: auto` with `contain-intrinsic-size` to off-screen sections.
- **Third-party code**: attribute long tasks to script URLs; delay non-essential widgets, but give visible feedback if the first interaction pays their init cost.
- **Framework rendering**: profile the affected state transition; memoize only where the trace shows repeated work.
- **High-frequency handlers**: debounce or throttle scroll, resize, and input handlers that do layout or network work.
- **CPU-heavy computation**: move it to a Web Worker and measure the serialization cost.

## Lazy components on interaction

A dialog, palette or route behind `React.lazy` (or `next/dynamic`, built on it) that the first interaction opens pays the chunk download, then a Suspense fallback React holds for up to 300 ms (`FALLBACK_THROTTLE_MS` in `react-reconciler`), even when the module is already cached.
Start the import on intent (`pointerenter`, `focus`, `pointerdown`, or idle time for a global shortcut such as ⌘K) and render the loaded module directly, so only a still-pending load suspends (React 19 `use`; on React 18, call `load()` on intent and keep `React.lazy`):

```jsx
import { use } from "react";

export function preloadable(load) {
  let Loaded, pending;
  const preload = () =>
    (pending ??= load().then(
      (m) => (Loaded = m.default),
      (error) => { pending = undefined; throw error; }, // a failed chunk retries on the next intent
    ));
  function Component(props) {
    const C = Loaded ?? use(preload()); // suspends only if not loaded yet
    return <C {...props} />;
  }
  return Object.assign(Component, { preload });
}
```

For routes, call the router's own preload (`router.prefetch` in Next.js, `preloadRoute` in TanStack Router) from the same intent events, and call `X.preload().catch(() => {})` there so a failed preload stays handled; a pointer-trajectory predictor (`js.foresight`) fires earlier than hover, and earns its dependency only where hover measurably arrives too late.
Confirm in the interaction trace that the fallback frame is gone, and in the network log that each preload is used.
A preload hides a slow response only when the intent comes early enough: make the chunk and the request it waits on fast first (`perf-ratchet`), then preload what network distance still leaves.

## Inspect one session (lab only)

```javascript
new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    if (e.duration > 200) console.warn('Slow interaction', {
      type: e.name, duration: e.duration,
      processingStart: e.processingStart, processingEnd: e.processingEnd, target: e.target,
    });
  }
}).observe({ type: 'event', buffered: true, durationThreshold: 40 });
```

For production attribution use `onINP()` from `web-vitals/attribution`; see [rum.md](rum.md).

## Verify

- [ ] Interaction reproduced on a representative CPU profile
- [ ] Dominant phase identified and its owning first- or third-party task named
- [ ] Visible feedback paints before deferred work where appropriate
- [ ] Same interaction and conditions re-traced after the fix
- [ ] Field improvement claimed only after new RUM or CrUX visits

Sources: [Optimize INP](https://web.dev/articles/optimize-inp), [`scheduler.yield()`](https://web.dev/articles/optimize-long-tasks#scheduler-yield).
