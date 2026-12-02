// The shown thread's details beside the terminal, as T3 Code's thread details card: where it
// runs, its checkout and pull request, what its agent allows or spent (the Claude plan's weekly
// limits, or OpenCode's last 7 days), its context and the machine's load. The thread is the
// focused terminal of the shown tab.

import { View, div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { agents, checking, exec, panes, spaces, theme } from "herdr";
import { PlanUsage } from "./plan-usage.js";
import { providerOf, readCheckout, readContext, readMachine, readOpenCode, readPullRequest } from "./readings.js";
import { detailsCard } from "./card.js";

const LIVE_MS = 5000;
const CHECKOUT_MS = 30000;
const PULL_REQUEST_MS = 60000;
// OpenCode keeps its numbers in a database read by a node script: a slower beat than the files.
const OPENCODE_MS = 15000;
// The card's 12px inset from the work area's top and right edges.
const INSET = 12;

function shownTerminal() {
  const space = spaces().find((s) => s.active);
  const tab = space?.tabs.find((x) => x.active);
  const mine = panes().filter((p) => p.tab === tab?.id && p.terminal);
  return mine.find((p) => p.focused) ?? mine[0] ?? null;
}

export default class ThreadDetails extends View {
  init(_props, cx) {
    this.machine = "";
    this.folder = null;
    this.checkout = null;
    this.pr = null;
    this.ctx = null;
    this.load = null;
    this.provider = null;
    this.plan = null;
    this.opencode = null;
    if (checking()) return;
    cx.spawn(async (cx) => {
      const r = await exec("hostname", []).catch(() => null);
      this.machine = r?.code === 0 ? r.stdout.trim() : "This computer";
      cx.notify();
    });
    this.readLive(cx);
    cx.timer.every(LIVE_MS, (cx) => this.readLive(cx));
    cx.timer.every(CHECKOUT_MS, (cx) => this.readRepository(cx, false));
    cx.timer.every(PULL_REQUEST_MS, (cx) => this.readRepository(cx, true));
    cx.timer.every(OPENCODE_MS, (cx) => this.readOpenCodeUsage(cx));
  }

  // The Claude plan is read only once a Claude thread shows: its script calls the plan's API.
  followProvider(pane, cx) {
    const agent = pane?.terminal ? agents().find((a) => a.address === pane.terminal) : null;
    const provider = providerOf(agent, pane?.program);
    if (provider === "claude" && !this.plan) this.plan = new PlanUsage(cx);
    const hasChanged = provider !== this.provider;
    this.provider = provider;
    this.agentTitle = agent?.title ?? null;
    if (hasChanged && provider === "opencode") this.readOpenCodeUsage(cx);
    return hasChanged;
  }

  readOpenCodeUsage(cx) {
    if (this.provider !== "opencode" || this.isReadingOpenCode) return;
    this.isReadingOpenCode = true;
    const pane = shownTerminal();
    cx.spawn(async (cx) => {
      const usage = await readOpenCode(pane?.terminal, this.agentTitle, pane?.cwd);
      this.isReadingOpenCode = false;
      if (JSON.stringify(usage) === JSON.stringify(this.opencode)) return;
      this.opencode = usage;
      cx.notify();
    });
  }

  // The context and machine readings, and a fresh look at the repository when the thread moved.
  // A machine reading can outlast the interval (a stuck WMI holds it 8s): one at a time.
  readLive(cx) {
    if (this.isReadingLive) return;
    this.isReadingLive = true;
    const pane = shownTerminal();
    const hasNewProvider = this.followProvider(pane, cx);
    cx.spawn(async (cx) => {
      const [ctx, load] = await Promise.all([readContext(pane?.terminal), readMachine()]);
      this.isReadingLive = false;
      const shown = JSON.stringify([ctx, load && [Math.round(load.cpu), Math.round(load.usedBytes / 1e8), Math.round(load.diskFree / 1e9)]]);
      const hasMoved = (pane?.cwd ?? null) !== this.folder;
      this.folder = pane?.cwd ?? null;
      if (hasMoved) this.readRepository(cx, true);
      if (shown === this.shownLive && !hasMoved && !hasNewProvider) return;
      this.shownLive = shown;
      this.ctx = ctx;
      this.load = load;
      cx.notify();
    });
  }

  readRepository(cx, withPullRequest) {
    const folder = this.folder;
    cx.spawn(async (cx) => {
      const checkout = folder ? await readCheckout(folder).catch(() => null) : null;
      const pr = checkout?.branch && withPullRequest ? await readPullRequest(folder) : withPullRequest ? null : this.pr;
      if (folder !== this.folder) return;
      const shown = JSON.stringify([checkout, pr]);
      if (shown === this.shownRepository) return;
      this.shownRepository = shown;
      this.checkout = checkout;
      this.pr = pr;
      cx.notify();
    });
  }

  render() {
    const t = theme();
    const open = (program, args) => exec(program, args).catch(() => null);
    const windowsPath = (p) => p.replaceAll("/", "\\");
    return v_flex().size_full().pt(INSET).pr(INSET).items_end().bg(t.canvas)
      .child(this.folder || this.load ? detailsCard({
        machine: this.machine,
        folder: this.folder,
        checkout: this.checkout,
        pr: this.pr,
        provider: this.provider,
        windows: this.provider === "claude" ? this.plan?.reading?.windows : null,
        opencode: this.provider === "opencode" ? this.opencode : null,
        ctx: this.ctx,
        load: this.load,
      }, {
        openFolder: () => this.folder && open("explorer.exe", [windowsPath(this.folder)]),
        openEditor: () => this.folder && open("zed", [this.folder]),
        openUrl: (url) => open("cmd.exe", ["/c", "start", "", url]),
      }) : div());
  }
}
