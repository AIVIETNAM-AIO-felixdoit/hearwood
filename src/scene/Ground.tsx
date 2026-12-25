import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { clock } from '../state'
import { BAND_HIGH, BAND_LOW, SPEC_BANDS, SPEC_COLS_PER_SECOND } from '../lib/types'
import { HALF, PACE, RELIEF, type World } from './layout'

/** The forest floor is the recording's spectrogram: time runs forward, pitch runs left to right. */
export function Ground({ world }: { world: World }) {
  const { analysis: a } = world
  const { geometry, material, uniforms } = useMemo(() => {
    const before = 90, after = 130, length = Math.max(60, a.cols / SPEC_COLS_PER_SECOND * PACE) + before + after, width = 200
    const geometry = new THREE.PlaneGeometry(length, width, Math.min(2600, Math.round(length * 3)), 190)
    geometry.rotateX(-Math.PI / 2).translate(length / 2 - before, 0, 0)
    // Pack rows closely in the valley and stretch them out on the slopes.
    const p = geometry.attributes.position
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / (width / 2); p.setZ(i, Math.sign(z) * (Math.abs(z) * 42 + Math.pow(Math.abs(z), 3) * 58)) }
    const map = new THREE.DataTexture(a.relief, a.cols, SPEC_BANDS, THREE.RedFormat)
    map.magFilter = map.minFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true
    const uniforms = { uMap: { value: map }, uNow: { value: 0 }, uSpan: { value: (a.cols / SPEC_COLS_PER_SECOND) * PACE }, uLoss: { value: 0 }, uClock: { value: 0 } }
    const material = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 })
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        uniform sampler2D uMap; uniform float uNow, uSpan; varying float vLift; varying vec3 vAt;
        float hashv(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
        float noisev(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashv(i),hashv(i+vec2(1,0)),f.x),mix(hashv(i+vec2(0,1)),hashv(i+vec2(1,1)),f.x),f.y);}
        float liftAt(vec2 q){
          vec2 uv=vec2(q.x/uSpan,(q.y+${HALF.toFixed(1)})/${(2 * HALF).toFixed(1)});
          float inside=step(0.,uv.x)*step(uv.x,1.)*smoothstep(-.02,.03,uv.y)*smoothstep(1.02,.97,uv.y);
          float heard=1.-smoothstep(uNow-1.6,uNow+.4,q.x);
          uv.y=mix(${((BAND_LOW + 0.5) / SPEC_BANDS).toFixed(4)},${((BAND_HIGH + 0.5) / SPEC_BANDS).toFixed(4)},uv.y);
          return texture2D(uMap,uv).r*inside*heard*clamp((abs(q.y)-3.)/5.,.12,1.);
        }
        float heightAt(vec2 q){
          float d=max(0.,abs(q.y)-5.)/${HALF.toFixed(1)};
          float far=smoothstep(30.,62.,abs(q.y));
          return min(d*d*9.,30.)+far*noisev(q*.055)*17.+noisev(q*.6)*.22+liftAt(q)*${RELIEF.toFixed(1)};
        }`)
        .replace('#include <beginnormal_vertex>', `vec2 gq=position.xz; float ge=.45;
          vec3 objectNormal=normalize(vec3(heightAt(gq-vec2(ge,0.))-heightAt(gq+vec2(ge,0.)),2.*ge,heightAt(gq-vec2(0.,ge))-heightAt(gq+vec2(0.,ge))));`)
        .replace('#include <begin_vertex>', 'vec3 transformed=vec3(position.x,heightAt(position.xz),position.z); vLift=liftAt(position.xz); vAt=transformed;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uNow, uLoss; varying float vLift; varying vec3 vAt;`)
        .replace('#include <color_fragment>', `
          vec3 soil=vec3(.052,.098,.078), moss=vec3(.13,.235,.115), crest=vec3(.62,.66,.26);
          float heard=1.-smoothstep(uNow-3.,uNow+1.,vAt.x);
          vec3 sleeping=vec3(.16,.235,.25);
          vec3 awake=mix(soil,moss,smoothstep(.02,.28,vLift)); awake=mix(awake,crest,smoothstep(.45,1.,vLift)*.75);
          diffuseColor.rgb=mix(sleeping,awake,heard);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.19,.145)*(.6+vLift),uLoss*heard);`)
        .replace('#include <emissivemap_fragment>', `
          float edge=exp(-pow((vAt.x-uNow+.8)/.5,2.))*smoothstep(44.,20.,abs(vAt.z));
          totalEmissiveRadiance+=mix(vec3(1.,.82,.42),vec3(1.,.28,.1),uLoss)*edge*(.18+vLift*2.6);`)
    }
    return { geometry, material, uniforms }
  }, [a])
  useFrame(() => {
    uniforms.uNow.value = clock.t * PACE
    uniforms.uLoss.value = THREE.MathUtils.clamp((clock.t - world.firstSaw) / 14, 0, 1)
  })
  return <mesh geometry={geometry} material={material} receiveShadow frustumCulled={false} />
}
