// The sidebar as a thread list: the orchestrator and each crewmate as one card, in the groups
// and with the status labels of T3 Code's sidebar (apps/web/src/components/sidebar in
// github.com/pingdotgg/t3code, MIT): the sizes and colors are that source's dark theme.

import { div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { age, attentionOf, folderName } from "./roster.js";

// The T3 Code dark palette's sidebar and status colors.
const C = {
  rowHover: "#131313",
  rowActive: "#1a1b1b",
  sidebarText: "#f1f3f7",
  sidebarMuted: "#a3a3a3",
  icon: "#8b8b8b",
  text: "#f5f5f5",
  muted: "#818181",
  info: "#51a2ff",
  success: "#00d492",
  warning: "#ffb900",
  error: "#ff6467",
};
// Tailwind's 400 shades, in the order T3 Code hashes project names over.
const PROJECT_COLORS = ["#99a1af", "#ff6467", "#ff8904", "#ffb900", "#fdc700", "#9ae600", "#05df72", "#00d492", "#00d5be",
  "#00d3f2", "#00bcff", "#51a2ff", "#7c86ff", "#a684ff", "#c27aff", "#ed6aff", "#fb64b6", "#ff637e"];
const MONOGRAM_TINT = "24";
const ICON = (name) => `mods/crew/icons/${name}.svg`;
// Crewmates are Claude Code sessions (bin/crew starts `claude`); the orchestrator shows the icon
// of whatever it runs.
const CREWMATE_PROGRAM = { icon: "icons/claude.svg", tint: false };
const OPEN_SHELVES_KEY = "crew.openShelves";

export function projectColor(name) {
  const seed = name.normalize("NFKC").trim().toLowerCase() || "project";
  let index = 0;
  for (const glyph of seed) index = (index * 31 + glyph.codePointAt(0)) % PROJECT_COLORS.length;
  return PROJECT_COLORS[index];
}

// "agent-dotfiles" is AD, "sb360-kit-v2" is S3: a digit in the first word wins over the last word.
export function monogram(name) {
  const words = name.normalize("NFKC").trim().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) ?? [];
  if (!words.length) return "PR";
  const glyphs = [...words[0]];
  const second = glyphs.slice(1).find((g) => /\p{N}/u.test(g)) ?? (words.length > 1 ? [...words.at(-1)][0] : glyphs.at(-1));
  return `${glyphs[0]}${second}`.toUpperCase();
}

export function monogramTile(name, size) {
  const color = projectColor(name);
  return div().size(size).flex_none().rounded(size / 4).bg(color + MONOGRAM_TINT).flex().items_center().justify_center()
    .font_family("Consolas").text_size(size * 0.515).font_weight(700).text_color(color).child(monogram(name));
}

// T3 Code's running time: "42s", "26m", "1h 05m".
function duration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

const LABELS = {
  working: { text: "Working", icon: "circle-dashed", color: C.info, timed: true },
  waiting: { text: "Waiting", icon: "circle-dot-dashed", color: C.muted, timed: true },
  approval: { text: "Approval", icon: "shield-question", color: C.warning },
  failed: { text: "Failed", icon: "circle-alert", color: C.error },
  done: { text: "Done", icon: "circle-check", color: C.success },
};

// A crewmate's crew.json status as a T3 Code thread state. Running works; idle is a live session
// with no turn running, which T3 Code calls waiting; stopped and exited are settled.
function crewState(c, now) {
  if (c.status === "running") return "working";
  if (c.status === "idle") return "waiting";
  if (c.status === "blocked") return "approval";
  if (c.status === "error") return "failed";
  return attentionOf(c, now) === "done" ? "done" : "settled";
}

// The orchestrator's herdr agent status the same way: done is a finished turn nobody looked at.
const ORCHESTRATOR_STATE = { working: "working", idle: "waiting", blocked: "approval", done: "done" };

// Working and waiting threads sit on the Working shelf; settled ones on Settled; the rest above.
const shelfOf = (state) => (state === "working" || state === "waiting" ? "working" : state === "settled" ? "settled" : "active");

// orchestrator: { status, since, project, isShown } or null. Returns cards newest first per shelf.
export function threadsOf(roster, orchestrator, machine, now) {
  const crew = roster.crew.map((c) => {
    const state = crewState(c, now);
    return {
      id: c.name,
      crewmate: c,
      project: c.repo ? folderName(c.repo) : "crew",
      title: c.name,
      machine,
      state,
      since: c.atMs ?? c.spawnedMs,
      changedAt: c.atMs ?? c.spawnedMs ?? 0,
      isShown: false,
      program: CREWMATE_PROGRAM,
      tooltip: [c.name, c.progress, [c.model, c.effort].filter(Boolean).join(" · ")].filter(Boolean).join("\n"),
    };
  });
  const lead = orchestrator && {
    id: "orchestrator",
    crewmate: null,
    project: orchestrator.project,
    title: "Orchestrator",
    machine,
    state: ORCHESTRATOR_STATE[orchestrator.status] ?? "ready",
    since: orchestrator.since,
    changedAt: orchestrator.since ?? now,
    isShown: orchestrator.isShown,
    program: orchestrator.program,
    tooltip: orchestrator.program?.name ? `Orchestrator · ${orchestrator.program.name}` : "Orchestrator",
  };
  const all = [...(lead ? [lead] : []), ...crew].map((th) => ({ ...th, shelf: shelfOf(th.state) }));
  const shelf = (id) => all.filter((th) => th.shelf === id).sort((a, b) => b.changedAt - a.changedAt);
  return { active: shelf("active"), working: shelf("working"), settled: shelf("settled") };
}

export function storedOpenShelves() {
  try {
    const ids = JSON.parse(localStorage.getItem(OPEN_SHELVES_KEY) ?? "null");
    if (Array.isArray(ids)) return new Set(ids);
  } catch {}
  return new Set(["working"]);
}

export const saveOpenShelves = (open) => localStorage.setItem(OPEN_SHELVES_KEY, JSON.stringify([...open]));

// The right of a card's first line: a state with its icon (and time while it runs), else the age.
function timeSlot(th, now) {
  const label = LABELS[th.state];
  const slot = h_flex().h(20).min_w(32).flex_none().justify_end().items_center().text_size(12);
  if (!label) return slot.text_color(C.muted).child(th.since ? age(now - th.since) : "");
  return slot.gap(4).font_weight(500).text_color(label.color)
    .child(svg(ICON(label.icon)).size(16).flex_none())
    .child(label.timed && th.since ? `${label.text} ${duration(now - th.since)}` : label.text);
}

function card(th, now, open) {
  const isReceded = !th.isShown && (th.state === "working" || th.state === "waiting");
  const titleColor = isReceded ? C.text + "bf" : C.text;
  return div().id(`thread-${th.id}`).flex_none().py(2)
    .child(v_flex().px(10).py(8).rounded(6).cursor_pointer().tooltip(th.tooltip)
      .bg(th.isShown ? C.rowActive : "#00000000")
      .when(!th.isShown, (el) => el.hover((s) => s.bg(C.rowHover)))
      .when(isReceded && th.state === "working", (el) => el.opacity(0.7))
      .on_click(() => open(th))
      .child(h_flex().h(20).gap(6).items_center()
        .child(monogramTile(th.project, 16))
        .child(div().min_w(0).truncate().text_size(12).text_color(C.muted).child(th.project))
        .child(div().flex_1())
        .child(timeSlot(th, now)))
      .child(div().mt(4).h(20).flex().items_center().min_w(0)
        .child(div().min_w(0).truncate().text_size(14).font_weight(isReceded ? 400 : 500).text_color(titleColor).child(th.title)))
      .child(h_flex().mt(2).min_h(16).gap(6).items_center().text_size(12).text_color(C.muted)
        .child(svg(ICON("server")).size(14).flex_none().text_color(C.muted))
        .child(div().min_w(0).truncate().child(th.machine))
        .child(div().flex_1())
        .when(Boolean(th.program?.icon), (el) => el.child((th.program.tint ? svg(th.program.icon).text_color(C.muted) : image(th.program.icon)).size(14).flex_none().opacity(0.6)))));
}

function shelfHeader(id, label, count, isOpen, toggle) {
  return h_flex().id(`shelf-${id}`).flex_none().h(32).mx(2).px(8).gap(8).items_center().rounded(6).cursor_pointer()
    .text_size(12).text_color(C.sidebarMuted).hover((s) => s.bg(C.rowHover))
    .on_click((_e, cx) => toggle(id, cx))
    .child(div().font_weight(500).child(label))
    .child(div().flex_1())
    .child(div().child(String(count)))
    .child(svg(ICON(isOpen ? "chevron-down" : "chevron-right")).size(12).flex_none());
}

const iconButton = (id, icon, tooltip, action, round = false) => div().id(id).size(32).flex_none().flex().items_center().justify_center()
  .rounded(round ? 16 : 8).text_color(C.icon).cursor_pointer().tooltip(tooltip)
  .hover((s) => s.bg(C.rowHover).text_color(C.sidebarText))
  .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
  .on_click(action).child(svg(ICON(icon)).size(16));

// actions: { open(thread), toggleShelf(id, cx), toggleSidebar(), search(), openFolder(), newThread(),
// settings(), usage(), checkUpdates() }; threads: threadsOf(); openShelves: Set of shelf ids.
export function threadSidebar(t, { threads, openShelves, now, actions }) {
  const shelf = (id, label) => {
    const list = threads[id];
    const isOpen = openShelves.has(id);
    return [shelfHeader(id, label, list.length, isOpen, actions.toggleShelf), ...(isOpen ? list.map((th) => card(th, now, actions.open)) : [])];
  };
  const smallButton = (id, icon, tooltip, action) => iconButton(id, icon, tooltip, action).size(28);
  return v_flex().id("threads").size_full().min_h(0).bg(t.chrome).font_family("Segoe UI")
    .child(h_flex().h(52).flex_none().pl(12).pr(12).gap(8).items_center()
      .child(smallButton("sidebar-toggle", "panel-left", "Hide sidebar", actions.toggleSidebar))
      .child(div().text_size(14).font_weight(600).text_color(C.text).child("Herdr")))
    .child(h_flex().flex_none().px(8).gap(4).items_center()
      .child(h_flex().id("thread-search").flex_1().min_w(0).h(32).px(8).py(6).gap(8).items_center().rounded(6).cursor_pointer()
        .text_size(14).font_weight(500).text_color(C.sidebarMuted).hover((s) => s.bg(C.rowHover).text_color(C.sidebarText))
        .on_click(actions.search)
        .child(svg(ICON("search")).size(16).flex_none().text_color(C.icon))
        .child("Search"))
      .child(smallButton("thread-folder", "folder", "Open the orchestrator folder", actions.openFolder))
      .child(smallButton("thread-new", "square-pen", "New thread", actions.newThread)))
    .child(v_flex().id("thread-list").flex_1().min_h(0).px(8).pt(8).overflow_y_scrollbar()
      .children(threads.active.map((th) => card(th, now, actions.open)))
      .child(div().flex_1().min_h(8))
      .children(shelf("working", "Working"))
      .children(shelf("settled", "Settled")))
    .child(h_flex().flex_none().pl(8).pr(8).pt(4).pb(8).gap(4).items_center()
      .child(iconButton("thread-settings", "settings", "Settings", actions.settings))
      .child(iconButton("thread-usage", "chart-no-axes-column", "Usage", actions.usage))
      .child(div().flex_1())
      .child(iconButton("thread-updates", "refresh-cw", "Check for updates", actions.checkUpdates, true)));
}
