---
name: ui-playbook
description: The user's own UI and UX rules, read from their ui-playbook repo. Use when building, improving, redesigning, animating or reviewing the interface of an app (screen, component, flow, form, chart, dashboard, email), building from Figma or an image, removing a generic AI look, comparing UI variants, picking a UI library, or recording a design rule or correction in the playbook. Page-load speed goes to perf-ratchet; a faux product shot or demo to stageshow.
---

# UI playbook

The rules live in the `YuukiFST/ui-playbook` repo; this skill only gets you a current copy.

1. Update the clone, or create it on first use:

   ```bash
   dir="$HOME/.claude/ui-playbook"
   if [ -d "$dir/.git" ]; then git -C "$dir" pull -q --ff-only; else gh repo clone YuukiFST/ui-playbook "$dir" -- -q --depth 1; fi
   git -C "$dir" log -1 --format='%h %cs'
   ```

   A failed pull: work from the copy on disk and give its date in the report.
   A failed first clone: show the error and stop, since the rules cannot be reconstructed from memory.
2. Read `~/.claude/ui-playbook/AGENTS.md` in full, then follow `~/.claude/ui-playbook/workflows/improve-app.md` from start to finish.
   A task limited to one screen, one component, a review, a ready-made flow or a UI step of another skill follows the `AGENTS.md` route for it instead.
   Links in both files resolve inside the clone, and the `better-*` and other skills it names are files there (`references/skills/INDEX.md` lists them), not installed skills.

The clone is reading material: the work happens in the user's app.
Use its "Record something new" section only when the user asks to record something.
