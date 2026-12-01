### 3 Lab trace

`bperf` records and analyzes a trace in one command, and prints one JSON object.

```bash
bperf trace <url>                                   # cold desktop load
bperf trace <url> --network "Slow 4G" --cpu 4 --mobile   # phone
bperf trace <url> --click "#buy"                    # one interaction: INP, long task
bperf trace <url> --settle 8                        # page that keeps loading after the load event
```

It reports `lcp_ms`, `lcp_element`, `lcp_url`, `phases` (LCP subparts), `fcp_ms`, `ttfb_ms`, `cls`, `inp_ms`, `tbt_ms`, `long_task_ms`, `render_blocking` and `failing_insights`.
`--click` takes a CSS selector. Use `browser-harness` to look at the page when you need one.

Record the conditions with every lab number: final URL and state, Chrome and tool version, viewport, CPU and network throttling, cold or warm cache, auth, consent, and experiment state.
Before a decision on a headline lab metric, run three equivalent traces and report the median and range.

For accessibility, SEO and best practices run `bperf lighthouse <url>`. For the Lighthouse performance category and score run `bperf lighthouse <url> --performance`, adding `--mobile` for phones.

### 4 Insights

`failing_insights` names what the DevTools trace engine flagged in the last trace. Read one with `bperf insight <Name>`; any insight can be read this way, not only the failing ones.

| Question | Insight |
|----------|---------|
| Which LCP subpart dominates, and the LCP element | `LCPBreakdown` |
| LCP resource discovered late | `LCPDiscovery` |
| Blocking resources | `RenderBlocking` |
| What moved and why (CLS) | `CLSCulprits` |
| Slow interaction subparts | `INPBreakdown` |
| Forced reflow, and the function that triggers it | `ForcedReflow` |
| Oversized or badly encoded images, with wasted bytes | `ImageDelivery` |
| Request chains | `NetworkDependencyTree` |
| Slow server response, compression, redirects | `DocumentLatency` |

For exact element sizes use `browser-harness` with `js("[...document.images].map(i => [i.currentSrc, i.naturalWidth, i.clientWidth])")`.

### 5 Network

`bperf debug <url> [--settle 3]` lists every failed request and console error in the first seconds after load, on pages of any volume.
`bperf heap <url> [--class <Name>]` takes a heap snapshot and prints instance counts by constructor.
For headers use `curl -sI` on the URL.

1. **Render-blocking**: JS or CSS in `<head>` without `async`, `defer`, `type="module"`, or a non-matching `media`.
2. **Chains**: resources discovered late behind other resources (CSS `@import`, JS-injected fonts or images).
3. **Missing priority**: the LCP image, critical fonts, or key scripts discovered late with no preload or `fetchpriority`.
4. **Caching**: missing or weak `Cache-Control`, `ETag`, `Last-Modified`.
5. **Payloads**: uncompressed or oversized JS, CSS, images.
6. **Preconnects**: per the Judgment rule, zero requests to the origin means remove it.

