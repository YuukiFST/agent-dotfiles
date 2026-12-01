// One isolated Chrome per tool: same binary and flags, own profile and port. Only these PIDs are ever killed.
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
export const WINDOW = [1000, 800];

export async function launchChrome({ port, headed = false }) {
  const profile = mkdtempSync(join(tmpdir(), "bp-chrome-"));
  const args = [
    ...(headed ? [] : ["--headless=new"]),
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    `--window-size=${WINDOW.join(",")}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-sync",
    "about:blank",
  ];
  const child = spawn(CHROME, args, { stdio: "ignore" });
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; ; attempt++) {
    const up = await fetch(`${url}/json/version`).then((r) => r.ok, () => false);
    if (up) break;
    if (attempt === 100) throw new Error(`Chrome did not open ${url}`);
    await new Promise((done) => setTimeout(done, 100));
  }
  const version = (await (await fetch(`${url}/json/version`)).json()).Browser;
  return {
    url,
    version,
    async stop() {
      const exited = child.exitCode !== null || child.signalCode !== null ? Promise.resolve() : new Promise((done) => child.once("exit", done));
      if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else child.kill("SIGKILL");
      await exited;
      // Renderer children release the profile a moment after the browser process exits.
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
      } catch (error) {
        console.error(`left profile ${profile}: ${error.code}`);
      }
    },
  };
}
