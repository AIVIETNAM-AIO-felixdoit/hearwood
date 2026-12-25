import type { Analysis, Call } from '../lib/types'
import { BAND_HIGH, BAND_LOW, SPEC_COLS_PER_SECOND } from '../lib/types'
import { giveInks, hash, speciesOf } from '../lib/species'

/** World units travelled per second of sound. */
export const PACE = 2.2
/** How far the camera trails the moment being heard. */
export const TRAIL = 36
/** Pitch runs across the valley, low on the left bank and high on the right. */
export const HALF = 34
export const RELIEF = 3.4
/** Seconds a tree needs to reach full height. */
export const GROW = 2.6
/** How long before its call a tree sprouts, so that the branch is there and still when the animal lands. */
export const LEAD = 3.2

/** When a saw starts, the listener steps back to see the whole stand that it fells, then walks on. */
export const STEP_BACK = 28
export const stepBack = (t: number, saw: number) => {
  const ease = (from: number, to: number) => { const k = Math.min(1, Math.max(0, (t - from) / (to - from))); return k * k * (3 - 2 * k) }
  return Number.isFinite(saw) ? STEP_BACK * ease(saw - 3, saw + 3) * (1 - ease(saw + 16, saw + 30)) : 0
}

export interface Tree { call: number; form: number; x: number; z: number; y: number; size: number; spin: number; born: number; falls: number; lean: number; hue: number }
export interface Perch { t: number; end: number; pos: [number, number, number]; call: Call }
export interface Bird { sci: string; perches: Perch[]; flees: number }
export interface World { trees: Tree[]; birds: Bird[]; length: number; analysis: Analysis; firstSaw: number }

export const FORMS = 5
export const formHeight = [15, 11, 9, 12, 6]
/** Every form has one bare branch to sit on: how far out, and how high. */
export const formPerch: [number, number][] = [[5, 10.6], [3.7, 5.6], [2.3, 5.2], [3.8, 5.4], [1.9, 3.1]]

/** Banks rise away from the path that the camera follows. */
export const bank = (z: number) => { const d = Math.max(0, Math.abs(z) - 5) / HALF; return d * d * 9 }

export function ground(a: Analysis, x: number, z: number) {
  const col = (x / PACE) * SPEC_COLS_PER_SECOND, row = BAND_LOW + ((z + HALF) / (2 * HALF)) * (BAND_HIGH - BAND_LOW)
  const c0 = Math.min(a.cols - 1, Math.max(0, Math.floor(col))), r0 = Math.min(BAND_HIGH, Math.max(BAND_LOW, Math.floor(row)))
  const c1 = Math.min(a.cols - 1, c0 + 1), r1 = Math.min(BAND_HIGH, r0 + 1)
  const fc = Math.min(1, Math.max(0, col - c0)), fr = Math.min(1, Math.max(0, row - r0))
  const at = (r: number, c: number) => a.relief[r * a.cols + c]
  const v = (at(r0, c0) * (1 - fc) + at(r0, c1) * fc) * (1 - fr) + (at(r1, c0) * (1 - fc) + at(r1, c1) * fc) * fr
  return bank(z) + (v / 255) * RELIEF * Math.min(1, Math.max(0.12, (Math.abs(z) - 3) / 5))
}

/** Trees fall forwards and away from the path, so that the listener never walks through a crown. */
const fallAxis = (r: number, spin: number, z: number) => Math.sign(z) * (0.35 + r * 0.7) + spin - Math.PI / 2

export function buildWorld(a: Analysis): World {
  const trees: Tree[] = []
  const flocks = new Map<string, Bird>()
  giveInks(a.calls.map((c) => c.sci))
  const firstSaw = a.saws[0]?.[0] ?? Infinity
  const lastSaw = a.saws.at(-1)?.[1] ?? -Infinity
  for (const call of a.calls) {
    const s = speciesOf(call.sci), form = Math.floor(hash(call.sci, 3) * FORMS)
    const r = (k: number) => hash(call.sci + call.id, k)
    let z = (call.freq * 2 - 1) * (HALF - 5) + (r(1) - 0.5) * 9
    // Keep the path open, and leave room between crowns.
    if (Math.abs(z) < 6.5) z = (z < 0 || (z === 0 && r(9) < 0.5) ? -1 : 1) * (6.5 + r(2) * 5)
    // It sprouts where the line of sound is passing at that moment.
    let x = Math.max(0, (call.t0 - LEAD) * PACE - 2 + r(3) * 3)
    for (let k = 0; k < 10; k++) {
      const near = trees.find((t) => Math.hypot(t.x - x, t.z - z) < 4.4)
      if (!near) break
      x += (r(20 + k) - 0.25) * 5; z += Math.sign(z) * (1 + r(40 + k) * 4)
      if (Math.abs(z) > HALF - 1) z = Math.sign(z) * (9 + r(60 + k) * 16)
    }
    const size = 0.72 + r(4) * 0.5 + call.p * 0.2, y = ground(a, x, z) - 0.2
    // The saw fells what stands around it: trees in view once the listener has stepped back, and any that sprout while it runs.
    const inView = (TRAIL + STEP_BACK) / PACE
    const falls = call.t0 > firstSaw - inView && call.t0 < lastSaw ? Math.max(firstSaw + 1.5, call.t0 + 3) + r(5) * 4 : Infinity
    const side = z > 0 ? -1 : 1
    // The perch branch reaches towards the path and a little back towards the listener.
    const toward = Math.atan2(-side, -0.75)
    trees.push({ call: call.id, form, x, z, y, size, spin: toward, born: call.t0 - LEAD, falls, lean: fallAxis(r(7), toward, z), hue: hash(call.sci, 11) })
    // The rest of the stand follows a moment later. Surer calls plant larger stands.
    const stand = 2 + Math.round(call.p * 4)
    for (let k = 0; k < stand; k++) {
      const q = (n: number) => r(100 + k * 10 + n), turn = q(1) * 6.283, far = 4.5 + q(2) * 9
      const cx = x + Math.cos(turn) * far, cz = z + Math.sin(turn) * far * 0.8 - side * 3
      if (Math.abs(cz) < 7 || Math.sign(cz) !== Math.sign(z) || trees.some((t) => Math.hypot(t.x - cx, t.z - cz) < 3.4)) continue
      trees.push({ call: call.id, form, x: cx, z: cz, y: ground(a, cx, cz) - 0.25, size: size * (0.5 + q(3) * 0.5), spin: q(4) * 6.283, born: call.t0 + 0.5 + q(5) * 2.6, falls: falls + (q(6) - 0.3) * 4, lean: fallAxis(q(7), q(4) * 6.283, cz), hue: hash(call.sci, 11) + q(8) * 0.05 })
    }
    const bird = flocks.get(call.sci) ?? { sci: call.sci, perches: [], flees: Infinity }
    const low = s.kind === 'frog' || s.kind === 'gamebird' || s.kind === 'mammal'
    const [reach, high] = formPerch[form], angle = Math.atan2(side, -0.75)
    bird.perches.push({ t: call.t0, end: call.t1, call, pos: low ? [x - 2, ground(a, x - 2, z + side * 3) + 0.1, z + side * 3] : [x + Math.cos(angle) * reach * size, y + high * size + 0.05, z + Math.sin(angle) * reach * size] })
    if (call.t0 <= firstSaw) bird.flees = firstSaw + 1 + r(10) * 5
    flocks.set(call.sci, bird)
  }
  return { trees, birds: [...flocks.values()], length: a.duration * PACE, analysis: a, firstSaw }
}
