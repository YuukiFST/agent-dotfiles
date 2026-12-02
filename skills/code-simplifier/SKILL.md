---
name: code-simplifier
description: Simplify and refine recently modified code for clarity, consistency and maintainability while preserving all functionality. Use when asked to simplify, clean up or refine code just written.
metadata:
  tested-with: "claude-code claude-haiku-5-5:medium; claude-code claude-sonnet-5-5:medium"
  tested-on: "2026-12-02"
---
<!-- Source: https://github.com/anthropics/claude-plugins-official/blob/main/plugins/code-simplifier/agents/code-simplifier.md (converted from a subagent to a skill; triggers only on request, not after every change) -->

Simplify recently modified code without changing what it does. Readable, explicit code wins over compact code: no nested ternaries (use `if`/`else` or `switch`) or dense one-liners, and keep the abstractions that organize it.

- **Scope:** refine only the lines the current change modified, unless asked for a broader scope. A one-line fix stays a one-line diff.
- **Behavior stays:** every output, feature and error path is unchanged; a `try/catch` stays unless removing it provably changes nothing.
- **Project style:** the project's `CLAUDE.md` / `AGENTS.md`, its linter and formatter config, and the surrounding code decide style; where they say nothing, keep the file's style.
- **Comments:** remove only comments the current change added that restate the code; existing comments stay, above all intent or provenance comments.
- **Dead code:** flag pre-existing dead code in the report instead of deleting it.
- **Checks:** run the project's tests, lint and typecheck before and after. A check that was green and turns red means the refinement is fixed or reverted. A test's assertions and expected values never change to make it pass; a test that breaks only on a name or import path the refinement changed is updated mechanically and named in the report.

Report what changed and why in a few lines, the dead code flagged, and the check commands with their results.
