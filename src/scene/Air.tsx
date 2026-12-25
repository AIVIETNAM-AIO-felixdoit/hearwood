import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clock, useApp } from '../state'
import { PACE, STEP_BACK, stepBack, TRAIL, type World } from './layout'

/** Light over the course of the recording: blue hour, first sun, full mist. Then what the saw leaves. */
const hours = [
  { fog: '#7f9ba8', high: '#4d7088', sun: '#c9d6e6', power: 1.0, fill: 1.15 },
  { fog: '#d9c3a5', high: '#7fa6b5', sun: '#ffd09a', power: 3.4, fill: 1.35 },
  { fog: '#c5dad0', high: '#86b7c4', sun: '#fff0cf', power: 4.0, fill: 1.6 },
].map((h) => ({ ...h, fog: new THREE.Color(h.fog), high: new THREE.Color(h.high), sun: new THREE.Color(h.sun) }))
const loss = { fog: new THREE.Color('#a8978a'), high: new THREE.Color('#77716f'), sun: new THREE.Color('#e2a27a') }

/** Pointer drag turns the head; the camera itself always follows the recording. */
export const look = { yaw: 0, pitch: 0, lift: 0 }

export function Air({ world }: { world: World | null }) {
  const { scene, camera } = useThree()
  const sun = useRef<THREE.DirectionalLight>(null), fill = useRef<THREE.HemisphereLight>(null), dome = useRef<THREE.Mesh>(null)
  const fog = useMemo(() => new THREE.FogExp2('#7f9ba8', 0.016), [])
  const sky = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uFog: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uGlow: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `uniform vec3 uFog,uHigh,uSun; uniform float uGlow; varying vec3 vDir;
      void main(){vec3 d=normalize(vDir);vec3 c=mix(uFog,uHigh,smoothstep(.02,.62,d.y));
      float s=max(dot(d,normalize(vec3(.86,.3,-.36))),0.);c+=uSun*(pow(s,7.)*.32+pow(s,60.)*.45+pow(s,900.)*2.)*uGlow;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }), [])
  const now = useMemo(() => ({ fog: new THREE.Color(), high: new THREE.Color(), sun: new THREE.Color(), at: new THREE.Vector3(-TRAIL, 7, 0) }), [])
  useFrame(({ size }, dt) => {
    const t = clock.t, d = world?.analysis.duration ?? 180, idle = useApp.getState().phase !== 'forest'
    const day = idle ? 0.24 : THREE.MathUtils.clamp(0.08 + (t / Math.min(d, 110)) * 1.4, 0, 1), k = day * 2, i = Math.min(1, Math.floor(k)), f = k - i
    const a = hours[i], b = hours[i + 1], gone = world && !idle ? THREE.MathUtils.smoothstep(t, world.firstSaw, world.firstSaw + 18) : 0
    now.fog.lerpColors(a.fog, b.fog, f).lerp(loss.fog, gone); now.high.lerpColors(a.high, b.high, f).lerp(loss.high, gone); now.sun.lerpColors(a.sun, b.sun, f).lerp(loss.sun, gone)
    fog.color.copy(now.fog); fog.density = THREE.MathUtils.lerp(0.0175, 0.0105, day) + gone * 0.003; scene.fog = fog
    sky.uniforms.uFog.value.copy(now.fog); sky.uniforms.uHigh.value.copy(now.high); sky.uniforms.uSun.value.copy(now.sun); sky.uniforms.uGlow.value = 0.25 + day * 0.75 - gone * 0.6
    // Camera
    const x = t * PACE - TRAIL, wide = size.width / size.height, step = world && !idle ? stepBack(t, world.firstSaw) : 0, back = (wide < 1 ? 10 : 0) + step
    now.at.set(x - back, 6.6 + look.lift + Math.sin(t * 0.21) * 0.7 + (wide < 1 ? 2 : 0) + (step / STEP_BACK) * 1.6, Math.sin(t * 0.13) * 1.7)
    camera.position.lerp(now.at, camera.position.distanceTo(now.at) > 60 ? 1 : 1 - Math.exp(-dt * 5))
    camera.rotation.order = 'YXZ'
    camera.rotation.set(0.045 + look.pitch + Math.sin(t * 0.17) * 0.012, -Math.PI / 2 + look.yaw + Math.sin(t * 0.11) * 0.05, 0)
    dome.current?.position.copy(camera.position)
    if (sun.current) {
      sun.current.color.copy(now.sun); sun.current.intensity = THREE.MathUtils.lerp(a.power, b.power, f) * (1 - gone * 0.45)
      const cx = Math.round((camera.position.x + 26) / 4) * 4
      sun.current.position.set(cx + 60, 46, -34); sun.current.target.position.set(cx, 0, 0); sun.current.target.updateMatrixWorld()
    }
    if (fill.current) { fill.current.color.copy(now.fog); fill.current.intensity = THREE.MathUtils.lerp(a.fill, b.fill, f) }
  })
  return (
    <>
      <mesh ref={dome} material={sky} frustumCulled={false} renderOrder={-1}><sphereGeometry args={[400, 32, 20]} /></mesh>
      <hemisphereLight ref={fill} groundColor="#3a4a35" />
      <directionalLight ref={sun} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05}
        shadow-camera-left={-52} shadow-camera-right={52} shadow-camera-top={46} shadow-camera-bottom={-40} shadow-camera-near={5} shadow-camera-far={150} />
    </>
  )
}
