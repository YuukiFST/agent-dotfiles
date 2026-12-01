import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

const SESSION_LOG = 'skill-usage/session-1.jsonl'
const NOON_NOV_30 = Date.UTC(2026, 10, 30, 12)

const UI_POLISH_PROMPT = {
  skill: 'ui-polish',
  text: 'skill body',
  frontmatter: {},
  source: 'userSettings',
} as const

/** The engine hands a hook's path on absolute, in the host's spelling: the disk is keyed by what follows `.claude/`. */
function underConfigDir(path: string): string {
  return path.replaceAll('\\', '/').split('/.claude/')[1] ?? path
}

/**
 * The machine beneath the mod: a clock, a home directory, one session and a file system held in
 * memory, its files named relative to the home's `.claude`.
 */
function machine(on: On, files: Record<string, string> = {}) {
  const disk = new Map(Object.entries(files))
  let writeFailure: string | undefined

  mock.clock(on, { now: NOON_NOV_30 })
  mock.env(on, { HOME: '/home/dev' })
  on('session.id', () => ({ value: 'session-1' }))
  on('session.root', () => ({ value: '/work/shop-web' }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('skill.prompt', (_$, e) => ({ text: e.text }))
  on('fs.exists', (_$, e) => {
    const path = underConfigDir(e.path)

    return { value: disk.has(path) || [...disk.keys()].some(file => file.startsWith(`${path}/`)) }
  })
  on('fs.read', (_$, e) => ({ value: disk.get(underConfigDir(e.path)) ?? '' }))
  on('fs.write', (_$, e) => {
    if (writeFailure !== undefined) return { deny: writeFailure }
    disk.set(underConfigDir(e.path), e.text)

    return { value: undefined }
  })
  on('fs.list', (_$, e) => {
    const dir = underConfigDir(e.path)
    const children = new Map<string, 'file' | 'dir'>()
    for (const file of disk.keys()) {
      if (!file.startsWith(`${dir}/`)) continue
      const [name, ...deeper] = file.slice(dir.length + 1).split('/')
      if (name === undefined) continue
      children.set(name, deeper.length === 0 ? 'file' : 'dir')
    }

    return {
      value: [...children].map(([name, kind]) => ({ name, kind, size: 0, mtimeMs: 0, isLink: false })),
    }
  })

  return {
    disk,
    failWrites: (reason: string) => {
      writeFailure = reason
    },
  }
}

function logLine(fields: { ts: string; skill: string; via: 'tool' | 'direct' }): string {
  return `${JSON.stringify({ ...fields, source: 'userSettings', project: 'shop-web' })}\n`
}

function skillUsageCommand(args: string) {
  return {
    command: 'skill-usage',
    args,
    origin: { kind: 'composer' as const },
    presentation: { layout: 'main' as const, isFullscreen: false, columns: 80 },
  }
}

test('a skill loaded outside a Skill tool call is logged as a direct load', async ($, on) => {
  const { disk } = machine(on)

  const expanded = await $.skill.prompt(UI_POLISH_PROMPT)

  expect(expanded.text).toBe('skill body')
  expect(disk.get(SESSION_LOG)).toBe(
    '{"ts":"2026-11-30T12:00:00.000Z","skill":"ui-polish","via":"direct","source":"userSettings","project":"shop-web"}\n',
  )
})

test("a skill loaded while a Skill tool call runs is logged as the model's load", async ($, on) => {
  const { disk } = machine(on)
  let markSkillToolRunning = () => {}
  let endSkillTool = () => {}
  const skillToolRunning = new Promise<void>(resolve => {
    markSkillToolRunning = resolve
  })
  on('tool.call', () => {
    markSkillToolRunning()

    return new Promise<{ result: object }>(resolve => {
      endSkillTool = () => resolve({ result: {} })
    })
  })

  const skillToolCall = $.tool.call({ tool: 'Skill', skill: 'ui-polish' })
  await skillToolRunning
  await $.skill.prompt(UI_POLISH_PROMPT)
  endSkillTool()
  await skillToolCall
  await $.skill.prompt({ ...UI_POLISH_PROMPT, skill: 'interrogate' })

  expect(disk.get(SESSION_LOG)).toBe(
    logLine({ ts: '2026-11-30T12:00:00.000Z', skill: 'ui-polish', via: 'tool' }) +
      logLine({ ts: '2026-11-30T12:00:00.000Z', skill: 'interrogate', via: 'direct' }),
  )
})

test('loads the session logged before a reload stay in its file', async ($, on) => {
  const earlier = logLine({ ts: '2026-11-30T09:00:00.000Z', skill: 'interrogate', via: 'tool' })
  const { disk } = machine(on, { [SESSION_LOG]: earlier })

  await $.skill.prompt(UI_POLISH_PROMPT)

  expect(disk.get(SESSION_LOG)).toBe(
    earlier + logLine({ ts: '2026-11-30T12:00:00.000Z', skill: 'ui-polish', via: 'direct' }),
  )
})

test('a log that cannot be written still loads the skill', async ($, on) => {
  const { disk, failWrites } = machine(on)
  failWrites('disk full')

  const expanded = await $.skill.prompt(UI_POLISH_PROMPT)

  expect(expanded.text).toBe('skill body')
  expect(disk.has(SESSION_LOG)).toBe(false)
})

test('/skill-usage counts the loads of every session and names the installed skills never loaded', async ($, on) => {
  machine(on, {
    [SESSION_LOG]:
      logLine({ ts: '2026-11-28T10:00:00.000Z', skill: 'ui-polish', via: 'tool' }) +
      logLine({ ts: '2026-11-29T10:00:00.000Z', skill: 'ui-polish', via: 'direct' }),
    'skill-usage/session-0.jsonl':
      logLine({ ts: '2026-10-01T10:00:00.000Z', skill: 'interrogate', via: 'tool' }) +
      logLine({ ts: '2026-11-30T08:00:00.000Z', skill: 'ui-polish', via: 'tool' }) +
      '{"ts":"2026-11-30T08:00:01.0',
    'skills/ui-polish/SKILL.md': '---\nname: ui-polish\n---\nbody',
    'skills/interrogate/SKILL.md': '---\nname: interrogate\n---\nbody',
    'skills/web-perf/SKILL.md': '---\nname: web-perf\n---\nbody',
    'skills/git-workflow/SKILL.md': '---\nname: git-workflow\ndisable-model-invocation: true\n---\nbody',
    'skills/synced/index.json': '{}',
  })

  const everything = await $.command.run(skillUsageCommand(''))
  const lastWeek = await $.command.run(skillUsageCommand('7'))
  const badWindow = await $.command.run(skillUsageCommand('soon'))

  expect(everything.text).toBe(
    [
      'Skill loads since 2026-10-01: 4 across 2 skills.',
      'ui-polish  loads 3  tool 2  direct 1  last 2026-11-30',
      'interrogate  loads 1  tool 1  direct 0  last 2026-10-01',
      'Never loaded, model-invocable: web-perf',
      'Never loaded, user-only: git-workflow',
    ].join('\n'),
  )
  expect(lastWeek.text).toBe(
    [
      'Skill loads since 2026-11-28: 3 across 1 skills.',
      'ui-polish  loads 3  tool 2  direct 1  last 2026-11-30',
      'Never loaded, model-invocable: interrogate, web-perf',
      'Never loaded, user-only: git-workflow',
    ].join('\n'),
  )
  expect(badWindow.text).toBe('Usage: /skill-usage [days], a whole number above 0. Got "soon".')
})

test('/skill-usage says so when nothing was logged', async ($, on) => {
  machine(on)

  const report = await $.command.run(skillUsageCommand(''))

  expect(report.text).toBe('No skill load logged yet.')
})
