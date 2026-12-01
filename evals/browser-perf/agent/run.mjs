#!/usr/bin/env node
// Agent layer: headless Claude Code sessions, one arm of skills each, graded by agent/tasks.mjs against ground truth.
// Every run gets its own fixture and Chrome. Finished runs are kept, so a rerun fills in what is missing; it also redoes
// inconclusive runs and runs whose inputs hash (kit instructions, tasks.mjs, probes) no longer matches.
// Run:     node agent/run.mjs --out <dir> [--arms axi,harness-raw,harness-recipe,hybrid] [--tasks a,b] [--reps 5]
//                             [--model sonnet] [--parallel 3] [--budget 1.5] [--spend-cap 60] [--timeout-s 600]
// Analyze: node agent/analyze.mjs --out <dir>
import { execSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchChrome } from "../lib/chrome.mjs";
import { startFixture } from "../lib/fixture.mjs";
import { axiClient, harnessClient } from "../lab/tools.mjs";
import { TASKS, paramsFor } from "./tasks.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");
const flags = process.argv.slice(2);
const flag = (name, fallback) => (flags.includes(`--${name}`) ? flags[flags.indexOf(`--${name}`) + 1] : fallback);
const out = resolve(flag("out", join(tmpdir(), "browser-perf-out")), "agent");
const arms = flag("arms", "axi,harness-raw,harness-recipe,hybrid").split(",");
const taskNames = flag("tasks", Object.keys(TASKS).join(",")).split(",");
const reps = Number(flag("reps", "5"));
const model = flag("model", "sonnet");
const parallel = Number(flag("parallel", "3"));
const budget = flag("budget", "1.5");
const spendCap = Number(flag("spend-cap", "60"));
const RUN_TIMEOUT_MS = Number(flag("timeout-s", "600")) * 1000;

const ARM_SKILLS = { axi: ["web-perf", "chrome-devtools-axi"], "harness-raw": ["browser-harness"], "harness-recipe": ["web-perf", "browser-harness"], hybrid: ["web-perf", "browser-harness"] };
// ~/.claude/skills stay listed under `--setting-sources project`, and agents reached for those names, were blocked, and hand-wrote
// CDP in every arm. So no arm gets the Skill tool: its instructions go straight into the system prompt.
const OWN_TOOL = { axi: /chrome-devtools-axi/, "harness-raw": /browser-harness/, "harness-recipe": /browser-harness/, hybrid: /bperf/ };
const FOREIGN_TOOL = { axi: /browser-harness/, "harness-raw": /chrome-devtools-(axi|mcp)/, "harness-recipe": /chrome-devtools-(axi|mcp)/, hybrid: /chrome-devtools-(axi|mcp)/ };
// The live skill dirs hold every arm's instructions, and this eval holds the tasks and their truth.
const LEAK_PATH = /[\\/]\.claude[\\/]skills|[\\/]\.agents[\\/]skills|evals[\\/]browser-perf/i;

function contamination(arm, calls) {
  const reasons = [];
  for (const call of calls) {
    if (FOREIGN_TOOL[arm].test(call.command ?? "")) reasons.push(`${call.name} ran the other arm's tool: ${call.command.slice(0, 120)}`);
    const touched = [call.command, call.path, call.pattern].filter(Boolean).join(" ");
    if (LEAK_PATH.test(touched)) reasons.push(`${call.name} read outside its kit: ${touched.slice(0, 120)}`);
  }
  return reasons;
}

// web-perf with its tool-specific sections swapped for the browser-harness recipe, which ships the lab's own probe.
function installRecipe(skillDir, sectionPath) {
  const file = join(skillDir, "SKILL.md");
  const skill = readFileSync(file, "utf8");
  const start = skill.indexOf("### 3 Lab trace");
  const end = skill.indexOf("### 6 Codebase");
  if (start < 0 || end < 0) throw new Error("web-perf no longer has the sections the recipe replaces");
  const section = readFileSync(sectionPath, "utf8").replaceAll("SKILL_DIR", skillDir.replaceAll("\\", "/"));
  writeFileSync(file, skill.slice(0, start) + section + skill.slice(end));
}

function buildKit(arm, root) {
  const kit = join(root, `kit-${arm}`);
  mkdirSync(join(kit, ".claude-plugin"), { recursive: true });
  writeFileSync(join(kit, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "kit" }));
  for (const skill of ARM_SKILLS[arm]) cpSync(join(repo, "skills", skill), join(kit, "skills", skill), { recursive: true });
  if (arm === "harness-recipe") {
    const skillDir = join(kit, "skills", "web-perf");
    installRecipe(skillDir, join(here, "recipe", "section.md"));
    mkdirSync(join(skillDir, "scripts"), { recursive: true });
    copyFileSync(resolve(here, "../lab/harness_probe.py"), join(skillDir, "scripts", "harness_probe.py"));
  }
  if (arm === "hybrid") installRecipe(join(kit, "skills", "web-perf"), resolve(here, "../hybrid/section.md"));
  const body = ARM_SKILLS[arm].map((skill) => readFileSync(join(kit, "skills", skill, "SKILL.md"), "utf8").replace(/^---\n.*?\n---\n/s, "")).join("\n\n");
  writeFileSync(join(kit, "instructions.md"), `Measure with the tools these instructions document. They are installed and on PATH.\n\n${body}`);
  return kit;
}

const posix = (path) => path.replaceAll("\\", "/").replace(/^([A-Za-z]):/, (_, drive) => `/${drive.toLowerCase()}`);
const toolPath = (tool) => process.env.PATH.split(delimiter).map((dir) => join(dir, process.platform === "win32" && tool === "browser-harness" ? `${tool}.exe` : tool)).find(existsSync);

// PATH holds the real install dirs of neither tool; each arm gets shims for its own tool only, so the other is absent.
function buildBin(arm, root, realPaths) {
  const bin = join(root, `bin-${arm}`);
  mkdirSync(bin, { recursive: true });
  const shim = (name, body) => writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  if (arm === "axi") shim("chrome-devtools-axi", `exec "${posix(realPaths.axi)}" "$@"`);
  else {
    shim("browser-harness", `exec "${posix(realPaths.harness)}" "$@"`);
    if (arm === "hybrid") shim("bperf", `BPERF_HARNESS="${realPaths.harness.replaceAll("\\", "/")}" exec node "${posix(resolve(here, "../hybrid/bperf.mjs"))}" "$@"`);
    shim("npx", `case "$*" in *chrome-devtools*) echo "npx: package not available" >&2; exit 127;; esac\nexec "${posix(realPaths.npx)}" "$@"`);
  }
  return bin;
}

const SCRUBBED_DIRS = (realPaths) => [dirname(realPaths.axi), dirname(realPaths.harness)].map((dir) => dir.toLowerCase());

function runClaude({ prompt, kit, cwd, env, transcriptPath }) {
  return new Promise((done) => {
    const args = ["-p", "--model", model, "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--setting-sources", "project", "--strict-mcp-config", "--append-system-prompt-file", join(kit, "instructions.md"), "--tools", "Bash,Read,Write,Edit,Glob,Grep,WebFetch", "--permission-mode", "bypassPermissions", "--max-budget-usd", budget];
    const quoted = [`"${realPaths.claude}"`, ...args.map((arg) => (/^[\w./:-]+$/.test(arg) ? arg : `"${arg}"`))].join(" ");
    // detached gives the shell its own process group on POSIX, so the timeout reaches claude and its tools too.
    const child = spawn(quoted, { cwd, env, shell: true, detached: process.platform !== "win32", stdio: ["pipe", "pipe", "pipe"] });
    const file = createWriteStream(transcriptPath);
    child.stdout.pipe(file);
    child.stderr.pipe(file);
    child.stdin.end(prompt);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, RUN_TIMEOUT_MS);
    child.on("close", (code) => {
      clearTimeout(timer);
      file.end(() => done({ code, timedOut }));
    });
  });
}

// With shell: true the child is the shell, and killing it leaves claude running.
function killTree(child) {
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else process.kill(-child.pid, "SIGKILL");
}

function readTranscript(path) {
  const lines = readFileSync(path, "utf8").split("\n").filter((line) => line.startsWith("{")).map((line) => JSON.parse(line));
  const calls = lines.filter((line) => line.type === "assistant").flatMap((line) => line.message.content.filter((part) => part.type === "tool_use")).map((part) => ({ name: part.name, command: part.input?.command, skill: part.input?.skill, path: part.input?.file_path ?? part.input?.path, pattern: part.input?.pattern }));
  const init = lines.find((line) => line.type === "system" && line.subtype === "init");
  const end = lines.findLast((line) => line.type === "result");
  return { calls, init, end };
}

async function runOne({ arm, task, rep, slot, kits, bins, scrubbed }) {
  const folder = join(out, arm, task, String(rep));
  mkdirSync(folder, { recursive: true });
  const definition = TASKS[task];
  const fixture = await startFixture();
  const truth = fixture.show(definition.scenario, paramsFor(task, rep));
  const chrome = await launchChrome({ port: 9600 + slot });
  const home = mkdtempSync(join(tmpdir(), "bp-harness-"));
  const cwd = mkdtempSync(join(tmpdir(), "acme-store-"));
  const session = `bp${slot}`;
  const path = [bins[arm], ...process.env.PATH.split(delimiter).filter((dir) => !scrubbed.includes(dir.replace(/[\\/]+$/, "").toLowerCase()))].join(delimiter);
  const env = { ...process.env, PATH: path, CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1", BU_CDP_URL: chrome.url, BU_NAME: session, BH_HOME: home, BH_TAB_MARKER: "0", CHROME_DEVTOOLS_AXI_BROWSER_URL: chrome.url, CHROME_DEVTOOLS_AXI_SESSION: session };
  const transcriptPath = join(folder, "transcript.jsonl");
  const startedAt = Date.now();
  let result;
  try {
    const claude = await runClaude({ prompt: definition.prompt(fixture.url), kit: kits[arm], cwd, env, transcriptPath });
    const { calls, init, end } = readTranscript(transcriptPath);
    const reportPath = join(cwd, "report.json");
    let report = null;
    let reportError = null;
    if (existsSync(reportPath)) {
      copyFileSync(reportPath, join(folder, "report.json"));
      try {
        report = JSON.parse(readFileSync(reportPath, "utf8"));
      } catch (error) {
        reportError = String(error).slice(0, 200);
      }
    } else reportError = "no report.json";
    const checks = report ? definition.score(report, truth, { collected: fixture.collected() }) : {};
    const served = fixture.requests();
    const leaks = contamination(arm, calls);
    result = {
      arm,
      task,
      rep,
      truth,
      params: paramsFor(task, rep),
      collected: fixture.collected().slice(-3),
      pass: Boolean(report) && Object.values(checks).every(Boolean),
      checks,
      reportError,
      inconclusive: claude.timedOut ? "timeout" : (end?.is_error ?? true) ? (end?.subtype ?? "no result event") : null,
      contaminated: leaks.length > 0,
      contamination: leaks.slice(0, 5),
      ownToolCalls: calls.filter((call) => OWN_TOOL[arm].test(call.command ?? "")).length,
      servedRequests: served.length,
      toolCalls: calls.length,
      browserCalls: calls.filter((call) => /browser-harness|chrome-devtools-axi|lighthouse|bperf/.test(call.command ?? "")).length,
      model: Object.keys(end?.modelUsage ?? {}),
      costUsd: end?.total_cost_usd ?? null,
      turns: end?.num_turns ?? null,
      tokens: end?.usage ?? null,
      wallMs: Date.now() - startedAt,
      provenance: { ...provenance, chrome: chrome.version },
    };
  } catch (error) {
    result = { arm, task, rep, inconclusive: String(error).slice(0, 300), pass: false, wallMs: Date.now() - startedAt, provenance: { ...provenance, chrome: chrome.version } };
  } finally {
    await axiClient(chrome.url, session).stop();
    await harnessClient(chrome.url, session, home).stop();
    await chrome.stop();
    await fixture.stop();
    rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    rmSync(cwd, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
  writeFileSync(join(folder, "result.json"), JSON.stringify(result, null, 1));
  return result;
}

function spentSoFar() {
  if (!existsSync(out)) return 0;
  let total = 0;
  for (const arm of readdirSync(out)) {
    for (const task of readdirSync(join(out, arm))) {
      for (const rep of readdirSync(join(out, arm, task))) {
        const file = join(out, arm, task, rep, "result.json");
        if (existsSync(file)) total += JSON.parse(readFileSync(file, "utf8")).costUsd ?? 0;
      }
    }
  }
  return total;
}

const realPaths = { axi: toolPath("chrome-devtools-axi"), harness: toolPath("browser-harness"), npx: toolPath("npx"), claude: toolPath("claude.cmd") };
if (Object.values(realPaths).some((path) => !path)) throw new Error(`missing tool: ${JSON.stringify(realPaths)}`);
const scratch = mkdtempSync(join(tmpdir(), "bp-kits-"));
// Every arm's kit, not only the ones run now: the inputs hash covers all of them, since README replaces a changed run in every arm.
const kits = Object.fromEntries(Object.keys(ARM_SKILLS).map((arm) => [arm, buildKit(arm, scratch)]));
const bins = Object.fromEntries(arms.map((arm) => [arm, buildBin(arm, scratch, realPaths)]));
const scrubbed = SCRUBBED_DIRS(realPaths);

function versionOf(path) {
  const runnable = process.platform === "win32" && existsSync(`${path}.cmd`) ? `${path}.cmd` : path;
  try {
    return execSync(`"${runnable}" --version`, { encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "pipe"] }).trim().split("\n")[0];
  } catch (error) {
    return `unknown: ${String(error.message).split("\n")[0].slice(0, 120)}`;
  }
}

// The recipe embeds the kit's absolute path, which changes every invocation; the hash sees a placeholder instead.
function inputsHash() {
  const hash = createHash("sha256");
  for (const arm of Object.keys(ARM_SKILLS)) hash.update(readFileSync(join(kits[arm], "instructions.md"), "utf8").replaceAll(scratch.replaceAll("\\", "/"), "<kits>"));
  for (const file of [join(here, "tasks.mjs"), resolve(here, "../lab/harness_probe.py"), resolve(here, "../hybrid/bperf.mjs")]) hash.update(readFileSync(file));
  return hash.digest("hex").slice(0, 16);
}

const provenance = {
  repoSha: execSync(`git -C "${repo}" rev-parse HEAD`, { encoding: "utf8" }).trim(),
  inputsHash: inputsHash(),
  versions: { claude: versionOf(realPaths.claude), "chrome-devtools-axi": versionOf(realPaths.axi), "browser-harness": versionOf(realPaths.harness) },
};

function needsRun(file) {
  if (!existsSync(file)) return "missing";
  let previous;
  try {
    previous = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return "unreadable";
  }
  if (previous.inconclusive) return "inconclusive";
  if (previous.provenance?.inputsHash !== provenance.inputsHash) return "stale inputs";
  return null;
}

// Rep, then task, then arm: every arm of one rep and task runs close together, so machine load falls evenly on the arms.
const jobs = [];
for (let rep = 0; rep < reps; rep++) for (const task of taskNames) for (const arm of arms) {
  const reason = needsRun(join(out, arm, task, String(rep), "result.json"));
  if (reason) jobs.push({ arm, task, rep, reason });
}
const redo = Object.entries(Object.groupBy(jobs.filter((job) => job.reason !== "missing"), (job) => job.reason)).map(([reason, list]) => `${list.length} ${reason}`);
console.log(`${jobs.length} runs on ${model}, ${parallel} at once, spend cap $${spendCap}${redo.length ? `; redoing ${redo.join(", ")}` : ""}`);
console.log(`inputs ${provenance.inputsHash}, repo ${provenance.repoSha.slice(0, 7)}, ${JSON.stringify(provenance.versions)}`);

let next = 0;
let spent = spentSoFar();
await Promise.all(
  Array.from({ length: parallel }, async (_, slot) => {
    while (next < jobs.length && spent < spendCap) {
      const job = jobs[next++];
      const result = await runOne({ ...job, slot, kits, bins, scrubbed });
      spent += result.costUsd ?? 0;
      console.log(`${job.arm} ${job.task} ${job.rep} ${result.pass ? "PASS" : "fail"} ${JSON.stringify(result.checks ?? {})} $${(result.costUsd ?? 0).toFixed(3)} ${Math.round(result.wallMs / 1000)}s ${result.inconclusive ?? ""}${result.contaminated ? " CONTAMINATED" : ""} [total $${spent.toFixed(2)}]`);
    }
  }),
);
if (next < jobs.length) console.log(`stopped at the spend cap with ${jobs.length - next} runs left; rerun with a higher --spend-cap to fill them in`);
rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
