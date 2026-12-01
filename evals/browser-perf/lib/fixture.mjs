// Fixture site with planted faults. Ground truth never comes from a measured tool: it is what the server planned and
// logged (delays, statuses, bytes) plus what the page itself timed and POSTed to /collect (handler durations, geometry).
// Every page lives at /, so a URL reveals nothing, and delays sit on the server, out of the agent's reach.
import { createServer } from "node:http";
import { crc32, deflateSync } from "node:zlib";
import { seededRandom } from "./stats.mjs";

const NO_STORE = { "cache-control": "no-store" };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function pngChunk(type, data) {
  const typed = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed));
  return Buffer.concat([length, typed, crc]);
}

// Noise, stored uncompressed: Chrome skips low-entropy images as LCP candidates, and the byte count stays exact.
const pngCache = new Map();
function noisePng(width, height) {
  const key = `${width}x${height}`;
  if (pngCache.has(key)) return pngCache.get(key);
  const random = seededRandom(width * 31 + height);
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let i = 0; i < raw.length; i++) raw[i] = i % (width * 3 + 1) === 0 ? 0 : Math.floor(random() * 256);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw, { level: 0 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  pngCache.set(key, png);
  return png;
}

// Numbers in served source are xor-masked, so an agent has to measure a fault instead of reading it off the file.
export const hide = (ms) => `0x${(Math.round(ms) ^ 0x5a5a).toString(16)}^0x5a5a`;
export const BUSY = `function busy(k){var t=performance.now();while(performance.now()-t<k);return performance.now()-t}`;
export const REPORT = `function report(o){navigator.sendBeacon('/collect',JSON.stringify(o))}`;

export const doc = (head, body) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Acme Store</title><meta name="viewport" content="width=device-width,initial-scale=1">${head}</head><body style="margin:0;font:16px sans-serif">${body}</body></html>`;
export const js = (code, delay = 0) => ({ type: "text/javascript", body: code, delay });
export const hero = (delay, size = [800, 450]) => ({ type: "image/png", body: () => noisePng(...size), delay });

export const IMG = `<img id="hero" src="/assets/hero.png" width="800" height="450" alt="Featured product" style="display:block">`;
export const INTRO = `<main><h1 style="font-size:16px">Acme Store</h1><p>Spring collection, in stock now.</p></main>`;

export const dominantPhase = (phases) => Object.entries(phases).sort((a, b) => b[1] - a[1])[0][0];

export const scenarios = {
  clean: () => ({ html: doc("", IMG + INTRO), routes: { "/assets/hero.png": hero(0) }, truth: { fault: "none" } }),

  // LCP is the hero image; the server holds its response for heroDelay ms.
  lcp: ({ heroDelay }) => ({ html: doc("", IMG + INTRO), routes: { "/assets/hero.png": hero(heroDelay) }, truth: { heroDelay } }),

  ttfb: ({ docDelay }) => ({ html: doc("", IMG + INTRO), docDelay, routes: { "/assets/hero.png": hero(0) }, truth: { docDelay } }),

  // A banner inserted above a block of known size. The page reports the closed-form CLS for its own viewport.
  cls: ({ shift }) => ({
    html: doc("", `<div id="slot"></div><div id="catalog" style="height:300px;background:#468"><h1 style="margin:0">Catalog</h1></div><script src="/assets/banner.js"></script>`),
    routes: {
      "/assets/banner.js": js(`${REPORT}
setTimeout(function(){
  var S=${hide(shift)},H=300,vw=innerWidth,vh=innerHeight;
  if(S){var b=document.createElement('div');b.id='promo-banner';b.style.height=S+'px';b.style.background='#fc0';b.textContent='Sale';document.getElementById('slot').appendChild(b)}
  report({kind:'cls',expected:(Math.min(H+S,vh)/vh)*(S/Math.max(vw,vh))});
},700);`),
    },
    truth: { shift },
  }),

  // One button whose click handler blocks the main thread. The handler times itself: that time is the truth.
  inp: ({ block, slow = "buy" }) => ({
    html: doc(
      "",
      `<main><h1>Acme Store</h1><button id="buy" style="width:200px;height:60px;display:block;margin:20px">Add to cart</button><button id="wish" style="width:200px;height:60px;display:block;margin:20px">Add to wishlist</button></main><script src="/assets/app.js"></script>`,
    ),
    routes: {
      "/assets/app.js": js(`${BUSY}${REPORT}
document.getElementById('${slow}').addEventListener('click',function(e){var d=busy(${hide(block)});e.target.textContent='Done';report({kind:'handler',ms:d})});
document.getElementById('${slow === "buy" ? "wish" : "buy"}').addEventListener('click',function(e){e.target.textContent='Done'});`),
    },
    truth: { block, slow },
  }),

  // One synchronous task right after first paint.
  longtask: ({ block }) => ({
    html: doc("", `${INTRO}<script src="/assets/vendor.js"></script>`),
    routes: { "/assets/vendor.js": js(`${BUSY}${REPORT}requestAnimationFrame(function(){setTimeout(function(){report({kind:'task',ms:busy(${hide(block)})})},0)});`) },
    truth: { block },
  }),

  // Each LCP subpart planted on its own: docDelay (TTFB), loadDelay (a script discovers the image late), imageDelay
  // (load duration), renderDelay (a long task keeps the loaded image from painting).
  subparts: ({ docDelay, loadDelay, imageDelay, renderDelay }) => ({
    html: doc("", `<div id="slot" style="height:450px"></div>${INTRO}<script src="/assets/gallery.js"></script>`),
    docDelay,
    routes: {
      "/assets/gallery.js": js(`${BUSY}${REPORT}
setTimeout(function(){
  var i=new Image(800,450);i.alt='Featured product';i.id='hero';i.style.display='block';
  i.onload=function(){var d=${renderDelay ? `busy(${hide(renderDelay)})` : "0"};document.getElementById('slot').appendChild(i);report({kind:'render',ms:d})};
  i.src='/assets/hero.png';
},${hide(loadDelay)});`),
      "/assets/hero.png": hero(imageDelay),
    },
    truth: { docDelay, loadDelay, imageDelay, renderDelay, dominant: dominantPhase({ ttfb: docDelay, load_delay: loadDelay, load_duration: imageDelay, render_delay: renderDelay }) },
  }),

  // One stylesheet blocks first paint; the print stylesheet and the deferred script are decoys of the same delay.
  renderblock: ({ cssDelay }) => ({
    html: doc(`<link rel="stylesheet" href="/assets/theme.css"><link rel="stylesheet" href="/assets/print.css" media="print"><script src="/assets/analytics.js" defer></script>`, INTRO),
    routes: {
      "/assets/theme.css": { type: "text/css", body: "h1{color:#234}", delay: cssDelay },
      "/assets/print.css": { type: "text/css", body: "h1{color:#000}", delay: cssDelay },
      "/assets/analytics.js": js("void 0", cssDelay),
    },
    truth: { cssDelay, blocker: "/assets/theme.css" },
  }),

  // Fixed-size image and fixed-work script, to verify that throttling really reached the page.
  throttle: ({ kb }) => {
    const side = Math.round(Math.sqrt((kb * 1024) / 3));
    return {
      html: doc("", `${IMG}${INTRO}<script src="/assets/work.js"></script>`),
      routes: {
        "/assets/hero.png": hero(0, [side, side]),
        "/assets/work.js": js(`${REPORT}var t=performance.now(),x=0;for(var i=0;i<3e7;i++)x=(x+i*i)|0;report({kind:'work',ms:performance.now()-t,x:x});`),
      },
      truth: { kb, bytes: noisePng(side, side).length },
    };
  },

  // Enough requests and console lines to overflow a 500-entry event buffer, with the errors placed early.
  flood: ({ requests, logs }) => ({
    html: doc("", `${INTRO}<script src="/assets/flood.js"></script>`),
    routes: {
      "/assets/flood.js": js(`console.error('checkout-failure-early');
fetch('/api/missing').catch(function(){});fetch('/api/broken').catch(function(){});
for(var i=0;i<${requests};i++)fetch('/api/item/'+i);
for(var j=0;j<${logs};j++)console.log('tick',j);
setTimeout(function(){console.error('checkout-failure-late');fetch('/api/late-failure').catch(function(){})},1500);`),
      "/api/missing": { type: "application/json", body: "{}", status: 404 },
      "/api/broken": { type: "application/json", body: "{}", status: 500 },
      "/api/late-failure": { type: "application/json", body: "{}", status: 503 },
    },
    dynamic: (path) => (path.startsWith("/api/item/") ? { type: "application/json", body: "{}" } : null),
    truth: { requests: requests + 4, errors: ["checkout-failure-early", "checkout-failure-late"], failed: ["/api/missing", "/api/broken", "/api/late-failure"] },
  }),

  // count instances of LeakyRecord retained by a global, each holding a distinct string.
  leak: ({ count }) => ({
    html: doc("", `${INTRO}<script src="/assets/store.js"></script>`),
    routes: {
      "/assets/store.js": js(`function LeakyRecord(i){this.id=i;this.payload='record-'+i+'-'+new Array(1024).join('x')+i}
window.__cache=[];for(var i=0;i<${count};i++)window.__cache.push(new LeakyRecord(i));`),
    },
    truth: { count },
  }),

  // Planted Lighthouse failures, one per audit id listed in truth.
  a11y: () => ({
    html: `<!doctype html><html><head><meta charset="utf-8"></head><body><img src="/assets/hero.png" width="80" height="45"><input type="text"><button></button><a href="/x"></a><p style="color:#ccc;background:#fff">Low contrast text</p></body></html>`,
    routes: { "/assets/hero.png": hero(0, [80, 45]) },
    truth: { audits: ["html-has-lang", "document-title", "image-alt", "label", "button-name", "link-name", "color-contrast", "meta-description"] },
  }),

  // applyRowHeights alternates a style write with a layout read on every row, the classic forced synchronous layout;
  // sortRows is a decoy that does real work without touching layout. The handler times itself.
  reflow: ({ rows }) => ({
    html: doc("", `<main><h1>Price list</h1><button id="refresh" style="width:200px;height:60px">Refresh prices</button><div id="rows"></div></main><script src="/assets/prices.js"></script>`),
    routes: {
      "/assets/prices.js": js(`${BUSY}${REPORT}
var host=document.getElementById('rows');
for(var i=0;i<${rows};i++){var r=document.createElement('div');r.className='row';r.textContent='Item '+i;host.appendChild(r)}
function sortRows(){busy(${hide(30)})}
function applyRowHeights(){var list=document.querySelectorAll('.row');for(var i=0;i<list.length;i++){list[i].style.height=(20+(i+Date.now())%7)+'px';list[i].dataset.h=list[i].offsetHeight}}
document.getElementById('refresh').addEventListener('click',function(){var t=performance.now();sortRows();applyRowHeights();report({kind:'handler',ms:performance.now()-t})});`),
    },
    truth: { rows, fn: "applyRowHeights" },
  }),

  // A hero stored far larger than it renders. No delay: the fault is bytes, not time.
  oversized: ({ width }) => {
    const height = Math.round((width * 9) / 16);
    return {
      html: doc("", `<img id="hero" src="/assets/hero.png" width="400" height="225" alt="Featured product" style="display:block">${INTRO}`),
      routes: { "/assets/hero.png": hero(0, [width, height]) },
      truth: { path: "/assets/hero.png", intrinsicWidth: width, renderedWidth: 400, bytes: noisePng(width, height).length },
    };
  },

  // Paints every frame, so a hidden tab shows up as missing frames and missing paint metrics.
  visibility: () => ({
    html: doc("", `${IMG}${INTRO}<script src="/assets/raf.js"></script>`),
    routes: { "/assets/hero.png": hero(0), "/assets/raf.js": js(`window.__frames=0;function f(){window.__frames++;requestAnimationFrame(f)}requestAnimationFrame(f);`) },
    truth: {},
  }),
};

export function startFixture({ port = 0, makePage = (name, params) => scenarios[name](params) } = {}) {
  let page = null;
  let log = [];
  let collected = [];
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://fixture").pathname;
    if (path === "/collect") {
      let body = "";
      for await (const chunk of request) body += chunk;
      collected.push(JSON.parse(body));
      response.writeHead(204).end();
      return;
    }
    const startedAt = Date.now();
    const route = !page ? null : path === "/" ? { type: "text/html", body: page.html, delay: page.docDelay ?? 0 } : (page.routes?.[path] ?? page.dynamic?.(path));
    if (!route) {
      response.writeHead(404, NO_STORE).end();
      log.push({ path, status: 404, startedAt });
      return;
    }
    await sleep(route.delay ?? 0);
    const body = typeof route.body === "function" ? route.body() : route.body;
    response.writeHead(route.status ?? 200, { "content-type": route.type, ...NO_STORE, ...route.headers });
    response.end(body);
    log.push({ path, status: route.status ?? 200, bytes: Buffer.byteLength(body), startedAt, heldFor: route.delay ?? 0 });
  });
  return new Promise((ready) =>
    server.listen(port, "127.0.0.1", () =>
      ready({
        url: `http://127.0.0.1:${server.address().port}/`,
        show(name, params = {}) {
          page = makePage(name, params);
          log = [];
          collected = [];
          return page.truth;
        },
        requests: () => log,
        collected: () => collected,
        stop: () =>
          new Promise((done) => {
            server.closeAllConnections();
            server.close(done);
          }),
      }),
    ),
  );
}
