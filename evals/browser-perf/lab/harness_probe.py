# Best-effort browser-harness measurement, written to give the tool its strongest fair shot: the same trace categories
# and throttling profiles chrome-devtools-axi uses, plus a parser for what axi gets from the DevTools trace engine.
# run.mjs prepends REQ = {...} and pipes this file to `browser-harness`. Prints one line: PROBE {json}.
import base64, json, threading, time

CATEGORIES = ["blink.console", "blink.user_timing", "loading", "devtools.timeline", "disabled-by-default-devtools.target-rundown",
    "disabled-by-default-devtools.timeline.frame", "disabled-by-default-devtools.timeline.stack", "disabled-by-default-devtools.timeline",
    "disabled-by-default-devtools.v8-source-rundown-sources", "disabled-by-default-devtools.v8-source-rundown",
    "disabled-by-default-layout_shift.debug", "disabled-by-default-v8.inspector", "disabled-by-default-v8.cpu_profiler.hires",
    "disabled-by-default-lighthouse", "v8.execute", "v8", "cppgc", "navigation", "rail", "disabled-by-default-v8.cpu_profiler",
    "disabled-by-default-devtools.screenshot", "toplevel"]

OBSERVER = """(() => { const m = window.__m = {cls: 0, inp: null, tbt: 0, lcp: null, lcpUrl: null, fcp: null};
const on = (type, fn, o = {}) => { try { new PerformanceObserver(l => l.getEntries().forEach(fn)).observe({type, buffered: true, ...o}) } catch (e) {} };
on('largest-contentful-paint', e => { m.lcp = e.startTime; m.lcpUrl = e.url });
on('paint', e => { if (e.name === 'first-contentful-paint') m.fcp = e.startTime });
on('layout-shift', e => { if (!e.hadRecentInput) m.cls += e.value });
on('longtask', e => { m.tbt += Math.max(0, e.duration - 50) });
on('event', e => { if (e.interactionId && (m.inp === null || e.duration > m.inp)) m.inp = e.duration }, {durationThreshold: 16}); })()"""


def fresh_tab():
    tab = cdp("Target.createTarget", url="about:blank")["targetId"]
    switch_tab(tab)
    drain_events()
    return tab


def close(tab):
    try:
        cdp("Target.closeTarget", targetId=tab)
    except Exception:
        pass


def emulate():
    if REQ.get("cpu"):
        cdp("Emulation.setCPUThrottlingRate", rate=REQ["cpu"])
    if REQ.get("network") == "Slow 4G":
        cdp("Network.emulateNetworkConditions", offline=False, latency=150 * 3.75, downloadThroughput=1.6e6 / 8 * 0.9, uploadThroughput=750e3 / 8 * 0.9)


def navigate():
    cdp("Page.navigate", url=REQ["url"])
    wait_for_load()


def click_by_id(element):
    box = js("(() => { const r = document.getElementById(%r).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()" % element)
    click_at_xy(box[0], box[1])


def trace_start():
    # A 5 s timeout under load leaves tracing started, and every later Tracing.start on that browser then fails.
    cdp("Tracing.start", transferMode="ReturnAsStream", traceConfig={"includedCategories": CATEGORIES, "excludedCategories": ["*"], "traceBufferSizeInKb": 1200000}, _response_timeout=60)


def trace_stop():
    cdp("Tracing.end", _response_timeout=60)
    stream, deadline = None, time.time() + 60
    while time.time() < deadline and not stream:
        for event in drain_events():
            if event["method"] == "Tracing.tracingComplete":
                stream = event["params"].get("stream")
        if not stream:
            time.sleep(0.05)
    if not stream:
        raise RuntimeError("no Tracing.tracingComplete")
    chunks = []
    while True:
        part = cdp("IO.read", handle=stream, size=1 << 20, _response_timeout=60)
        chunks.append(base64.b64decode(part["data"]) if part.get("base64Encoded") else part["data"].encode())
        if part.get("eof"):
            break
    cdp("IO.close", handle=stream)
    data = json.loads(b"".join(chunks))
    return data["traceEvents"] if isinstance(data, dict) else data


def parse_trace(events):
    prefix = REQ["url"].rstrip("/")
    navigation = None
    for event in sorted((e for e in events if e.get("name") == "navigationStart"), key=lambda e: e["ts"]):
        data = event.get("args", {}).get("data", {})
        if (data.get("documentLoaderURL") or "").rstrip("/") == prefix and data.get("isOutermostMainFrame", True):
            navigation = event
            break
    origin = navigation["ts"] if navigation else min(e["ts"] for e in events if e.get("ts"))
    frame = navigation["args"]["frame"] if navigation else None
    pid = navigation["pid"] if navigation else None
    to_ms = lambda ts: (ts - origin) / 1000

    out = {"inp_ms": None, "tbt_ms": 0.0, "cls": 0.0, "fcp_ms": None, "lcp_ms": None, "ttfb_ms": None, "lcp_url": None, "phases": None}
    lcp, requests, shifts = None, {}, []
    for event in events:
        name, args = event.get("name"), event.get("args", {})
        data = args.get("data") or {}
        if name == "firstContentfulPaint" and args.get("frame") == frame and out["fcp_ms"] is None:
            out["fcp_ms"] = to_ms(event["ts"])
        elif name == "largestContentfulPaint::Candidate" and data.get("isOutermostMainFrame", True) and (lcp is None or event["ts"] > lcp["ts"]):
            lcp = event
        elif name == "LayoutShift" and not data.get("had_recent_input") and data.get("is_main_frame", True):
            shifts.append((event["ts"], data.get("weighted_score_delta", data.get("score", 0))))
        elif name == "EventTiming" and data.get("interactionId") and data.get("duration") is not None:
            out["inp_ms"] = max(out["inp_ms"] or 0, data["duration"])
        elif name == "ResourceSendRequest":
            requests.setdefault(data.get("requestId"), {}).update(url=data.get("url"), send=event["ts"], blocking=data.get("renderBlocking"))
        elif name == "ResourceReceiveResponse" and data.get("requestId") in requests:
            requests[data["requestId"]]["response"] = event["ts"]
        elif name == "ResourceFinish" and data.get("requestId") in requests:
            requests[data["requestId"]]["finish"] = event["ts"]

    out["render_blocking"] = sorted({"/" + r["url"].split("/", 3)[3] for r in requests.values() if r.get("blocking") == "blocking" and r.get("url")})
    fcp_ts = origin + (out["fcp_ms"] or 0) * 1000
    long_tasks = [e["dur"] / 1000 for e in events if e.get("name") == "RunTask" and e.get("ph") == "X" and e.get("dur", 0) > 50000 and e["ts"] + e["dur"] >= fcp_ts and (pid is None or e["pid"] == pid)]
    out["tbt_ms"] = sum(d - 50 for d in long_tasks)
    out["long_task_ms"] = max(long_tasks, default=None)

    # Session windows: 1 s gap, 5 s cap; CLS is the worst window.
    worst, window, first, last = 0.0, 0.0, None, None
    for ts, score in sorted(shifts):
        if first is None or ts - last > 1e6 or ts - first > 5e6:
            window, first = 0.0, ts
        window += score
        last = ts
        worst = max(worst, window)
    out["cls"] = worst

    document = next((r for r in sorted(requests.values(), key=lambda r: r.get("send", 0)) if (r.get("url") or "").rstrip("/") == prefix), None)
    if document and document.get("response"):
        out["ttfb_ms"] = to_ms(document["response"])
    if lcp is not None:
        out["lcp_ms"] = to_ms(lcp["ts"])
        image = next((r for r in requests.values() if (r.get("url") or "").endswith("hero.png")), None)
        out["lcp_url"] = image.get("url") if image else None
        ttfb = out["ttfb_ms"] or 0
        if image and image.get("send") and image.get("finish"):
            send, finish = to_ms(image["send"]), to_ms(image["finish"])
            out["phases"] = {"ttfb": ttfb, "load_delay": send - ttfb, "load_duration": finish - send, "render_delay": out["lcp_ms"] - finish}
    return out


def scenario_trace():
    tab = fresh_tab()
    try:
        emulate()
        if REQ.get("interact"):
            navigate()
            time.sleep(0.5)
            trace_start()
            try:
                click_by_id(REQ["interact"])
                time.sleep(1.5)
            finally:
                events = trace_stop()
        else:
            trace_start()
            try:
                navigate()
                time.sleep(REQ.get("settle", 3))
            finally:
                events = trace_stop()
        result = parse_trace(events)
        result["trace_events"] = len(events)
        if REQ.get("trace_path"):
            with open(REQ["trace_path"], "w", encoding="utf-8") as f:
                json.dump({"traceEvents": events}, f)
    finally:
        close(tab)
    return result


def scenario_observer():
    tab = fresh_tab()
    emulate()
    cdp("Page.addScriptToEvaluateOnNewDocument", source=OBSERVER)
    navigate()
    if REQ.get("interact"):
        time.sleep(0.5)
        click_by_id(REQ["interact"])
    time.sleep(REQ.get("settle", 3))
    raw = json.loads(js("JSON.stringify(window.__m || null)") or "null") or {}
    ttfb = js("(() => { const n = performance.getEntriesByType('navigation')[0]; return n ? n.responseStart : null })()")
    close(tab)
    return {"lcp_ms": raw.get("lcp"), "fcp_ms": raw.get("fcp"), "cls": raw.get("cls"), "inp_ms": raw.get("inp"), "tbt_ms": raw.get("tbt"), "ttfb_ms": ttfb, "lcp_url": raw.get("lcpUrl"), "phases": None}


def summarize_debug(collected):
    requests, failed, errors = {}, [], []
    for event in collected:
        method, params = event["method"], event["params"]
        if method == "Network.requestWillBeSent":
            requests[params["requestId"]] = params["request"]["url"]
        elif method == "Network.responseReceived" and params["response"]["status"] >= 400:
            failed.append(params["response"]["url"])
        elif method == "Runtime.consoleAPICalled" and params["type"] == "error":
            errors.append(" ".join(str(a.get("value")) for a in params["args"]))
    return {"requests_seen": len([u for u in requests.values() if u.rstrip("/") != REQ["url"].rstrip("/")]), "failed": failed, "console_errors": errors, "events": len(collected)}


def scenario_debug():
    # Default flow: act, then read what the daemon kept. With REQ["pump"], a thread drains the buffer the whole time.
    tab = fresh_tab()
    collected, done = [], threading.Event()

    def pump():
        while not done.is_set():
            collected.extend(drain_events())
            time.sleep(0.02)

    if REQ.get("pump"):
        threading.Thread(target=pump, daemon=True).start()
    cdp("Page.navigate", url=REQ["url"])
    time.sleep(REQ.get("settle", 3.5))
    done.set()
    time.sleep(0.05)
    collected.extend(drain_events())
    close(tab)
    return summarize_debug(collected)


def scenario_heap():
    tab = fresh_tab()
    navigate()
    time.sleep(1)
    chunks, done = [], threading.Event()

    def pump():
        while not done.is_set():
            chunks.extend(e["params"]["chunk"] for e in drain_events() if e["method"] == "HeapProfiler.addHeapSnapshotChunk")
            time.sleep(0.01)

    if REQ.get("pump"):
        threading.Thread(target=pump, daemon=True).start()
    cdp("HeapProfiler.enable")
    cdp("HeapProfiler.takeHeapSnapshot", reportProgress=False, _response_timeout=120)
    time.sleep(0.2)
    done.set()
    time.sleep(0.05)
    chunks.extend(e["params"]["chunk"] for e in drain_events() if e["method"] == "HeapProfiler.addHeapSnapshotChunk")
    with open(REQ["heap_path"], "w", encoding="utf-8") as f:
        f.write("".join(chunks))
    close(tab)
    return {"heap_path": REQ["heap_path"], "chunks": len(chunks)}


def scenario_visibility():
    # activate False is the flow the skill teaches: a background tab that is never brought to the front.
    tab = cdp("Target.createTarget", url="about:blank", background=not REQ.get("activate"))["targetId"]
    switch_tab(tab)
    drain_events()
    cdp("Page.addScriptToEvaluateOnNewDocument", source=OBSERVER)
    navigate()
    time.sleep(3)
    state = json.loads(js("JSON.stringify({vis: document.visibilityState, frames: window.__frames, m: window.__m})"))
    close(tab)
    return {"visibility": state["vis"], "frames": state["frames"], "lcp_ms": state["m"]["lcp"], "fcp_ms": state["m"]["fcp"]}


try:
    scenario = {"trace": scenario_trace, "observer": scenario_observer, "debug": scenario_debug, "heap": scenario_heap, "visibility": scenario_visibility}[REQ["mode"]]
    print("PROBE " + json.dumps(scenario()))
except Exception as exc:
    print("PROBE " + json.dumps({"error": repr(exc)}))
