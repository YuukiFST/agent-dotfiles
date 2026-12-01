# Runs inside browser-harness. bperf.mjs prepends REQ = {...}. Captures raw data over CDP and prints one line: BPERF {json}.
# Analysis stays out of here: the DevTools trace engine reads the trace in Node, so no trace parsing is maintained.
import base64, json, threading, time

CATEGORIES = ["blink.console", "blink.user_timing", "loading", "devtools.timeline", "disabled-by-default-devtools.target-rundown",
    "disabled-by-default-devtools.timeline.frame", "disabled-by-default-devtools.timeline.stack", "disabled-by-default-devtools.timeline",
    "disabled-by-default-devtools.v8-source-rundown-sources", "disabled-by-default-devtools.v8-source-rundown",
    "disabled-by-default-layout_shift.debug", "disabled-by-default-v8.inspector", "disabled-by-default-v8.cpu_profiler.hires",
    "disabled-by-default-lighthouse", "v8.execute", "v8", "cppgc", "navigation", "rail", "disabled-by-default-v8.cpu_profiler",
    "toplevel"]

SLOW_4G = {"latency": 150 * 3.75, "downloadThroughput": 1.6e6 / 8 * 0.9, "uploadThroughput": 750e3 / 8 * 0.9}
CDP_TIMEOUT = 60

# The daemon drops events past its last 500, so a chatty page hides failures from CDP events. A streamed trace carries
# every request and an in-page recorder every console error, and neither passes through that buffer.
RECORDER = """(() => { const errors = window.__bperfErrors = []; const original = console.error;
console.error = (...args) => { errors.push(args.map(String).join(' ')); original.apply(console, args) };
addEventListener('error', e => { if (e.message) errors.push(e.message) });
addEventListener('unhandledrejection', e => errors.push(String(e.reason))); })()"""


def fresh_tab():
    # A foreground tab: a hidden one paints nothing, so it would report no LCP.
    tab = cdp("Target.createTarget", url="about:blank")["targetId"]
    switch_tab(tab)
    drain_events()
    return tab


def close(tab):
    try:
        cdp("Target.closeTarget", targetId=tab)
    except Exception:
        pass


def conditions():
    if REQ.get("cpu"):
        cdp("Emulation.setCPUThrottlingRate", rate=REQ["cpu"])
    if REQ.get("network") == "Slow 4G":
        cdp("Network.emulateNetworkConditions", offline=False, **SLOW_4G)
    if REQ.get("mobile"):
        cdp("Emulation.setDeviceMetricsOverride", width=390, height=844, deviceScaleFactor=3, mobile=True)
    if not REQ.get("warm"):
        cdp("Network.setCacheDisabled", cacheDisabled=True)


def navigate():
    cdp("Page.navigate", url=REQ["url"])
    wait_for_load(timeout=max(30, REQ.get("settle", 3) * 3))


def click(selector):
    box = js("(() => { const e = document.querySelector(%s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()" % json.dumps(selector))
    if not box:
        raise RuntimeError("no element matches " + selector)
    click_at_xy(box[0], box[1])


def trace_start(categories=CATEGORIES):
    cdp("Tracing.start", transferMode="ReturnAsStream", traceConfig={"includedCategories": categories, "excludedCategories": ["*"], "traceBufferSizeInKb": 1200000}, _response_timeout=CDP_TIMEOUT)


def trace_stop(path):
    cdp("Tracing.end", _response_timeout=CDP_TIMEOUT)
    stream, deadline = None, time.time() + CDP_TIMEOUT
    while time.time() < deadline and not stream:
        for event in drain_events():
            if event["method"] == "Tracing.tracingComplete":
                stream = event["params"].get("stream")
        if not stream:
            time.sleep(0.05)
    if not stream:
        raise RuntimeError("no Tracing.tracingComplete")
    with open(path, "wb") as f:
        while True:
            part = cdp("IO.read", handle=stream, size=1 << 20, _response_timeout=CDP_TIMEOUT)
            f.write(base64.b64decode(part["data"]) if part.get("base64Encoded") else part["data"].encode())
            if part.get("eof"):
                break
    cdp("IO.close", handle=stream)


def trace():
    tab = fresh_tab()
    try:
        conditions()
        if REQ.get("click"):
            navigate()
            time.sleep(0.5)
            trace_start()
            try:
                click(REQ["click"])
                time.sleep(1.5)
            finally:
                trace_stop(REQ["trace_path"])
        else:
            trace_start()
            try:
                navigate()
                time.sleep(REQ.get("settle", 3))
            finally:
                trace_stop(REQ["trace_path"])
    finally:
        close(tab)
    return {"trace_path": REQ["trace_path"]}


def debug():
    tab = fresh_tab()
    try:
        cdp("Page.addScriptToEvaluateOnNewDocument", source=RECORDER)
        trace_start(["devtools.timeline"])
        try:
            cdp("Page.navigate", url=REQ["url"])
            time.sleep(REQ.get("settle", 3))
            errors = json.loads(js("JSON.stringify(window.__bperfErrors || [])") or "[]")
        finally:
            trace_stop(REQ["trace_path"])
    finally:
        close(tab)
    return {"console_errors": list(dict.fromkeys(errors))}


def heap():
    tab = fresh_tab()
    try:
        navigate()
        time.sleep(REQ.get("settle", 1))

        chunks, done = [], threading.Event()

        def pump():
            # Chunks arrive as events, and the daemon's 500-event buffer would drop the head of a large snapshot.
            while not done.is_set():
                chunks.extend(e["params"]["chunk"] for e in drain_events() if e["method"] == "HeapProfiler.addHeapSnapshotChunk")
                time.sleep(0.01)

        thread = threading.Thread(target=pump, daemon=True)
        thread.start()
        try:
            cdp("HeapProfiler.enable")
            cdp("HeapProfiler.takeHeapSnapshot", reportProgress=False, _response_timeout=120)
            time.sleep(0.1)
        finally:
            done.set()
            thread.join()
        chunks.extend(e["params"]["chunk"] for e in drain_events() if e["method"] == "HeapProfiler.addHeapSnapshotChunk")
    finally:
        close(tab)
    with open(REQ["heap_path"], "w", encoding="utf-8") as f:
        f.write("".join(chunks))
    return {"heap_path": REQ["heap_path"]}


try:
    print("BPERF " + json.dumps({"trace": trace, "debug": debug, "heap": heap}[REQ["mode"]]()))
except Exception as exc:
    print("BPERF " + json.dumps({"error": repr(exc)}))
