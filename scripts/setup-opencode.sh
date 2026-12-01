#!/usr/bin/env bash
# OpenCode harness setup (Linux/macOS). Run from a clone of this repo.
# Idempotent, and doubles as the updater.
# Windows equivalent: scripts/setup-opencode.ps1
set -euo pipefail

echo "[1/7] opencode (npm, latest)"
# Unconditional: `npm install -g @latest` is both the install and the upgrade path, and this
# script is documented as the updater. Skipping it when opencode is on PATH would never update.
npm install -g --allow-scripts=@opencode/cli @opencode/cli@latest
opencode --version

echo "[2/7] Config (AGENTS.md + skills + rules)"
bash "$(dirname "$0")/sync-config.sh" opencode

echo "[3/7] rtk (+ OpenCode plugin)"
bash "$(dirname "$0")/install-rtk.sh"
# --hook-only: plain `rtk init -g` appends @RTK.md to ~/.claude/CLAUDE.md, a copy of GLOBAL.md the sync owns.
rtk init -g --opencode --hook-only
# Again, now that rtk is on PATH: the sync writes rtk/config.toml where `rtk config` points.
bash "$(dirname "$0")/sync-config.sh" opencode >/dev/null

echo "[4/7] OpenCode plugins (ponytail-subagent, goal mode)"
node "$(dirname "$0")/opencode-plugins.mjs" install
# OpenCode 2 loads a plugin's TUI half (sidebar, palette) only from cli.json, which `plugin add`
# never writes. Same run, idempotent, and it keeps the machine's theme/keybinds.
node "$(dirname "$0")/add-opencode-tui-plugin.mjs" "@prevalentware/opencode-goal-plugin"

echo "[5/7] gh-axi + chrome-devtools-axi + agent-browser"
npm install -g gh-axi chrome-devtools-axi agent-browser

echo "[6/7] browser-use"
bash "$(dirname "$0")/install-browser-use.sh" ||
  echo "Note: browser-use install failed (uv-managed Python needs nix-ld on NixOS); see https://github.com/browser-use/browser-harness/blob/main/install.md"

echo "[7/7] fff MCP and caveman (retired, remove)"
bash "$(dirname "$0")/remove-fff.sh"
bash "$(dirname "$0")/remove-caveman.sh"

cat <<'EOF'

Done. Restart OpenCode.

- Global instructions: ~/.config/opencode/AGENTS.md (copy of GLOBAL.md)
- Skills: ~/.agents/skills — OpenCode loads that dir natively, no second copy
- ~/.config/opencode/opencode.json(c) holds per-machine MCP/provider state: only the retired mcp.fff key is removed,
  and the first rewrite keeps the original as opencode.json(c).bak

NixOS: `npm install -g` needs a writable prefix (npm config set prefix ~/.npm-global,
with ~/.npm-global/bin on PATH), or install opencode from nixpkgs and run
`bash scripts/sync-config.sh opencode` alone.
EOF
