import { create } from 'zustand'
import type { Analysis } from './lib/types'
import { buildWorld, type World } from './scene/layout'

export type Phase = 'start' | 'working' | 'forest'
interface State {
  phase: Phase
  world: World | null
  playing: boolean
  live: boolean
  work: { step: string; done: number; detail: string }
  problem: string | null
  picked: number | null
  panel: 'none' | 'species' | 'report'
  free: boolean
  engine: string
  set: (s: Partial<Omit<State, 'set' | 'grow'>>) => void
  grow: (a: Analysis) => void
}
export const useApp = create<State>((set) => ({
  phase: 'start', world: null, playing: false, live: false, work: { step: '', done: 0, detail: '' }, problem: null,
  picked: null, panel: 'none', free: false, engine: '',
  set: (s) => set(s),
  grow: (a) => set({ world: buildWorld(a) }),
}))

/** Playback position in seconds. Read every frame, so it lives outside React. */
export const clock = { t: 0, energy: 0 }

