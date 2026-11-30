#!/usr/bin/env pwsh
# Remove the retired caveman-lean terse mode from each harness on PATH: the Claude Code plugin and
# its marketplace, the OpenCode plugin, the pi extension and the statusline hooks that read its mode.
# GLOBAL.md's concision rule replaces it: it measured the same output length without the plugin's
# per-call input cost.
# Shared by setup-claude.ps1, update-claude.ps1, setup-opencode.ps1 and setup-pi.ps1, so a machine
# set up while caveman was installed converges on its next setup run. Idempotent.
# Unix equivalent: scripts/remove-caveman.sh
$ErrorActionPreference = "Stop"
. "$PSScriptRoot\invoke-native.ps1"

if (Get-Command claude -ErrorAction SilentlyContinue) {
  if ((claude plugin list 2>$null) -match 'caveman-lean@caveman-lean') {
    Invoke-Native claude plugin uninstall caveman-lean@caveman-lean
  }
  if ((claude plugin marketplace list 2>$null) -match '\bcaveman-lean\b') {
    Invoke-Native claude plugin marketplace remove caveman-lean
  }
}
# Exits 0 and says "is not configured" when the plugin is already gone.
if (Get-Command opencode -ErrorAction SilentlyContinue) {
  Invoke-Native opencode plugin remove github:YuukiFST/caveman-lean | Out-Null
}

$extension = Join-Path $env:USERPROFILE ".pi\agent\extensions\caveman"
if (Test-Path $extension) { Remove-Item $extension -Recurse -Force }
$hooks = Join-Path $env:USERPROFILE ".claude\hooks"
foreach ($file in "caveman-statusline.ps1", "caveman-statusline.sh") {
  $path = Join-Path $hooks $file
  if (Test-Path $path) { Remove-Item $path -Force }
}
