import type { Analysis } from './types'
import { kindName, speciesOf } from './species'

export interface Heard { sci: string; common: string; group: string; calls: number; first: number; last: number; best: number }
/** Everything the written report may use. Nothing outside this list reaches the language model. */
export function factsOf(a: Analysis) {
  const by = new Map<string, Heard>()
  for (const c of a.calls) {
    const s = speciesOf(c.sci), h = by.get(c.sci) ?? { sci: c.sci, common: s.common, group: kindName[s.kind], calls: 0, first: c.t0, last: c.t1, best: 0 }
    h.calls++; h.last = Math.max(h.last, c.t1); h.best = Math.max(h.best, c.p); by.set(c.sci, h)
  }
  const species = [...by.values()].sort((x, y) => y.calls - x.calls || y.best - x.best), n = a.calls.length
  const shannon = -species.reduce((s, h) => s + (h.calls / n) * Math.log(h.calls / n), 0)
  const step = Math.max(30, Math.ceil(a.duration / 6 / 10) * 10), stretches = []
  for (let t = 0; t < a.duration - 5; t += step) {
    const inside = a.calls.filter((c) => c.t0 >= t && c.t0 < t + step)
    stretches.push({ from: t, to: Math.min(a.duration, t + step), calls: inside.length, species: new Set(inside.map((c) => c.sci)).size })
  }
  return { title: a.title, note: a.note ?? '', seconds: Math.round(a.duration), species, calls: n, shannon: n ? +shannon.toFixed(2) : 0, stretches, chainsaw: a.saws.map(([x, y]) => [Math.round(x), Math.round(Math.min(y, a.duration))]) }
}
export type Facts = ReturnType<typeof factsOf>
export const clockText = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
