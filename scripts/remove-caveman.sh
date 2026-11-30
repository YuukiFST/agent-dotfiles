#!/usr/bin/env bash
# Remove the retired caveman-lean terse mode from each harness on PATH: the Claude Code plugin and
# its marketplace, the OpenCode plugin, the pi extension and the statusline hooks that read its mode.
# GLOBAL.md's concision rule replaces it: it measured the same output length without the plugin's
# per-call input cost.
# Shared by setup-claude.sh, update-claude.sh, setup-opencode.sh and setup-pi.sh, so a machine set
# up while caveman was installed converges on its next setup run. Idempotent.
# Windows equivalent: scripts/remove-caveman.ps1
set -euo pipefail

if command -v claude >/dev/null; then
  if claude plugin list 2>/dev/null | grep -q 'caveman-lean@caveman-lean'; then
    claude plugin uninstall caveman-lean@caveman-lean
  fi
  if claude plugin marketplace list 2>/dev/null | grep -qw 'caveman-lean'; then
    claude plugin marketplace remove caveman-lean
  fi
fi
# Exits 0 and says "is not configured" when the plugin is already gone.
if command -v opencode >/dev/null; then
  opencode plugin remove github:YuukiFST/caveman-lean >/dev/null
fi
rm -rf "$HOME/.pi/agent/extensions/caveman"
rm -f "$HOME/.claude/hooks/caveman-statusline.sh" "$HOME/.claude/hooks/caveman-statusline.ps1"
