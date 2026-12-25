import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { clock, useApp } from '../state'
import { hash, inkOf, plumageOf, speciesOf } from '../lib/species'
import { PACE, type Bird, type World } from './layout'
import { animal, animalSize } from './shapes'

const FLIGHT = 1.9
const coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })
const wingCoat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })
// Birds sit against a bright sky, so their plumage carries a little light of its own.
for (const m of [coat, wingCoat]) m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*.32;') }
const ringShape = new THREE.RingGeometry(0.93, 1, 56)
const target = new THREE.SphereGeometry(1.5, 8, 6)
const unseen = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
const A = new THREE.Vector3(), B = new THREE.Vector3()
const ease = (k: number) => k * k * (3 - 2 * k)

/** Where each singing animal is on screen, for the labels drawn over the canvas. */
export const singers = new Map<string, { x: number; y: number; on: number; call: number; behind: boolean }>()

function One({ bird, saw }: { bird: Bird; saw: number }) {
  const root = useRef<THREE.Group>(null), left = useRef<THREE.Group>(null), right = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null)
  const rings = useRef<(THREE.Mesh | null)[]>([])
  const s = useMemo(() => speciesOf(bird.sci), [bird.sci])
  const shape = useMemo(() => animal(s.kind, plumageOf(s)), [s])
  const ringInk = useMemo(() => [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: inkOf(s), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })), [s])
  const seed = hash(bird.sci, 21), size = animalSize[s.kind], grounded = !shape.wing
  useFrame(({ camera, size: view }) => {
    const g = root.current; if (!g) return
    const t = clock.t, ps = bird.perches
    let i = ps.length - 1
    while (i > 0 && ps[i].t - FLIGHT > t) i--
    const p = ps[i], arrive = p.t, leave = arrive - FLIGHT
    const k = THREE.MathUtils.clamp((t - leave) / FLIGHT, 0, 1)
    if (k <= 0) { g.visible = false; singers.delete(bird.sci); return }
    B.fromArray(p.pos)
    if (i > 0) A.fromArray(ps[i - 1].pos); else A.set(B.x + 14 - seed * 30, grounded ? B.y : B.y + 13, B.z + Math.sign(B.z) * 22)
    // A long hop between distant perches starts closer in, so that nobody flies faster than a bird can.
    if (A.distanceTo(B) > 34) A.lerp(B, 1 - 34 / A.distanceTo(B))
    let flap = k < 1 ? 1 : 0, dir = Math.atan2(-(B.z - A.z), B.x - A.x)
    const q = ease(k)
    g.position.lerpVectors(A, B, q); g.position.y += Math.sin(q * Math.PI) * (grounded ? 1.2 : 3.2)
    if (k >= 1) dir = Math.atan2(-(-B.z), -9) + (seed - 0.5) * 1.1 // settle facing the listener
    if (saw < Infinity && t > bird.flees && arrive <= saw + 1) {
      const u = (t - bird.flees) / 5
      if (u > 1) { g.visible = false; singers.delete(bird.sci); return }
      g.position.set(B.x + 26 * u * (0.6 + seed), B.y + (grounded ? 0 : 22 * u * u + 4 * u), B.z + Math.sign(B.z) * 34 * u); flap = 1; dir = Math.atan2(-Math.sign(B.z), 0.7)
    }
    g.visible = g.position.x > camera.position.x - 6 && g.position.x < t * PACE + 40
    g.scale.setScalar(size * Math.min(1, k * 4))
    g.rotation.y = dir
    const singing = t >= p.t && t < Math.max(p.end, p.t + 2.5) && t < bird.flees
    const beat = singing ? Math.max(0, Math.sin((t - p.t) * (7 + seed * 6))) : 0
    if (body.current) { body.current.rotation.z = beat * 0.16 + (flap ? -0.45 : Math.sin(t * 1.3 + seed * 9) * 0.05); body.current.scale.set(1, 1 + beat * 0.07, 1 + beat * 0.05) }
    const open = flap ? Math.sin(t * (s.kind === 'hummingbird' ? 60 : 17) + seed * 6) * 0.95 : 0
    if (left.current && right.current) {
      left.current.rotation.set(flap ? open : 1.36, flap ? 0 : 0.95, 0); right.current.rotation.set(flap ? -open : -1.36, flap ? 0 : -0.95, 0)
    }
    rings.current.forEach((m, n) => {
      if (!m) return
      const age = singing ? ((t - p.t) * 0.62 + n / 3) % 1 : 1
      m.visible = singing; m.scale.setScalar((0.7 + age * 4.6) / 1); ringInk[n].opacity = (1 - age) * (1 - age) * 0.85 * p.call.p
      m.quaternion.copy(g.quaternion).invert().multiply(camera.quaternion)
    })
    if (singing && g.visible) {
      A.copy(g.position); A.y += size * 1.7; A.project(camera)
      singers.set(bird.sci, { x: (A.x * 0.5 + 0.5) * view.width, y: (-A.y * 0.5 + 0.5) * view.height, on: Math.min(1, (t - p.t) * 3), call: p.call.id, behind: A.z > 1 || Math.abs(A.x) > 0.97 || A.y < -0.8 || A.y > 0.98 })
    } else singers.delete(bird.sci)
  })
  const pick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return
    e.stopPropagation()
    let i = bird.perches.length - 1
    while (i > 0 && bird.perches[i].t > clock.t) i--
    useApp.getState().set({ picked: bird.perches[i].call.id })
  }
  return (
    <group ref={root} visible={false} onClick={pick} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      <group ref={body}>
        <mesh geometry={shape.body} material={coat} castShadow />
        {shape.wing && <>
          <group ref={left} position={[0.05, 0.68, 0.17]}><mesh geometry={shape.wing} material={wingCoat} castShadow /></group>
          <group ref={right} position={[0.05, 0.68, -0.17]} scale={[1, 1, -1]}><mesh geometry={shape.wing} material={wingCoat} castShadow /></group>
        </>}
      </group>
      <mesh geometry={target} material={unseen} position={[0, 0.5, 0]} />
      {ringInk.map((m, i) => <mesh key={i} ref={(x) => { rings.current[i] = x }} geometry={ringShape} material={m} position={[0, 0.8, 0]} />)}
    </group>
  )
}
export function Birds({ world }: { world: World }) {
  return <>{world.birds.map((b) => <One key={b.sci} bird={b} saw={world.firstSaw} />)}</>
}
