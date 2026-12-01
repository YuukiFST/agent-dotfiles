#!/usr/bin/env pwsh
# OpenCode harness setup (Windows). Run from a clone of this repo.
# Idempotent, and doubles as the updater.
# Unix equivalent: scripts/setup-opencode.sh
$ErrorActionPreference = "Stop"
. "$PSScriptRoot\invoke-native.ps1"

Write-Host "[1/7] opencode (npm, latest)"
# Unconditional: `npm install -g @latest` is both the install and the upgrade path, and this
# script is documented as the updater. Skipping it when opencode is on PATH would never update.
Invoke-Native npm install -g --allow-scripts=@opencode/cli @opencode/cli@latest
Invoke-Native opencode --version

Write-Host "[2/7] Config (AGENTS.md + skills + rules)"
& "$PSScriptRoot\sync-config.ps1" opencode

Write-Host "[3/7] rtk (+ OpenCode plugin)"
& "$PSScriptRoot\install-rtk.ps1" -OpenCode
# Again, now that rtk is on PATH: the sync writes rtk/config.toml where `rtk config` points.
& "$PSScriptRoot\sync-config.ps1" opencode | Out-Null

Write-Host "[4/7] OpenCode plugins (ponytail-subagent, goal mode)"
node "$PSScriptRoot\opencode-plugins.mjs" install
if ($LASTEXITCODE -ne 0) { throw "OpenCode plugin step failed, see the error above" }
# OpenCode 2 loads a plugin's TUI half (sidebar, palette) only from cli.json, which `plugin add`
# never writes. Same run, idempotent, and it keeps the machine's theme/keybinds.
Invoke-Native node "$PSScriptRoot\add-opencode-tui-plugin.mjs" "@prevalentware/opencode-goal-plugin"

Write-Host "[5/7] gh-axi + chrome-devtools-axi + agent-browser"
Invoke-Native npm install -g gh-axi chrome-devtools-axi agent-browser

Write-Host "[6/7] browser-use"
& "$PSScriptRoot\install-browser-use.ps1"

Write-Host "[7/7] fff MCP and caveman (retired, remove)"
& "$PSScriptRoot\remove-fff.ps1"
& "$PSScriptRoot\remove-caveman.ps1"

Write-Host @"

Done. Restart OpenCode.

- Global instructions: ~/.config/opencode/AGENTS.md (copy of GLOBAL.md)
- Skills: ~/.agents/skills - OpenCode loads that dir natively, no second copy
- ~/.config/opencode/opencode.json(c) holds per-machine MCP/provider state: only the retired mcp.fff key is removed,
  and the first rewrite keeps the original as opencode.json(c).bak
"@
