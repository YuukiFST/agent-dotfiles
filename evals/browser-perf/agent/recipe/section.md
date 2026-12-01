### 3 Lab trace

Drive Chrome with `browser-harness`. `scripts/harness_probe.py` in this skill records a full DevTools trace and prints one `PROBE {json}` line.
Set `REQ`, then run the file inside the harness:

```bash
browser-harness <<'PY'
REQ = {"mode": "trace", "url": "<url>", "cpu": 4, "network": "Slow 4G", "settle": 8, "trace_path": "trace.json"}
exec(open(r"SKILL_DIR/scripts/harness_probe.py", encoding="utf-8").read())
PY
```

| `mode` | Extra `REQ` keys | Prints |
|--------|------------------|--------|
| `trace`, cold load | `cpu`, `network` (`"Slow 4G"`), `settle` seconds, `trace_path` | `lcp_ms`, `fcp_ms`, `ttfb_ms`, `cls`, `tbt_ms`, `long_task_ms`, `phases` (LCP subparts), `render_blocking` |
| `trace`, interaction | `interact`: the `id` of an element to click | `inp_ms`, `long_task_ms` |
| `debug` | `pump`: `True`, `settle` | `requests_seen`, `failed`, `console_errors` |
| `heap` | `pump`: `True`, `heap_path` | Writes a `.heapsnapshot` to `heap_path` |

`pump` must be `True`: the harness daemon keeps only the last 500 events, so a busy page loses early console errors and failed requests without it.
Omit `cpu` and `network` for desktop.

Record the conditions with every lab number: final URL and state, Chrome and tool version, viewport, CPU and network throttling, cold or warm cache, auth, consent, and experiment state.
Before a decision on a headline lab metric, run three equivalent traces and report the median and range.

For accessibility, SEO and best practices run the Lighthouse CLI against the same browser: `npx -y lighthouse <url> --port=<port in $BU_CDP_URL> --output=json --output-path=lh.json --quiet --only-categories=accessibility,seo,best-practices`.

### 4 Insights

The probe's numbers cover the metrics; everything deeper comes from `trace.json` (`{"traceEvents": [...]}`), which you read with a short script.

| Question | Trace events or page call |
|----------|---------------------------|
| LCP resource discovered late | `ResourceSendRequest` time of the LCP resource against document `ResourceFinish`; `phases.load_delay` |
| Blocking resource | `render_blocking`, from `args.data.renderBlocking` on `ResourceSendRequest` |
| CLS culprit | `LayoutShift` events: `args.data.impacted_nodes` hold node ids; resolve with `DOM.pushNodesByBackendIdsToFrontend` or compare element positions before and after |
| Forced reflow | `Layout` and `UpdateLayoutTree` events inside the long task, with the JS caller in `args.beginData.stackTrace` |
| Long task owner | `FunctionCall` and `EvaluateScript` inside the `RunTask`, `args.data.url` and `args.data.functionName` |
| Oversized image | `js("[...document.images].map(i => [i.currentSrc, i.naturalWidth, i.clientWidth])")` and the `ResourceFinish` `encodedDataLength` |

### 5 Network

Run the `debug` mode for console errors and failed requests.
For headers and payloads use `curl -sI` on the URL, or `cdp("Network.getResponseBody", requestId=...)` while the tab is open.

1. **Render-blocking**: JS or CSS in `<head>` without `async`, `defer`, `type="module"`, or a non-matching `media`.
2. **Chains**: resources discovered late behind other resources (CSS `@import`, JS-injected fonts or images).
3. **Missing priority**: the LCP image, critical fonts, or key scripts discovered late with no preload or `fetchpriority`.
4. **Caching**: missing or weak `Cache-Control`, `ETag`, `Last-Modified`.
5. **Payloads**: uncompressed or oversized JS, CSS, images.
6. **Preconnects**: per the Judgment rule, zero requests to the origin means remove it.

