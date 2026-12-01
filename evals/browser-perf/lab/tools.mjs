// Runs each tool the way an agent's shell does. Every call returns its text, wall time and output size, because output
// size is what an agent pays for in tokens.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

function run(command, args, { env = {}, input, timeout = 120_000 } = {}) {
  return new Promise((done) => {
    const startedAt = performance.now();
    const child = spawn([command, ...args].join(" "), { env: { ...process.env, ...env }, shell: true, stdio: ["pipe", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    const timer = setTimeout(() => child.kill(), timeout);
    child.on("close", (code) => {
      clearTimeout(timer);
      done({ code, output, wallMs: performance.now() - startedAt });
    });
    child.stdin.end(input ?? "");
  });
}

export const shell = run;

export function axiClient(cdpUrl, session) {
  const env = { CHROME_DEVTOOLS_AXI_BROWSER_URL: cdpUrl, CHROME_DEVTOOLS_AXI_SESSION: session };
  const quote = (arg) => (/^[\w@:./-]+$/.test(arg) ? arg : `"${arg}"`);
  return {
    call: (...args) => run("chrome-devtools-axi", args.map(quote), { env }),
    stop: () => run("chrome-devtools-axi", ["stop"], { env }),
  };
}

const PROBE = readFileSync(join(here, "harness_probe.py"), "utf8");

export function harnessClient(cdpUrl, name, home) {
  const env = { BU_CDP_URL: cdpUrl, BU_NAME: name, BH_HOME: home, BH_TAB_MARKER: "0" };
  return {
    async probe(request) {
      const result = await run("browser-harness", [], { env, input: `REQ = ${JSON.stringify(request).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None")}\n${PROBE}` });
      const line = result.output.split("\n").find((l) => l.startsWith("PROBE "));
      return { ...result, parsed: line ? JSON.parse(line.slice(6)) : { error: result.output.slice(-400) } };
    },
    stop: () => run("browser-harness", ["--reload"], { env }),
    raw: (input) => run("browser-harness", [], { env, input }),
  };
}

const BPERF = join(here, "..", "hybrid", "bperf.mjs");

export function bperfClient(cdpUrl, name, home, workDir) {
  const env = { BU_CDP_URL: cdpUrl, BU_NAME: name, BH_HOME: home, BH_TAB_MARKER: "0", BPERF_DIR: workDir };
  const quote = (arg) => (/^[\w@:./#-]+$/.test(arg) ? arg : `"${arg}"`);
  return {
    async call(...args) {
      const result = await run("node", [`"${BPERF}"`, ...args.map(quote)], { env });
      let parsed;
      try {
        parsed = JSON.parse(result.output.trim().split("\n").at(-1));
      } catch {
        parsed = { error: result.output.slice(-400) };
      }
      return { ...result, parsed };
    },
    stop: () => run("browser-harness", ["--reload"], { env }),
  };
}
