import { clock, useApp } from '../state'
import { RATE } from './types'

/** Plays the recording and keeps the forest's clock in step with what is actually audible. */
class Player {
  ctx: AudioContext | null = null
  private buffer: AudioBuffer | null = null
  private node: AudioBufferSourceNode | null = null
  private clip: AudioBufferSourceNode | null = null
  private gain!: GainNode
  private ear!: AnalyserNode
  private startedAt = 0
  private bins = new Uint8Array(128)
  /** While listening live the clock is driven by the microphone instead. */
  liveClock: (() => number) | null = null

  wake() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.gain = this.ctx.createGain(); this.ear = this.ctx.createAnalyser(); this.ear.fftSize = 256
      this.gain.connect(this.ear); this.ear.connect(this.ctx.destination)
    }
    void this.ctx.resume()
    return this.ctx
  }
  load(pcm: Float32Array) {
    const ctx = this.wake()
    this.stop()
    this.buffer = ctx.createBuffer(1, pcm.length, RATE)
    this.buffer.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0)
    clock.t = 0
  }
  get duration() { return this.buffer?.duration ?? 0 }
  play(from = clock.t) {
    if (!this.buffer) return
    const ctx = this.wake()
    this.halt()
    if (from >= this.duration - 0.05) from = 0
    this.node = ctx.createBufferSource(); this.node.buffer = this.buffer; this.node.connect(this.gain)
    this.gain.gain.cancelScheduledValues(0); this.gain.gain.setTargetAtTime(1, ctx.currentTime, 0.05)
    this.node.start(0, from); this.startedAt = ctx.currentTime - from; clock.t = from
    useApp.getState().set({ playing: true })
  }
  private halt() { if (this.node) { this.node.onended = null; try { this.node.stop() } catch { /* already stopped */ } this.node.disconnect(); this.node = null } }
  pause() { this.halt(); useApp.getState().set({ playing: false }) }
  stop() { this.pause(); this.stopClip(); this.liveClock = null; clock.t = 0 }
  seek(t: number) { const at = Math.max(0, Math.min(this.duration, t)); if (useApp.getState().playing) this.play(at); else clock.t = at }
  /** Plays a single call on its own, with the main recording paused. */
  playClip(from: number, seconds: number, onEnd: () => void) {
    if (!this.buffer) return
    const ctx = this.wake()
    this.pause(); this.stopClip()
    const node = ctx.createBufferSource(), g = ctx.createGain()
    node.buffer = this.buffer; node.connect(g); g.connect(ctx.destination)
    const n = ctx.currentTime
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(1, n + 0.08); g.gain.setValueAtTime(1, n + seconds - 0.2); g.gain.linearRampToValueAtTime(0, n + seconds)
    node.onended = onEnd; node.start(0, from, seconds); this.clip = node
  }
  stopClip() { if (this.clip) { try { this.clip.stop() } catch { /* already stopped */ } this.clip = null } }
  tick(dt: number) {
    if (this.liveClock) { clock.t += (Math.max(clock.t, this.liveClock()) - clock.t) * Math.min(1, dt * 4); return }
    if (!this.node || !this.ctx) { clock.energy *= 0.95; return }
    clock.t = Math.min(this.duration, Math.max(0, this.ctx.currentTime - this.startedAt))
    this.ear.getByteFrequencyData(this.bins)
    let sum = 0
    for (const b of this.bins) sum += b
    clock.energy = sum / this.bins.length / 128
    if (clock.t >= this.duration - 0.03) this.pause()
  }
}
export const player = new Player()
if (import.meta.env.DEV) Object.assign(window, { hearwood: { player, clock } })
