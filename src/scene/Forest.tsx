import { useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { PerformanceMonitor } from '@react-three/drei'
import { useState } from 'react'
import { useApp } from '../state'
import { player } from '../lib/player'
import { SPEC_BANDS } from '../lib/types'
import { buildWorld } from './layout'
import { Air, look } from './Air'
import { Birds } from './Birds'
import { Ground } from './Ground'
import { Trees } from './Trees'

function Heartbeat() { useFrame((_, dt) => player.tick(dt), -1); return null }

function useHead() {
  useEffect(() => {
    let down = false, x = 0, y = 0
    const el = document.getElementById('forest')!
    const start = (e: PointerEvent) => { down = true; x = e.clientX; y = e.clientY }
    const move = (e: PointerEvent) => {
      if (!down) return
      look.yaw += (e.clientX - x) * 0.0032; look.pitch = Math.max(-0.55, Math.min(0.8, look.pitch + (e.clientY - y) * 0.0026)); x = e.clientX; y = e.clientY
    }
    const end = () => { down = false }
    const wheel = (e: WheelEvent) => { look.lift = Math.max(-3.5, Math.min(18, look.lift + e.deltaY * 0.01)) }
    const reset = () => { look.yaw = look.pitch = look.lift = 0 }
    el.addEventListener('pointerdown', start); window.addEventListener('pointermove', move); window.addEventListener('pointerup', end)
    el.addEventListener('wheel', wheel, { passive: true }); el.addEventListener('dblclick', reset)
    return () => { el.removeEventListener('pointerdown', start); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); el.removeEventListener('wheel', wheel); el.removeEventListener('dblclick', reset) }
  }, [])
}

// scripts/film.mjs steps the scene one video frame at a time through these.
if (import.meta.env.DEV) Object.assign(window, { hearwoodStage: { look, useApp } })

/** Before anything is played: bare ground under blue mist, and the line where sound will arrive. */
const quiet = buildWorld({ title: '', duration: 60, cols: 480, relief: new Uint8Array(480 * SPEC_BANDS), calls: [], saws: [] })

export default function Forest() {
  const world = useApp((s) => s.world), [dpr, setDpr] = useState(1.25)
  useHead()
  return (
    <div id="forest" className="absolute inset-0 touch-none">
      <Canvas shadows dpr={dpr} camera={{ fov: 52, near: 0.3, far: 900, position: [-36, 7, 0] }} gl={{ antialias: false, powerPreference: 'high-performance' }} flat>
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.7, d - 0.2))} onIncline={() => setDpr((d) => Math.min(1.5, d + 0.1))} />
        <Heartbeat />
        <Air world={world} />
        <Ground world={world ?? quiet} />
        {world && <><Trees world={world} /><Birds world={world} /></>}
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.5} luminanceThreshold={0.92} luminanceSmoothing={0.2} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.28} darkness={0.42} />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  )
}
