// The Hardware Monitor, in the place of the Context Window Map: how busy the machine is and what is
// stuck, as one bar per resource.

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { clock } from "./hardware-analysis.js";

const NUMBER_FONT = "Geist Mono";
const SECTION_GAP = 14;
const CARD_RADIUS = 8;
const BAR_HEIGHT = 3;
const ROW_HEIGHT = 24;
const ROW_GAP = 12;
// Fits "Memory", the longest label, in the 12.5px UI font.
const LABEL_WIDTH = 56;
// Fits "16.2 / 31.9 GB", the widest figure, in the number font at 11.5px.
const FIGURE_WIDTH = 100;
const GIB = 1073741824;
const TINT_ALPHA = "14";
const TINT_BORDER_ALPHA = "50";
// The same thresholds as the plan gauges and the footer meters, so one reading has one color.
const HOT_PCT = 90;
const WARM_PCT = 70;

const heatColor = (t, pct) => (pct >= HOT_PCT ? t.blocked : pct >= WARM_PCT ? t.ansi3 : t.accent);

const dot = (color, size = 6) => div().size(size).flex_none().rounded(size / 2).bg(color);

// Label, a bar that takes the row's spare width, and the figure right-aligned at the inset line.
function meterRow(t, id, label, pct, figure, tooltip) {
  const color = heatColor(t, pct);
  return h_flex().id(id).flex_none().h(ROW_HEIGHT).gap(ROW_GAP).items_center().tooltip(tooltip)
    .child(div().w(LABEL_WIDTH).flex_none().truncate().text_size(12.5).text_color(t.muted).child(label))
    .child(div().flex_1().min_w(0).h(BAR_HEIGHT).rounded(1).bg(t.border)
      .child(div().h(BAR_HEIGHT).rounded(1).bg(color).w(`${Math.min(100, Math.max(pct > 0 ? 2 : 0, pct))}%`)))
    .child(div().w(FIGURE_WIDTH).flex_none().flex().justify_end().font_family(NUMBER_FONT).text_size(11.5).text_color(pct >= WARM_PCT ? color : t.foreground).child(figure));
}

function machineMeters(t, a, sample) {
  const usedGb = a.ram.totalGb - a.ram.freeGb;
  const ramPct = (100 * usedGb) / a.ram.totalGb;
  const rows = [
    meterRow(t, "meter-cpu", "CPU", a.cpu.now, `${Math.round(a.cpu.now)}%`, `CPU ${Math.round(a.cpu.now)}% · ${Math.round(a.cpu.average)}% over 2m`),
    meterRow(t, "meter-ram", "Memory", ramPct, `${usedGb.toFixed(1)} / ${a.ram.totalGb.toFixed(1)} GB`, `Memory ${Math.round(ramPct)}% in use`),
  ];
  if (sample?.diskSize) {
    const diskPct = (100 * (sample.diskSize - sample.diskFree)) / sample.diskSize;
    rows.push(meterRow(t, "meter-disk", "Disk", diskPct, `${Math.round(sample.diskFree / GIB)} GB free`, `Disk C: ${Math.round(diskPct)}% used`));
  }
  return v_flex().flex_none().children(rows);
}

function alertBanner(t, id, tooltip, text) {
  return h_flex().id(id).flex_none().h(30).px(12).gap(8).items_center().rounded(CARD_RADIUS).border(1).border_color(t.blocked + TINT_BORDER_ALPHA).bg(t.blocked + TINT_ALPHA)
    .text_size(12).text_color(t.blocked).tooltip(tooltip)
    .child(dot(t.blocked))
    .child(div().flex_1().min_w(0).truncate().child(text));
}

function signalBanner(t, a) {
  const worst = a.signal.freeGb != null ? `, ${a.signal.freeGb.toFixed(1)} GB free then` : "";
  const today = a.signals.length > 1 ? ` · ${a.signals.length} in 24h` : "";
  const tooltip = "Windows signalled low memory. Claude Code stops background commands on this signal once a session has been idle 30m, even if RAM reads free a moment later.";
  return alertBanner(t, "low-memory-signal", tooltip, `Low memory signal ${clock(a.signal.at)}${worst}${today}`);
}

function stuckBanner(t, p) {
  const since = p.started ? ` since ${clock(p.started)}` : "";
  const tooltip = `Process ${p.id}${p.session ? ` in ${p.session}` : ", no session"}. Holding a core for minutes usually means a loop nobody is watching.`;
  return alertBanner(t, `stuck-${p.id}`, tooltip, `Stuck? ${p.name} ${p.id}: ${p.cores.toFixed(1)} cores${since}`);
}

// sample: the footer's reading, for the disk.
export function hardwareMonitor(t, analysis, sample, leading) {
  const panel = v_flex().flex_1().min_w(0).px(12).pb(12).gap(SECTION_GAP).rounded(8).border(1).border_color(t.border).bg(t.surface).overflow_hidden();
  // As tall as the summary strip and the Notes header, so the first rows share a line.
  const title = (status) => h_flex().h(30).flex_none().gap(10).items_center()
    .child(leading).child(div().flex_none().text_size(12).font_medium().text_color(t.foreground).child("Hardware Monitor"))
    .child(h_flex().flex_1().min_w(0).gap(6).items_center().justify_end().text_size(12).children(status));
  if (!analysis) return panel.child(title([div().text_color(t.dim).child("Measuring the machine…")]));
  const { isBad, text } = analysis.headline;
  const hasAlerts = Boolean(analysis.signal) || analysis.stuck.length > 0;
  const statusColor = isBad ? t.blocked : t.ansi2;
  return panel
    .child(title([dot(statusColor), div().min_w(0).truncate().text_color(isBad ? t.blocked : t.muted).child(analysis.signal ? "Low memory" : text)]))
    .when(hasAlerts, (el) => el.child(v_flex().flex_none().gap(6)
      .when(Boolean(analysis.signal), (box) => box.child(signalBanner(t, analysis)))
      .children(analysis.stuck.map((p) => stuckBanner(t, p)))))
    .child(machineMeters(t, analysis, sample));
}
