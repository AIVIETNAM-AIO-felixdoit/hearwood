import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { clock } from '../state'
import { hash, inkOf, speciesOf } from '../lib/species'
import { FORMS, GROW, HALF, PACE, ground, type World } from './layout'
import { treeForm, undergrowth } from './shapes'

const shared = { uT: { value: 0 }, uWind: { value: 0 }, uGust: { value: 0 } }

const head = `
  uniform float uT, uWind, uGust;
  attribute float iBorn, iFalls, iLean, iHue; attribute vec3 iInk;
  #ifdef LEAF
  attribute vec3 aMid; attribute float aOrder, aBloom; varying float vBloom;
  #endif
  varying float vHue; varying vec3 vInk; varying float vTall;
  float settle(float p){p=clamp(p,0.,1.);float q=1.-p;return 1.-q*q*q*cos(p*7.);}
  vec3 grow(vec3 pos){
    float p=(uT-iBorn)/${GROW.toFixed(1)};
    if(p<=0.) return vec3(0.);
    float g=settle(p*.9);
    #ifdef LEAF
      float open=settle((p-.25-aOrder*.55)*1.9);
      pos=aMid*g+(pos-aMid)*max(open,0.);
      pos+=vec3(sin(uWind*1.7+aMid.x*2.1+iHue*40.),cos(uWind*2.1+aMid.y*1.7),sin(uWind*1.3+aMid.z*2.3))*.035*(1.+uGust*2.);
    #else
      pos*=vec3(mix(.35,1.,g),g,mix(.35,1.,g));
    #endif
    float h=max(pos.y,0.);
    pos.x+=sin(uWind*.7+iHue*30.)*h*h*.0016; pos.z+=cos(uWind*.55+iHue*50.)*h*h*.0014;
    float f=clamp((uT-iFalls)/2.4,0.,1.);
    if(f>0.){
      float a=f*f*f*1.5; if(f>=1.) a=1.5; a+=sin(max(uT-iFalls-2.4,0.)*9.)*exp(-max(uT-iFalls-2.4,0.)*3.)*.05*step(1.,f);
      vec3 k=vec3(cos(iLean),0.,sin(iLean));
      pos=pos*cos(a)+cross(k,pos)*sin(a)+k*dot(k,pos)*(1.-cos(a));
      pos.y-=smoothstep(2.4,9.,uT-iFalls)*.6;
    }
    return pos;
  }`

function dress(m: THREE.Material, isLeaf: boolean, seen: boolean) {
  if (isLeaf) m.defines = { ...m.defines, LEAF: '' }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head)
      .replace('#include <begin_vertex>', `vec3 transformed=grow(position); vHue=iHue; vInk=iInk; vTall=position.y;
        #ifdef LEAF
        vBloom=aBloom;
        #endif`)
    if (!seen) return
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vHue; varying vec3 vInk; varying float vTall;
      #ifdef LEAF
      varying float vBloom;
      #endif`)
    if (isLeaf) {
      s.fragmentShader = s.fragmentShader
        // Leaves keep the crown's own normals on both faces, which gives the soft round shading.
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
        .replace('#include <color_fragment>', `
          vec3 cool=vec3(.045,.17,.115), warm=vec3(.22,.33,.07);
          diffuseColor.rgb=mix(cool,warm,fract(vHue*3.7))*(.75+.5*smoothstep(1.,14.,vTall));
          diffuseColor.rgb=mix(diffuseColor.rgb,vInk,vBloom*.92);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(.1+vBloom*.28);')
    } else s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(.17,.125,.09),vec3(.36,.33,.28),fract(vHue*5.1))*(.7+.3*smoothstep(0.,6.,vTall));')
  }
  m.customProgramCacheKey = () => `tree-${isLeaf}-${seen}`
  return m
}

const forms = Array.from({ length: FORMS }, (_, i) => treeForm(i))
const fern = undergrowth()
const wood = dress(new THREE.MeshStandardMaterial({ roughness: 1 }), false, true)
const leaf = dress(new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide }), true, true)
const woodShadow = dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false, false)
const leafShadow = dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), true, false)

interface Plant { x: number; y: number; z: number; size: number; spin: number; born: number; falls: number; lean: number; hue: number; ink: THREE.Color }

function plantOut(source: THREE.BufferGeometry, material: THREE.Material, shadow: THREE.Material | null, plants: Plant[]) {
  const g = source.clone(), n = plants.length
  const col = (name: string, f: (p: Plant) => number) => g.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(plants, f), 1))
  col('iBorn', (p) => p.born); col('iFalls', (p) => (Number.isFinite(p.falls) ? p.falls : 1e9)); col('iLean', (p) => p.lean); col('iHue', (p) => p.hue)
  g.setAttribute('iInk', new THREE.InstancedBufferAttribute(Float32Array.from(plants.flatMap((p) => [p.ink.r, p.ink.g, p.ink.b])), 3))
  const mesh = new THREE.InstancedMesh(g, material, n), o = new THREE.Object3D()
  plants.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.spin, 0); o.scale.setScalar(p.size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) })
  mesh.frustumCulled = false; mesh.receiveShadow = true
  if (shadow) { mesh.castShadow = true; mesh.customDepthMaterial = shadow }
  return mesh
}

export function Trees({ world }: { world: World }) {
  const group = useMemo(() => {
    const group = new THREE.Group(), a = world.analysis, last = a.saws.at(-1)?.[1] ?? -Infinity
    const inks = new Map(world.birds.map((b) => [b.sci, new THREE.Color(inkOf(speciesOf(b.sci)))]))
    // Trees are grouped by stretch of path, so that only the stretch in view is drawn.
    const stretch = 40, blocks = new Map<string, { form: number; from: number; plants: Plant[] }>()
    for (const t of world.trees) {
      const from = Math.floor(t.x / stretch) * stretch, key = `${t.form}:${from}`
      const block = blocks.get(key) ?? { form: t.form, from, plants: [] }
      block.plants.push({ ...t, ink: inks.get(a.calls[t.call].sci)! }); blocks.set(key, block)
    }
    for (const b of blocks.values()) for (const m of [plantOut(forms[b.form].wood, wood, woodShadow, b.plants), plantOut(forms[b.form].leaves, leaf, leafShadow, b.plants)]) {
      m.userData.from = b.from; group.add(m)
    }
    // Undergrowth sprouts wherever the recording had sound.
    const patches = new Map<number, Plant[]>(), white = new THREE.Color('#efe9c9'), n = Math.min(9000, Math.round(a.duration * 28))
    for (let i = 0; i < n; i++) {
      const r = (k: number) => hash('fern' + i, k), x = r(1) * a.duration * PACE, side = r(2) < 0.5 ? -1 : 1
      const z = side * (3.4 + Math.pow(r(3), 1.4) * (HALF - 2)), y = ground(a, x, z), born = x / PACE
      const from = Math.floor(x / stretch) * stretch, list = patches.get(from) ?? []
      if (born > world.firstSaw + 4 && born < last + 1e9 && r(8) < 0.8) continue
      list.push({ x, y: y - 0.05, z, size: 0.45 + r(4) * 0.95, spin: r(5) * 6.28, born: born + r(6) * 1.5, falls: Infinity, lean: 0, hue: r(7), ink: white })
      patches.set(from, list)
    }
    for (const [from, plants] of patches) { const m = plantOut(fern, leaf, null, plants); m.userData.from = from; group.add(m) }
    return group
  }, [world])
  useEffect(() => () => group.children.forEach((m) => { (m as THREE.InstancedMesh).geometry.dispose(); (m as THREE.InstancedMesh).dispose() }), [group])
  useFrame(({ camera }, dt) => {
    shared.uT.value = clock.t; shared.uGust.value += (clock.energy - shared.uGust.value) * 0.08
    shared.uWind.value += dt * (0.8 + shared.uGust.value * 1.6)
    const now = clock.t * PACE
    for (const m of group.children) { const f = m.userData.from as number; m.visible = f < now + 12 && f + 48 > camera.position.x - 30 }
  })
  return <primitive object={group} />
}
