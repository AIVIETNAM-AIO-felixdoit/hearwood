import { describe, expect, it } from 'vitest'
import { probability, settleRivals, supportFor, toCalls, toRelief, toSaws } from '../src/lib/calls'
import { SPEC_BANDS, type WindowResult } from '../src/lib/types'

const cal = { score: 1, support: 0.5, bias: -8, threshold: 0.5, sawThreshold: 0.5 }
const labels = ['Ara macao', 'Rain', 'Trogon melanurus']
const spec = () => new Float32Array(40 * SPEC_BANDS)
const win = (t: number, top: [number, number][], saw = 0): WindowResult => ({ t, top, saw, spec: spec() })
const animal = (l: string) => l.includes(' ')
const run = (w: WindowResult[], seconds: number) => toCalls(w, labels, animal, cal, new Uint8Array(seconds * 8 * SPEC_BANDS), seconds * 8)

describe('calls', () => {
  it('joins neighbouring windows into one call', () => {
    const calls = run([win(0, [[0, 12]]), win(2.5, [[0, 12]])], 20)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ sci: 'Ara macao', t1: 7.5 })
  })
  it('keeps separate calls apart', () => expect(run([win(0, [[0, 12]]), win(15, [[0, 12]])], 30)).toHaveLength(2))
  it('ignores sounds that are not animals, and weak scores', () => expect(run([win(0, [[1, 20], [2, 3]])], 10)).toHaveLength(0))
  it('numbers calls in time order', () => {
    const calls = run([win(0, [[0, 12]]), win(10, [[2, 12]]), win(20, [[0, 12]])], 30)
    expect(calls.map((c) => c.id)).toEqual([0, 1, 2])
    expect(calls.every((c, i) => !i || c.t0 >= calls[i - 1].t0)).toBe(true)
  })
})

describe('support', () => {
  it('needs two other windows that do not overlap this one', () => {
    const near = [win(0, [[0, 9]]), win(2.5, [[0, 9]]), win(5, [[0, 7]])]
    expect(supportFor(near, 0, 0)).toBe(0)
    expect(supportFor([...near, win(7.5, []), win(10, [[0, 6]])], 0, 0)).toBe(6)
  })
  it('raises the odds of a species that keeps calling', () => expect(probability(7, 6, cal)).toBeGreaterThan(probability(7, 0, cal)))
})

it('keeps only the surest of two close relatives heard together', () => {
  const f = (at: number, index: number, genus: string, p: number) => ({ at, index, genus, p })
  const kept = settleRivals([f(0, 1, 'Trogon', 0.9), f(1, 2, 'Trogon', 0.5), f(0, 3, 'Ara', 0.4), f(60, 2, 'Trogon', 0.5)])
  expect(kept.map((k) => [k.at, k.index])).toEqual([[0, 1], [0, 3], [60, 2]])
})

describe('chainsaw', () => {
  it('does not trust one lone window', () => expect(toSaws([win(0, []), win(2.5, [], 0.9), win(5, [])], 0.5)).toEqual([]))
  it('joins windows across a short gap', () => expect(toSaws([win(0, [], 0.9), win(2.5, [], 0.1), win(5, [], 0.9), win(20, [], 0)], 0.5)).toEqual([[0, 10]]))
})

it('relief removes a steady hum and keeps a new sound', () => {
  const w = win(0, [])
  for (let x = 0; x < 40; x++) w.spec[20 * 40 + x] = 5
  for (let x = 10; x < 14; x++) w.spec[40 * 40 + x] = 5
  const r = toRelief([w], 40)
  expect(r[20 * 40 + 5]).toBe(0)
  expect(r[40 * 40 + 11]).toBeGreaterThan(200)
})
