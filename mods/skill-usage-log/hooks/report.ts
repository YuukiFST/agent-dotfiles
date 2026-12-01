export type SkillLoad = {
  /** ISO 8601, UTC. */
  ts: string
  skill: string
  /** `tool`: the model called the Skill tool. `direct`: a typed /name or a preload. */
  via: 'tool' | 'direct'
  source: string
  project: string
}

type InstalledSkill = { name: string; isUserOnly: boolean }

const DAY_MS = 24 * 60 * 60 * 1000

function isSkillLoad(value: unknown): value is SkillLoad {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ts' in value &&
    typeof value.ts === 'string' &&
    'skill' in value &&
    typeof value.skill === 'string' &&
    'via' in value &&
    (value.via === 'tool' || value.via === 'direct') &&
    'source' in value &&
    typeof value.source === 'string' &&
    'project' in value &&
    typeof value.project === 'string'
  )
}

/** The loads one session log holds; a line cut off by a crash mid-write is skipped. */
export function parseSkillLoads(sessionLogText: string): SkillLoad[] {
  return sessionLogText.split('\n').flatMap(line => {
    if (line.trim() === '') return []
    try {
      const parsed: unknown = JSON.parse(line)

      return isSkillLoad(parsed) ? [parsed] : []
    } catch {
      return []
    }
  })
}

/**
 * The report `/skill-usage [days]` prints: loads per skill, most loaded first, then the
 * installed skills with no load in the window. A skill the model may load by itself and
 * never did is the one whose description costs context for nothing, so those are listed apart
 * from the user-only ones.
 */
export function formatSkillUsageReport(
  loads: readonly SkillLoad[],
  installed: readonly InstalledSkill[],
  daysArg: string,
  nowMs: number,
): string {
  const days = Number.parseInt(daysArg, 10)
  if (daysArg !== '' && !(days > 0)) return `Usage: /skill-usage [days], a whole number above 0. Got "${daysArg}".`

  const sinceMs = daysArg === '' ? 0 : nowMs - days * DAY_MS
  const inWindow = loads.filter(load => Date.parse(load.ts) >= sinceMs)
  if (inWindow.length === 0) {
    return daysArg === '' ? 'No skill load logged yet.' : `No skill load logged in the last ${days} days.`
  }

  const bySkill = new Map<string, { tool: number; direct: number; last: string }>()
  for (const load of inWindow) {
    const row = bySkill.get(load.skill) ?? { tool: 0, direct: 0, last: load.ts }
    row[load.via] += 1
    if (load.ts > row.last) row.last = load.ts
    bySkill.set(load.skill, row)
  }

  const oldest = inWindow.reduce((first, load) => (first === '' || load.ts < first ? load.ts : first), '')
  const rows = [...bySkill.entries()]
    .sort(([a, x], [b, y]) => y.tool + y.direct - (x.tool + x.direct) || a.localeCompare(b))
    .map(([skill, row]) => `${skill}  loads ${row.tool + row.direct}  tool ${row.tool}  direct ${row.direct}  last ${row.last.slice(0, 10)}`)

  // A plugin's skill is logged as plugin:name and has no folder under skills/, so only the
  // bare names are compared.
  const neverLoaded = installed.filter(skill => !bySkill.has(skill.name))
  const names = (skills: readonly InstalledSkill[]) => skills.map(skill => skill.name).sort().join(', ') || 'none'

  return [
    `Skill loads since ${oldest.slice(0, 10)}: ${inWindow.length} across ${bySkill.size} skills.`,
    ...rows,
    `Never loaded, model-invocable: ${names(neverLoaded.filter(skill => !skill.isUserOnly))}`,
    `Never loaded, user-only: ${names(neverLoaded.filter(skill => skill.isUserOnly))}`,
  ].join('\n')
}
