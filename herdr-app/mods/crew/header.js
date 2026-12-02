// The work area's top bar, as T3 Code's chat header: "project / thread" for the shown tab, the
// space's other tabs after it, and on the right the details toggle and the window buttons.

import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { monogramTile } from "./threads.js";
import { folderName } from "./roster.js";

const TOOLBAR = "#0a0a0a";
const TEXT = "#f5f5f5";
const MUTED = "#818181";
const PRESSED = "#141414";
const ICON = (name) => `mods/crew/icons/${name}.svg`;

const stop = (_e, cx) => cx.stop_propagation();

function toggle(id, icon, tooltip, isPressed, action) {
  return div().id(id).size(28).flex_none().flex().items_center().justify_center().rounded(8).cursor_pointer().tooltip(tooltip)
    .bg(isPressed ? PRESSED : TOOLBAR).text_color(TEXT).hover((s) => s.bg(PRESSED))
    .on_mouse_down("left", stop).on_click(action)
    .child(svg(icon).size(16).opacity(0.8));
}

// A tab nobody named is called by its program, as the tab bar names it.
const tabName = (tab, program) => (/^(tb)?\d+$/.test(tab.name) ? program?.name ?? "Terminal" : tab.name);

// space: the shown space; programOf(tabId): its agent's program; w: window();
// isSidebarHidden, isDetailsShown; actions: { selectTab(id), toggleSidebar(), toggleDetails(), run(command) }.
export function threadHeader({ space, programOf, w, isSidebarHidden, isDetailsShown, actions }) {
  const tabs = (space?.tabs ?? []).filter((tab) => !tab.settled);
  const shown = tabs.find((tab) => tab.active) ?? tabs[0];
  const project = space ? folderName(space.folder ?? space.name ?? "") || space.name : "";
  const others = tabs.filter((tab) => tab !== shown);
  const windowButton = (id, icon, tooltip, command) => div().id(id).size(28).flex_none().flex().items_center().justify_center().rounded(8)
    .text_color(MUTED).hover((s) => s.bg(PRESSED).text_color(TEXT)).tooltip(tooltip)
    .on_mouse_down("left", stop).on_click(() => actions.run(command)).child(svg(icon).size(16));
  return h_flex().id("thread-header").size_full().min_w(0).pl(20).pr(12).gap(12).items_center().bg(TOOLBAR).font_family("Segoe UI")
    .text_size(14).font_weight(500)
    .when(isSidebarHidden, (el) => el.child(toggle("header-sidebar", ICON("panel-left"), "Show sidebar", false, actions.toggleSidebar)))
    .child(h_flex().flex_none().gap(6).items_center().text_color(MUTED).child(monogramTile(project, 14)).child(project))
    .child(div().flex_none().text_color(MUTED).child("/"))
    .when(Boolean(shown), (el) => el.child(div().min_w(0).truncate().text_color(TEXT).child(tabName(shown, programOf(shown.id)))))
    .children(others.map((tab) => div().id(`header-tab-${tab.id}`).flex_none().max_w(160).truncate().text_color(MUTED).cursor_pointer()
      .hover((s) => s.text_color(TEXT)).on_mouse_down("left", stop).on_click(() => actions.selectTab(tab.id))
      .child(tabName(tab, programOf(tab.id)))))
    .child(div().flex_1())
    .child(h_flex().flex_none().gap(4).items_center()
      .child(toggle("header-details", ICON("square-menu"), "Thread details", isDetailsShown, actions.toggleDetails))
      .when(Boolean(w?.buttons), (el) => el
        .child(windowButton("header-minimize", "mods/tabs/win-min.svg", "Minimize", "window.minimize"))
        .child(windowButton("header-maximize", `mods/tabs/${w.maximized ? "win-restore" : "win-max"}.svg`, w.maximized ? "Restore" : "Maximize", "window.maximize"))
        .child(windowButton("header-close", "mods/tabs/win-close.svg", "Close window", "window.close"))));
}
