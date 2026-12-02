// The details card, as T3 Code's thread details card (apps/web/src/components/chat in
// github.com/pingdotgg/t3code, MIT): workspace, version control, plan usage, context and machine
// load sections, with that source's dark-theme sizes and colors.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";

export const CARD_WIDTH = 280;
const C = {
  surface: "#111111d6",
  edge: "#f5f5f51a",
  rule: "#191919a6",
  text: "#f5f5f5cc",
  muted: "#818181",
  hover: "#ffffff14",
  track: "#81818133",
  fill: "#f5f5f5cc",
  tick: "#f5f5f5bf",
  error: "#fb414a",
  warning: "#fe9a00",
  errorText: "#ff6467",
  warningText: "#ffb900",
  added: "#00d492",
  removed: "#ff6467",
};
const PR_COLORS = { open: "#5ee9b5e6", draft: "#9f9fa9cc", closed: "#ffa2a2e6", merged: "#c4b4ffe6" };
const PR_ICONS = { open: "git-pull-request", draft: "git-pull-request-draft", closed: "git-pull-request-closed", merged: "git-merge" };
const ICON = (name) => `mods/thread-details/icons/${name}.svg`;
// A 12px Segoe UI glyph averages under this; the meter columns size to their widest text.
const GLYPH_PX = 7.4;
const LABEL_MAX = 112;
const VALUE_MAX = 150;
const WEEK_S = 7 * 86400;

const textWidth = (text) => Math.ceil(text.length * GLYPH_PX);

// T3 Code's token count: "950", "9.8k", "177k", "1m", "1.5m".
export function tokens(n) {
  if (n < 1000) return String(Math.round(n));
  if (n < 1e4) return `${(n / 1e3).toFixed(1)}k`;
  if (n < 999.5e3) return `${Math.round(n / 1e3)}k`;
  return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}m`;
}

// Base 1024: two decimals under 10, one under 100, none above ("21.3 GB", "834 GB").
export function bytes(n) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0)} ${units[i]}`;
}

function section(rows) {
  return v_flex().flex_none().px(8).pt(8).pb(10).children(rows);
}

function row(id, icon, label, { trailing, tooltip, action, iconSize = 16 } = {}) {
  return h_flex().id(id).h(32).px(10).gap(10).items_center().rounded(8).text_size(13).font_weight(500).text_color(C.text)
    .hover((s) => s.bg(C.hover)).when(Boolean(action), (el) => el.cursor_pointer().on_click(action))
    .when(Boolean(tooltip), (el) => el.tooltip(tooltip))
    .child(svg(ICON(icon)).size(iconSize).flex_none().text_color(C.muted))
    .child(h_flex().flex_1().min_w(0).gap(6).items_center().children([label].flat()))
    .when(Boolean(trailing), (el) => el.child(trailing));
}

const chevron = () => svg(ICON("chevron-down")).size(16).flex_none().text_color(C.muted);

function prRow(pr, openUrl) {
  const color = PR_COLORS[pr.state] ?? C.muted;
  return v_flex().id("details-pr").pt(6).pb(6).rounded(8).hover((s) => s.bg(C.hover))
    .child(h_flex().min_h(32).px(10).gap(10).items_start().text_size(13).font_weight(500).text_color(C.text)
      .child(svg(ICON(PR_ICONS[pr.state] ?? "git-pull-request")).size(16).mt(1).flex_none().text_color(color))
      .child(div().flex_1().min_w(0).line_height(18).whitespace_normal().child(pr.title)))
    .child(h_flex().h(20).pl(36).pr(10).gap(6).items_center().text_size(12).text_color(C.muted)
      .child(`#${pr.number}`)
      .child(div().flex_1())
      .child(div().id("details-pr-open").h(20).px(6).rounded(6).flex().items_center().bg(C.hover).font_weight(500).text_color(C.text)
        .cursor_pointer().on_click(() => openUrl(pr.url)).child("Open")));
}

function changesRow(checkout) {
  const count = (n, sign, color) => div().text_color(n ? color : C.muted).child(`${sign}${n.toLocaleString("en-US")}`);
  return row("details-changes", "file-diff", [
    div().flex_none().child("Changes"),
    div().min_w(0).truncate().font_weight(400).text_color(C.muted).child(checkout.base ? `vs ${checkout.base}` : "Uncommitted"),
  ], { trailing: h_flex().flex_none().gap(8).font_family("Consolas").text_size(12).child(count(checkout.added, "+", C.added)).child(count(checkout.removed, "-", C.removed)) });
}

// meters: [{ id, label, pct?, tick?, value, tone? }], tone "error" | "warning", muted: a gray fill.
// A meter with no pct is a figure with no limit to measure against: no bar, the value at the row's end.
function meterSection(meters, muted) {
  const labelWidth = Math.min(LABEL_MAX, Math.max(...meters.map((m) => textWidth(m.label))));
  const valueWidth = Math.min(VALUE_MAX, Math.max(...meters.map((m) => textWidth(m.value))));
  return section(meters.map((m) => {
    const fill = m.tone === "error" ? C.error : m.tone === "warning" ? C.warning : muted ? C.muted : C.fill;
    const valueColor = m.tone === "error" ? C.errorText : m.tone === "warning" ? C.warningText : C.text;
    const pct = Math.min(100, Math.max(0, m.pct));
    return h_flex().id(`meter-${m.id}`).h(24).px(10).gap(12).items_center().rounded(8).text_size(12).hover((s) => s.bg(C.hover))
      .when(Boolean(m.tooltip), (el) => el.tooltip(m.tooltip))
      .child(div().w(labelWidth).flex_none().truncate().text_color(C.muted).child(m.label))
      .child(!Number.isFinite(m.pct) ? div().flex_1().min_w(0) : div().relative().flex_1().min_w(48).h(3).rounded(2).bg(C.track)
        .child(div().h(3).min_w(6).rounded(2).bg(fill).w(`${pct}%`))
        .when(Number.isFinite(m.tick), (el) => el.child(div().absolute().top(-3).left(`${Math.min(100, Math.max(0, m.tick))}%`).w(1).h(9).bg(C.tick))))
      .child(div().w(valueWidth).flex_none().flex().justify_end().font_weight(500).text_color(valueColor).child(div().min_w(0).truncate().child(m.value)));
  }));
}

// The plan's weekly limits as T3 Code shows them: the bar is what is left, the tick how much of
// the week is left, so a fill short of the tick is spending faster than time passes.
function usageMeters(windows) {
  const now = Date.now() / 1000;
  return windows.filter((w) => w.kind === "week" || w.kind === "model").map((w) => {
    const left = Math.max(0, 100 - w.percent);
    const timeLeft = w.resetsAt ? (100 * Math.max(0, w.resetsAt - now)) / WEEK_S : undefined;
    return {
      id: `usage-${w.kind}`,
      label: w.kind === "week" ? "Weekly" : `Weekly · ${w.label}`,
      pct: left,
      tick: timeLeft,
      value: `${Math.round(left)}%`,
      tone: left <= 10 ? "error" : left <= 20 ? "warning" : null,
      tooltip: `${Math.round(w.percent)}% used`,
    };
  });
}

function contextMeter(ctx) {
  const pct = (100 * ctx.total) / ctx.window;
  return {
    id: "context",
    label: "Context",
    pct,
    tick: ctx.cap > 0 ? (100 * ctx.cap) / ctx.window : undefined,
    value: `${tokens(ctx.total)} / ${tokens(ctx.window)}`,
    tone: pct >= 90 ? "error" : pct >= 80 ? "warning" : null,
  };
}

// OpenCode bills by provider, with no plan limit: what the last 7 days spent instead.
function openCodeMeters(usage) {
  return [
    { id: "opencode-tokens", label: "Tokens · 7d", value: tokens(usage.tokens ?? 0) },
    { id: "opencode-cost", label: "Cost · 7d", value: Number.isFinite(usage.cost) ? `$${usage.cost.toFixed(2)}` : "—" },
    { id: "opencode-sessions", label: "Sessions · 7d", value: String(usage.sessions ?? 0) },
    usage.topModel && { id: "opencode-model", label: "Top model", value: usage.topModel, tooltip: usage.topModel },
  ].filter(Boolean);
}

const loadTone = (pct) => (pct >= 90 ? "error" : pct >= 80 ? "warning" : null);

function machineMeters(m) {
  const memPct = (100 * m.usedBytes) / m.totalBytes;
  const meters = [
    { id: "cpu", label: "CPU", pct: m.cpu, value: `${Math.round(m.cpu)}%`, tone: loadTone(m.cpu) },
    { id: "memory", label: "Memory", pct: memPct, value: `${bytes(m.usedBytes)} / ${bytes(m.totalBytes)}`, tone: loadTone(memPct) },
  ];
  if (m.diskSize) {
    const diskPct = (100 * (m.diskSize - m.diskFree)) / m.diskSize;
    meters.push({ id: "disk", label: "Disk", pct: diskPct, value: `${bytes(m.diskFree)} free`, tone: loadTone(diskPct) });
  }
  return meters;
}

// d: { machine, folder, checkout, pr, provider, windows, opencode, ctx, load }: windows is the Claude
// plan's limits and opencode OpenCode's spend, each set only for a thread of that agent.
// actions: { openFolder, openEditor, openUrl }.
export function detailsCard(d, actions) {
  const sections = [
    section([
      row("details-machine", "server", div().min_w(0).truncate().child(d.machine), {
        iconSize: 18,
        tooltip: d.folder,
        action: actions.openFolder,
        trailing: svg(ICON(d.checkout ? "folder-git" : "folder")).size(16).flex_none().text_color(C.muted),
      }),
      row("details-open", "code-xml", "Open in Zed", { action: actions.openEditor, trailing: chevron() }),
    ]),
  ];
  if (d.checkout) {
    sections.push(section([
      d.checkout.branch && row("details-branch", "git-branch", div().min_w(0).truncate().text_ellipsis_middle().child(d.checkout.branch), { trailing: chevron() }),
      d.pr && prRow(d.pr, actions.openUrl),
      row("details-commit", "git-commit-horizontal", [
        div().flex_none().child("Commit"),
        div().min_w(0).truncate().font_weight(400).text_color(C.muted).child(d.checkout.dirtyFiles ? `${d.checkout.dirtyFiles} changed ${d.checkout.dirtyFiles === 1 ? "file" : "files"}` : "Clean"),
      ], { trailing: chevron() }),
      changesRow(d.checkout),
    ].filter(Boolean)));
  }
  const usage = usageMeters(d.windows ?? []);
  if (usage.length) sections.push(meterSection(usage, false));
  if (d.opencode) sections.push(meterSection(openCodeMeters(d.opencode), true));
  if (d.ctx) sections.push(meterSection([contextMeter(d.ctx)], true));
  if (d.load) sections.push(meterSection(machineMeters(d.load), true));
  return v_flex().id("details-card").w(CARD_WIDTH).flex_none().rounded(16).border(1).border_color(C.edge).bg(C.surface).overflow_hidden()
    .font_family("Segoe UI")
    .children(sections.map((s, i) => (i === 0 ? s : s.border_t(1).border_color(C.rule))));
}
