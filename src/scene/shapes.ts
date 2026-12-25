import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Kind } from '../lib/types'
import { formHeight, formPerch } from './layout'

function dice(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** A tapering limb along a curve. */
function limb(points: THREE.Vector3[], r0: number, r1: number, sides = 7, steps = 8) {
  const curve = new THREE.CatmullRomCurve3(points)
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false)
  const pos = g.attributes.position as THREE.BufferAttribute, p = v(0, 0, 0), c = v(0, 0, 0)
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, c)
    const r = r0 + (r1 - r0) * Math.pow(i / steps, 0.7)
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j
      p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c)
      pos.setXYZ(k, p.x, p.y, p.z)
    }
  }
  g.deleteAttribute('uv')
  return g.toNonIndexed()
}

interface LeafSet { pos: number[]; nor: number[]; mid: number[]; order: number[]; bloom: number[] }
/** One folded leaf: two triangles either side of the midrib. */
function leaf(set: LeafSet, at: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, len: number, wide: number, order: number, bloom: number, shade: THREE.Vector3) {
  const side = v(0, 0, 0).crossVectors(dir, up).normalize().multiplyScalar(wide)
  const tip = at.clone().addScaledVector(dir, len), belly = at.clone().addScaledVector(dir, len * 0.45)
  const l = belly.clone().add(side).addScaledVector(up, wide * 0.35), r = belly.clone().sub(side).addScaledVector(up, wide * 0.35)
  const n = shade.clone().normalize()
  for (const p of [at, l, tip, at, tip, r]) {
    set.pos.push(p.x, p.y, p.z); set.nor.push(n.x, n.y, n.z); set.mid.push(at.x, at.y, at.z); set.order.push(order); set.bloom.push(bloom)
  }
}
function leavesToGeometry(s: LeafSet) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3))
  g.setAttribute('aMid', new THREE.Float32BufferAttribute(s.mid, 3))
  g.setAttribute('aOrder', new THREE.Float32BufferAttribute(s.order, 1))
  g.setAttribute('aBloom', new THREE.Float32BufferAttribute(s.bloom, 1))
  return g
}

/** Fills a flattened ball with leaves, denser at the skin where light reaches. */
function crown(set: LeafSet, rnd: () => number, c: THREE.Vector3, rx: number, ry: number, n: number, size: number, bloom: number) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, h = rnd() * 1.5 - 0.5, q = Math.sqrt(Math.max(0, 1 - h * h)), k = 0.62 + 0.38 * Math.sqrt(rnd())
    const out = v(Math.cos(a) * q, h, Math.sin(a) * q)
    const at = v(c.x + out.x * rx * k, c.y + out.y * ry * k, c.z + out.z * rx * k)
    const dir = out.clone().add(v(rnd() - 0.5, rnd() * 0.5 - 0.45, rnd() - 0.5)).normalize()
    const up = v(rnd() - 0.5, 1, rnd() - 0.5).normalize(), s = size * (0.65 + rnd() * 0.7)
    leaf(set, at, dir, up, s, s * 0.3, 0.2 + 0.6 * rnd(), rnd() < bloom && h > 0 ? 1 : 0, out.clone().add(v(0, 0.55, 0)))
  }
}

export function treeForm(form: number) {
  const rnd = dice(form * 991 + 17), H = formHeight[form], wood: THREE.BufferGeometry[] = []
  const set: LeafSet = { pos: [], nor: [], mid: [], order: [], bloom: [] }
  if (form === 0 || form === 1 || form === 3) {
    // 0 emergent with a wide umbrella, 1 round understorey tree, 3 layered crown
    const top = H * (form === 0 ? 0.8 : 0.62), thick = form === 0 ? 0.46 : 0.3
    const bend = v((rnd() - 0.5) * 1.6, top, (rnd() - 0.5) * 1.6)
    wood.push(limb([v(0, -0.6, 0), v(bend.x * 0.2, top * 0.35, bend.z * 0.5), v(bend.x * 0.8, top * 0.7, bend.z * 0.7), bend], thick, thick * 0.45))
    if (form === 0) for (let i = 0; i < 6; i++) { // buttress roots
      const a = (i / 6) * 6.283 + rnd() * 0.5
      wood.push(limb([v(Math.cos(a) * 1.5, -0.5, Math.sin(a) * 1.5), v(Math.cos(a) * 0.6, 0.35, Math.sin(a) * 0.6), v(Math.cos(a) * 0.16, 2.6, Math.sin(a) * 0.16)], 0.13, 0.08, 5, 5))
    }
    const arms = form === 0 ? 8 : 6
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * 6.283 + rnd() * 0.6, reach = (form === 0 ? 4.2 : 2.6) * (0.7 + rnd() * 0.5)
      const from = form === 3 ? top * (0.45 + (i / arms) * 0.55) : top * (0.82 + rnd() * 0.15)
      const rise = form === 0 ? H * 0.14 : form === 3 ? 0.9 : H * 0.2
      const end = v(bend.x * 0.8 + Math.cos(a) * reach, from + rise * (0.6 + rnd() * 0.6), bend.z * 0.8 + Math.sin(a) * reach)
      wood.push(limb([v(bend.x * 0.75, from, bend.z * 0.75), v(bend.x * 0.8 + Math.cos(a) * reach * 0.5, from + rise * 0.4, bend.z * 0.8 + Math.sin(a) * reach * 0.5), end], thick * 0.38, 0.05, 5, 5))
      crown(set, rnd, end.clone().add(v(0, 0.3, 0)), form === 0 ? 2.1 : 1.7, form === 0 ? 0.9 : form === 3 ? 0.7 : 1.35, form === 0 ? 92 : 105, 0.95, 0.13)
    }
    crown(set, rnd, bend.clone().add(v(0, form === 0 ? 1.5 : 1.3, 0)), form === 0 ? 2.5 : 1.9, form === 0 ? 1 : 1.4, 130, 0.95, 0.13)
  }
  if (form === 2) { // palm
    wood.push(limb([v(0, -0.5, 0), v(0.35, H * 0.3, 0.1), v(0.2, H * 0.62, -0.1), v(0, H * 0.8, 0)], 0.2, 0.12))
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, tilt = 0.95 - (i / 15) * 1.1, L = 3.6 + rnd()
      const at = (k: number) => v(Math.cos(a) * L * k * 0.9, H * 0.8 + tilt * L * k * 0.75 - k * k * L * 0.72, Math.sin(a) * L * k * 0.9)
      wood.push(limb([at(0), at(0.35), at(0.7), at(1)], 0.05, 0.015, 4, 6))
      for (let j = 2; j < 21; j++) for (const s of [-1, 1]) {
        const k = j / 21, along = at(Math.min(1, k + 0.04)).sub(at(k)).normalize(), across = v(-Math.sin(a) * s, -0.25, Math.cos(a) * s)
        leaf(set, at(k), along.multiplyScalar(0.75).add(across).normalize(), v(0, 1, 0), 1.25 * Math.sin(k * 2.7 + 0.3), 0.085, 0.2 + k * 0.6, i % 5 === 0 && j < 5 ? 1 : 0, v(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4))
      }
    }
  }
  if (form === 4) { // tree fern
    wood.push(limb([v(0, -0.5, 0), v(0.12, H * 0.3, 0), v(0, H * 0.62, 0.1)], 0.2, 0.15))
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, L = 2.7 + rnd() * 0.7
      const at = (k: number) => v(Math.cos(a) * L * k, H * 0.62 + Math.sin(k * 2.5) * 1.25 - k * 0.5, Math.sin(a) * L * k)
      wood.push(limb([at(0), at(0.5), at(1)], 0.035, 0.01, 4, 5))
      for (let j = 2; j < 18; j++) for (const s of [-1, 1]) {
        const k = j / 18
        leaf(set, at(k), v(-Math.sin(a) * s + Math.cos(a) * 0.35, -0.12, Math.cos(a) * s + Math.sin(a) * 0.35).normalize(), v(0, 1, 0), 0.85 * Math.sin(k * 2.6 + 0.35), 0.13, 0.2 + k * 0.6, j > 15 && i % 3 === 0 ? 1 : 0, v(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3))
      }
    }
  }
  const [out, up] = formPerch[form]
  wood.push(limb([v(0, up - 0.9, 0), v(out * 0.4, up - 0.55, 0.15), v(out * 0.8, up - 0.12, -0.05), v(out + 0.7, up + 0.12, 0)], 0.13, 0.045, 6, 7))
  return { wood: mergeGeometries(wood)!, leaves: leavesToGeometry(set) }
}

/** Low growth that fills the forest floor. */
export function undergrowth() {
  const rnd = dice(5), set: LeafSet = { pos: [], nor: [], mid: [], order: [], bloom: [] }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + rnd(), lift = 0.55 + rnd() * 0.9
    leaf(set, v(0, 0, 0), v(Math.cos(a), lift, Math.sin(a)).normalize(), v(-Math.cos(a) * 0.5, 1, -Math.sin(a) * 0.5).normalize(), 0.9 + rnd() * 0.8, 0.17 + rnd() * 0.08, i / 14, i === 4 ? 1 : 0, v(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4))
  }
  return leavesToGeometry(set)
}

// ---------- animals ----------
const tint = (g: THREE.BufferGeometry, hex: string) => {
  const flat = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = flat.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  flat.setAttribute('color', new THREE.BufferAttribute(a, 3)); flat.deleteAttribute('uv')
  return flat
}
const ball = (hex: string, p: [number, number, number], s: [number, number, number], tilt = 0) =>
  tint(new THREE.SphereGeometry(1, 16, 12).scale(...s).rotateZ(tilt).translate(...p), hex)
const cone = (hex: string, p: [number, number, number], r: number, len: number, tilt: number, flat = 1) =>
  tint(new THREE.ConeGeometry(r, len, 9).translate(0, len / 2, 0).scale(1, 1, flat).rotateZ(tilt).translate(...p), hex)
const eyes = (x: number, y: number, z: number, r: number, ring?: string) => [-1, 1].flatMap((s) => [
  ...(ring ? [ball(ring, [x, y, z * s], [r * 1.7, r * 1.7, r * 0.6])] : []), ball('#0d0f12', [x + r * 0.2, y, (z + r * 0.55) * s], [r, r, r * 0.6]),
])

function wing(hex: string, tip: string, len: number) {
  const s = new THREE.Shape()
  s.moveTo(0.32, 0); s.quadraticCurveTo(0.42, len * 0.55, 0.02, len); s.quadraticCurveTo(-0.32, len * 0.7, -0.42, len * 0.32); s.quadraticCurveTo(-0.45, 0.08, -0.36, 0)
  const g = new THREE.ShapeGeometry(s, 7).rotateX(Math.PI / 2).toNonIndexed()
  const a = new THREE.Color(hex), b = new THREE.Color(tip), p = g.attributes.position, c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { const m = a.clone().lerp(b, Math.max(0, p.getZ(i) / len - 0.45) * 1.6); c.set([m.r, m.g, m.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals()
  return g
}

/** Animals face +x. Wings, where present, hinge at the shoulder and stretch along +z. */
export function animal(kind: Kind, [body, accent, belly]: [string, string, string]) {
  const beak = kind === 'parrot' ? '#2a2623' : kind === 'toucan' ? accent : '#3a332c'
  if (kind === 'frog') return { body: mergeGeometries([
    ball(body, [0, 0.26, 0], [0.42, 0.24, 0.3], 0.35), ball(belly, [0.08, 0.17, 0], [0.36, 0.17, 0.26], 0.3), ball(body, [0.34, 0.4, 0], [0.24, 0.17, 0.25]),
    ...[-1, 1].flatMap((s) => [ball(body, [0.36, 0.56, 0.15 * s], [0.09, 0.09, 0.08]), ball('#0d0f12', [0.41, 0.57, 0.18 * s], [0.055, 0.06, 0.05]), ball(accent, [-0.2, 0.13, 0.33 * s], [0.26, 0.11, 0.1], 0.5), ball(accent, [0.28, 0.08, 0.27 * s], [0.07, 0.15, 0.06])]),
  ])!, wing: null }
  if (kind === 'insect') return { body: mergeGeometries([ball(body, [0, 0.2, 0], [0.42, 0.11, 0.11]), ball(accent, [0.4, 0.22, 0], [0.11, 0.11, 0.12]), ...eyes(0.46, 0.25, 0.08, 0.04), ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => cone(body, [0.2 - i * 0.2, 0.18, 0.08 * s], 0.02, 0.35, -2.4 + i * 0.5)))])!, wing: wing(belly, accent, 0.6) }
  if (kind === 'monkey' || kind === 'mammal') return { body: mergeGeometries([
    ball(body, [0, 0.5, 0], [0.33, 0.44, 0.3], -0.25), ball(body, [0.24, 1.02, 0], [0.26, 0.25, 0.24]), ball(belly, [0.42, 0.98, 0], [0.12, 0.14, 0.15]), ...eyes(0.5, 1.06, 0.07, 0.035),
    ...[-1, 1].flatMap((s) => [ball(accent, [0.2, 1.08, 0.25 * s], [0.07, 0.09, 0.05]), ball(body, [0.28, 0.45, 0.28 * s], [0.1, 0.36, 0.09], 0.5), ball(body, [0.1, 0.16, 0.22 * s], [0.26, 0.1, 0.1], 0.2)]),
    tint(new THREE.TorusGeometry(0.42, 0.055, 7, 20, 4).rotateZ(1.6).translate(-0.62, 0.55, 0), body),
  ])!, wing: null }
  const big = kind === 'parrot' || kind === 'toucan' || kind === 'raptor' || kind === 'owl' || kind === 'waterbird' || kind === 'gamebird'
  const parts: THREE.BufferGeometry[] = []
  const lean = kind === 'owl' ? 1.25 : kind === 'gamebird' || kind === 'dove' ? 0.35 : 0.75
  const fat = kind === 'owl' || kind === 'gamebird' ? 0.34 : kind === 'hummingbird' ? 0.2 : 0.28
  parts.push(ball(body, [0, 0.5, 0], [0.5, fat, fat * 0.95], lean), ball(belly, [0.1, 0.45, 0], [0.42, fat * 0.88, fat * 0.82], lean))
  const hx = Math.cos(lean) * 0.5 + 0.04, hy = 0.5 + Math.sin(lean) * 0.5 + 0.06, hr = kind === 'owl' ? 0.32 : big ? 0.24 : 0.22
  parts.push(ball(body, [hx, hy, 0], [hr, hr * 0.95, hr * 0.92]))
  if (kind === 'owl') parts.push(...[-1, 1].flatMap((s) => [ball(belly, [hx + 0.2, hy + 0.02, 0.13 * s], [0.08, 0.16, 0.15]), ball(accent, [hx + 0.26, hy + 0.05, 0.13 * s], [0.04, 0.085, 0.085]), ball('#0d0f12', [hx + 0.29, hy + 0.05, 0.13 * s], [0.03, 0.045, 0.045])]))
  else parts.push(...eyes(hx + hr * 0.45, hy + hr * 0.25, hr * 0.72, 0.042, kind === 'parrot' ? '#f4efe6' : kind === 'toucan' ? '#5aa9e6' : undefined))
  if (kind === 'parrot') parts.push(ball(beak, [hx + 0.24, hy - 0.03, 0], [0.13, 0.15, 0.09], -0.5), cone(beak, [hx + 0.29, hy - 0.04, 0], 0.075, 0.2, Math.PI + 0.35))
  else if (kind === 'toucan') parts.push(ball(accent, [hx + 0.5, hy + 0.01, 0], [0.42, 0.13, 0.085], -0.12), ball('#15191c', [hx + 0.88, hy - 0.07, 0], [0.08, 0.075, 0.07], -0.3), ball(belly, [hx + 0.08, hy - 0.16, 0], [0.2, 0.2, 0.2]))
  else {
    const L = { hummingbird: 0.55, woodpecker: 0.36, raptor: 0.17, owl: 0.12, waterbird: 0.5 }[kind as string] ?? 0.22
    parts.push(cone(kind === 'raptor' || kind === 'waterbird' || kind === 'dove' ? accent : beak, [hx + hr * 0.8, hy - 0.02, 0], kind === 'hummingbird' ? 0.022 : 0.06, L, -Math.PI / 2 - 0.08))
  }
  if (kind === 'woodpecker' || kind === 'gamebird') parts.push(cone(accent, [hx - 0.02, hy + 0.1, 0], 0.13, 0.32, 0.5, 0.5))
  if (kind === 'songbird' || kind === 'antbird') parts.push(ball(accent, [hx - 0.02, hy + 0.11, 0], [0.17, 0.12, 0.17]))
  if (kind === 'trogon' || kind === 'hummingbird') parts.push(ball(accent, [hx + 0.02, hy - 0.2, 0], [0.18, 0.13, 0.19], 0.6))
  const tail = kind === 'parrot' ? 1.25 : kind === 'trogon' ? 0.95 : kind === 'owl' || kind === 'gamebird' ? 0.3 : 0.6
  parts.push(cone(body, [-Math.cos(lean) * 0.3, 0.5 - Math.sin(lean) * 0.3, 0], 0.13, tail, Math.PI / 2 + lean, 0.55))
  if (tail > 0.9) parts.push(cone(accent, [-Math.cos(lean) * 0.32, 0.46 - Math.sin(lean) * 0.3, 0.03], 0.09, tail * 0.86, Math.PI / 2 + lean, 0.5))
  for (const s of [-1, 1]) parts.push(cone('#4d4034', [0.05, 0.02, 0.09 * s], 0.025, 0.26, 0))
  return { body: mergeGeometries(parts)!, wing: wing(body, accent, big ? 1.35 : kind === 'hummingbird' ? 0.7 : 0.95) }
}
export const animalSize: Record<Kind, number> = {
  songbird: 1.5, antbird: 1.5, parrot: 1.9, toucan: 1.9, owl: 1.7, woodpecker: 1.65, dove: 1.6, raptor: 2, hummingbird: 1.2,
  trogon: 1.7, gamebird: 1.7, waterbird: 1.6, frog: 1.2, insect: 1, monkey: 1.8, mammal: 1.6,
}
