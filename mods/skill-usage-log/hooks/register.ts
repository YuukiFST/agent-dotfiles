import type { EngineInterface, Register } from 'claude-code'

import { formatSkillUsageReport, parseSkillLoads, type SkillLoad } from './report'

const REPORT_COMMAND = 'skill-usage'
const USER_ONLY_SKILL = /^disable-model-invocation:\s*true\s*$/m

// A prompt expanded while a Skill tool call runs is the model's load; any other is a typed
// /name or a preload.
let skillToolCallsInFlight = 0

// One file per session, so two sessions never rewrite the same file. `$.fs.write` replaces
// the whole file: the text written so far is kept here, and read back once after a reload.
let sessionLogText: string | undefined
let lastLogWrite: Promise<void> = Promise.resolve()

async function claudeConfigDir($: EngineInterface): Promise<string> {
  const configured = await $.env.get('CLAUDE_CONFIG_DIR')
  if (configured !== undefined && configured !== '') return configured

  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  if (home === undefined) throw new Error('skill-usage-log: no home directory in the environment')

  return `${home}/.claude`
}

async function appendSkillLoad($: EngineInterface, load: SkillLoad): Promise<void> {
  const file = `${await claudeConfigDir($)}/skill-usage/${await $.session.id()}.jsonl`

  if (sessionLogText === undefined) {
    sessionLogText = (await $.fs.exists(file)) ? await $.fs.read(file) : ''
  }
  sessionLogText += `${JSON.stringify(load)}\n`
  await $.fs.write(file, sessionLogText)
}

async function readLoggedSkillLoads($: EngineInterface, usageDir: string): Promise<SkillLoad[]> {
  if (!(await $.fs.exists(usageDir))) return []

  const sessionLogs = (await $.fs.list(usageDir)).filter(
    entry => entry.kind === 'file' && entry.name.endsWith('.jsonl'),
  )
  const texts = await Promise.all(sessionLogs.map(entry => $.fs.read(`${usageDir}/${entry.name}`)))

  return texts.flatMap(parseSkillLoads)
}

async function readInstalledSkills(
  $: EngineInterface,
  skillsDir: string,
): Promise<{ name: string; isUserOnly: boolean }[]> {
  if (!(await $.fs.exists(skillsDir))) return []

  const skillDirs = (await $.fs.list(skillsDir)).filter(entry => entry.kind === 'dir')
  const skills = await Promise.all(
    skillDirs.map(async entry => {
      const skillFile = `${skillsDir}/${entry.name}/SKILL.md`
      // A folder with no SKILL.md is not a skill: Claude Code keeps its own state beside them.
      if (!(await $.fs.exists(skillFile))) return []

      const frontmatter = (await $.fs.read(skillFile)).split(/^---\s*$/m)[1] ?? ''

      return [{ name: entry.name, isUserOnly: USER_ONLY_SKILL.test(frontmatter) }]
    }),
  )

  return skills.flat()
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: REPORT_COMMAND,
      description: 'Count skill loads from the usage log and list installed skills never loaded',
    })

    return next(e)
  })

  on('tool.call', { tool: 'Skill' }, async ($, e, next) => {
    skillToolCallsInFlight += 1
    try {
      return await next(e)
    } finally {
      skillToolCallsInFlight -= 1
    }
  }).catch(($, e, next) => next(e))

  on('skill.prompt', async ($, e, next) => {
    const via = skillToolCallsInFlight > 0 ? 'tool' : 'direct'
    const expanded = await next(e)
    const root = await $.session.root()
    const load: SkillLoad = {
      ts: new Date(await $.clock.now()).toISOString(),
      skill: e.skill,
      via,
      source: e.source,
      project: root.split(/[\\/]/).filter(Boolean).at(-1) ?? root,
    }

    lastLogWrite = lastLogWrite.then(() => appendSkillLoad($, load))
    await lastLogWrite

    return expanded
  }).catch(($, e, next) => {
    // A log that cannot be written never costs the skill its load.
    lastLogWrite = Promise.resolve()

    return next(e)
  })

  on('command.run', { command: REPORT_COMMAND }, async ($, e) => {
    const configDir = await claudeConfigDir($)
    const [loads, installed] = await Promise.all([
      readLoggedSkillLoads($, `${configDir}/skill-usage`),
      readInstalledSkills($, `${configDir}/skills`),
    ])

    return { text: formatSkillUsageReport(loads, installed, e.args.trim(), await $.clock.now()) }
  }).catch(($, e, next) => ({
    text: `skill-usage-log: the usage log could not be read (${next.error.message ?? next.error.kind}). Check that ~/.claude/skill-usage is readable, then run /${REPORT_COMMAND} again.`,
  }))
}
