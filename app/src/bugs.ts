// Seeded faults: known defects switched on with BUGS=<id,id,...> or BUGS=all, so CI can prove the tests detect them.
// Every `bug('...')` call in the app marks one deliberate defect. With BUGS unset the app behaves correctly.
import catalog from './bugs.json'

export type BugId = keyof typeof catalog
export const BUG_IDS = Object.keys(catalog) as BugId[]

export function parseBugs(value: string | undefined): Set<BugId> {
  const text = (value ?? '').trim()
  if (!text) return new Set()
  if (text === 'all') return new Set(BUG_IDS)
  const ids = text.split(',').map((id) => id.trim()).filter(Boolean)
  const unknown = ids.filter((id) => !(id in catalog))
  if (unknown.length) throw new Error(`Unknown BUGS: ${unknown.join(', ')}. Known: ${BUG_IDS.join(', ')}`)
  return new Set(ids as BugId[])
}

const enabled = parseBugs(process.env.BUGS)

export const bug = (id: BugId) => enabled.has(id)
export const bugsEnabled = () => [...enabled]
