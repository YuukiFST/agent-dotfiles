#!/usr/bin/env node
// Remove one plugin from OpenCode's global config, leaving every other key alone.
// Shared by remove-caveman.ps1 and remove-caveman.sh.
//
// Usage: node scripts/remove-opencode-plugin.mjs <specifier>
//
// `opencode plugin remove` edits opencode.json only, while OpenCode also loads the plugins listed
// in opencode.jsonc, so a plugin there survives it. opencode.json(c) is machine-owned and
// JSON.stringify keeps no comments, so the first rewrite keeps the original as <file>.bak.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { stripJsonc } from "./jsonc.mjs";

const [specifier, ...extra] = process.argv.slice(2);
if (!specifier || extra.length > 0) {
  console.error("usage: remove-opencode-plugin.mjs <specifier>");
  process.exit(2);
}

// OpenCode reads both names from its global dir and merges them; edit each one that lists it.
// "plugins" is the current key, "plugin" the one older configs carry.
const dir = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "opencode");
for (const file of ["opencode.json", "opencode.jsonc"].map((f) => path.join(dir, f))) {
  if (!fs.existsSync(file)) continue;
  const text = fs.readFileSync(file, "utf8").replace(/^﻿/, "");
  if (!text.trim()) continue;
  const config = JSON.parse(stripJsonc(text));
  const keys = ["plugins", "plugin"].filter((key) => Array.isArray(config[key]) && config[key].includes(specifier));
  if (keys.length === 0) continue;
  for (const key of keys) config[key] = config[key].filter((entry) => entry !== specifier);
  if (!fs.existsSync(`${file}.bak`)) fs.copyFileSync(file, `${file}.bak`);
  fs.writeFileSync(file, JSON.stringify(config, null, 2) + "\n");
  console.log(`  OpenCode plugin ${specifier} removed from ${file}`);
}
