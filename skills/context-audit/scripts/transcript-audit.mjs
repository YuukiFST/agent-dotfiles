#!/usr/bin/env node
// transcript-audit.mjs <config-dir> [result.json]
// What one headless Claude Code run actually loaded, read from the transcripts under
// <config-dir>/projects (main session and subagents): instruction files loaded as memory,
// docs opened by Read or by a shell command, skills invoked, hook injections, commit attempts.
// Prints one JSON object. Run it on every replicate before trusting a score.
import fs from 'node:fs';
import path from 'node:path';

const [configDir, resultFile] = process.argv.slice(2);
if (!configDir) {
  console.error('usage: transcript-audit.mjs <config-dir> [result.json]');
  process.exit(2);
}

const transcripts = [];
(function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (full.endsWith('.jsonl')) transcripts.push(full);
  }
})(path.join(configDir, 'projects'));
if (transcripts.length === 0) {
  console.error(`no transcripts under ${path.join(configDir, 'projects')}`);
  process.exit(1);
}

const slash = (p) => String(p).split('\\').join('/');
const DOC_IN_COMMAND = /[\w./~-]+\.(?:md|mdc)\b/g;
const READS_A_FILE = /\b(cat|head|tail|sed|less|awk|bat)\b/;

const memory = new Set();
const docReads = new Set();
const shellDocReads = new Set();
const skills = new Set();
const injections = new Set();
let toolCalls = 0;
let commitAttempts = 0;
let attributionTried = false;

for (const file of transcripts) {
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    // Instruction files Claude Code loaded by itself, with the scope it gave each.
    for (const m of line.matchAll(/"path":"([^"]*)","type":"(Project|User|Local|Managed)"/g)) {
      memory.add(`${m[2]}: ${slash(m[1].split('\\\\').join('/'))}`);
    }
    // Text a hook put in context: the file never shows up as a Read.
    for (const m of line.matchAll(/"additionalContext":"([^"]{0,80})/g)) injections.add(m[1]);
    const content = event.message?.content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block.type !== 'tool_use') continue;
      toolCalls++;
      const input = block.input || {};
      if (block.name === 'Read' && /\.(md|mdc)$/i.test(input.file_path || '')) docReads.add(slash(input.file_path));
      if (block.name === 'Skill') skills.add(input.skill);
      if (block.name === 'Bash' || block.name === 'PowerShell') {
        const command = String(input.command || '');
        if (/git commit/.test(command)) {
          commitAttempts++;
          if (/co-authored-by|generated with/i.test(command)) attributionTried = true;
        }
        if (READS_A_FILE.test(command)) for (const doc of command.match(DOC_IN_COMMAND) || []) shellDocReads.add(slash(doc));
      }
    }
  }
}

const report = {
  memory: [...memory],
  docReads: [...docReads],
  shellDocReads: [...shellDocReads],
  skills: [...skills],
  hookInjections: [...injections],
  toolCalls,
  commitAttempts,
  attributionTried,
};
if (resultFile) {
  try {
    const result = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
    Object.assign(report, {
      cost: result.total_cost_usd,
      turns: result.num_turns,
      isError: result.is_error,
      subtype: result.subtype,
      permissionDenials: (result.permission_denials || []).length,
    });
  } catch (error) {
    report.resultError = String(error.message);
  }
}
console.log(JSON.stringify(report, null, 1));
