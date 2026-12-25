import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildWorld, GROW, PACE, stepBack, TRAIL } from '../src/scene/layout'
import { factsOf } from '../src/lib/facts'
import { speciesOf } from '../src/lib/species'
import type { Analysis } from '../src/lib/types'

const load = (id: string): Analysis => { const j = JSON.parse(readFileSync(`public/samples/${id}.json`, 'utf8')); return { ...j, relief: Uint8Array.from(Buffer.from(j.relief, 'base64')) } }

describe.each(['dawn', 'saw'])('sample %s', (id) => {
  const a = load(id), w = buildWorld(a)
  it('plants at least one tree for every call', () => expect(new Set(w.trees.map((t) => t.call)).size).toBe(a.calls.length))
  it('keeps the path clear', () => expect(Math.min(...w.trees.map((t) => Math.abs(t.z)))).toBeGreaterThan(6))
  it('gives every species one animal with a known name', () => {
    expect(w.birds).toHaveLength(new Set(a.calls.map((c) => c.sci)).size)
    for (const b of w.birds) expect(speciesOf(b.sci).common).not.toBe(b.sci)
  })
  it('has a fully grown tree under every animal before it lands', () => {
    for (const c of a.calls) {
      const first = w.trees.find((t) => t.call === c.id)!
      expect(c.t0 - first.born).toBeGreaterThan(GROW / 0.9) // the trunk stops swaying at this point
      expect(first.falls).toBeGreaterThan(c.t0)
    }
  })
  it('is the same forest every time', () => expect(buildWorld(a).trees).toEqual(w.trees))
  it('report counts add up', () => { const f = factsOf(a); expect(f.species.reduce((s, x) => s + x.calls, 0)).toBe(f.calls) })
})
it('hears the chainsaw only where there is one', () => {
  expect(load('dawn').saws).toEqual([])
  const [[from, to]] = load('saw').saws
  expect(from).toBeGreaterThan(86); expect(to).toBeLessThan(171)
  expect(buildWorld(load('saw')).trees.some((t) => Number.isFinite(t.falls))).toBe(true)
})
it('fells trees away from the path', () => {
  for (const t of buildWorld(load('saw')).trees.filter((t) => Number.isFinite(t.falls))) {
    const across = Math.cos(t.spin - t.lean) // the sideways part of the direction the trunk ends up pointing in
    expect(across * Math.sign(t.z)).toBeGreaterThan(0.3)
  }
})
it('fells most of the marked trees in front of the listener', () => {
  const w = buildWorld(load('saw')), felled = w.trees.filter((t) => Number.isFinite(t.falls))
  const seen = felled.filter((t) => {
    const at = t.falls + 1.5, ahead = t.x - (at * PACE - TRAIL - stepBack(at, w.firstSaw))
    return ahead > 6 && Math.abs(t.z) / ahead < 0.85
  })
  expect(seen.length).toBeGreaterThanOrEqual(12)
  console.log('felled', felled.length, 'seen', seen.length)
})
