import cal from '../data/calibration.json'
import type { FromWorker, ToWorker } from '../worker/listen.worker'
import { clock, useApp } from '../state'
import { toCalls, toRelief, toSaws } from './calls'
import { clockText } from './facts'
import { player } from './player'
import { labelsUrl, modelUrl, regions, type RegionId } from './regions'
import { isAnimal } from './species'
import { HOP, RATE, SPEC_COLS_PER_SECOND, WINDOW, type Analysis, type WindowResult } from './types'

export const LONGEST = 600
export const LIVE_LONGEST = 300
/** The live forest runs this far behind the microphone, so that a tree can sprout on time. */
export const LIVE_LAG = 9.5

export interface Sample { id: string; title: string; line: string }
export const samples: Sample[] = [
  { id: 'dawn', title: 'Amazon dawn', line: '' },
  { id: 'saw', title: 'The same dawn, with a chainsaw', line: '' },
]

const app = () => useApp.getState()
let worker: Worker | null = null
let labels: string[] = []
let ready: Promise<void> | null = null
let job = 0
const wakingNote = 'The first visit can take up to a minute. Later ones are much quicker.'
let onWindow: ((w: WindowResult, progress: number) => void) | null = null
let onDone: ((ms: number) => void) | null = null
let onFail: ((e: Error) => void) | null = null

const send = (m: ToWorker, transfer: Transferable[] = []) => worker!.postMessage(m, transfer)

function wakeListener(region: RegionId = 'amazonia') {
  if (ready) return ready
  worker = new Worker(new URL('../worker/listen.worker.ts', import.meta.url), { type: 'module' })
  const model = new Promise<void>((ok, fail) => {
    worker!.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.type === 'download') app().set({ work: { step: 'Fetching the listening model', done: data.total ? data.loaded / data.total : 0, detail: `${Math.round(data.loaded / 1e6)} of ${regions[region].mb} MB. This happens once, then it stays in your browser.` } })
      if (data.type === 'waking') app().set({ work: { step: 'Waking the listening model', done: 0, detail: wakingNote } })
      if (data.type === 'ready') { app().set({ engine: data.engine }); ok() }
      if (data.type === 'window' && data.job === job) onWindow?.(data.window, data.progress)
      if (data.type === 'done' && data.job === job) onDone?.(data.ms)
      if (data.type === 'error') { const e = new Error(data.message); if (data.job === undefined) fail(e); else if (data.job === job) onFail?.(e) }
    }
    worker!.onerror = (e) => fail(new Error(e.message || 'The listening model could not start in this browser.'))
  })
  send({ type: 'load', url: modelUrl(region) })
  const names = fetch(labelsUrl(region)).then((r) => { if (!r.ok) throw new Error('The species list could not be downloaded.'); return r.text() })
    .then((t) => { labels = t.split('\n').map((l) => l.trim()).filter(Boolean) })
  ready = Promise.all([model, names]).then(() => undefined)
  ready.catch(() => { worker?.terminate(); worker = null; ready = null })
  return ready
}

function assemble(title: string, duration: number, windows: WindowResult[], extra: Partial<Analysis> = {}): Analysis {
  const cols = Math.max(1, Math.round(duration * SPEC_COLS_PER_SECOND)), relief = toRelief(windows, cols)
  return { title, duration, relief, cols, calls: toCalls(windows, labels, isAnimal, cal, relief, cols).filter((c) => c.t0 < duration), saws: toSaws(windows, cal.sawThreshold), ...extra }
}

/** Starts fetching the model while the visitor is still choosing a file. A failure here is reported when it is needed. */
export const prepare = () => { wakeListener().catch(() => {}) }

function trouble(e: unknown) {
  const text = e instanceof Error ? e.message : String(e)
  app().set({ phase: 'start', live: false, problem: text })
}

async function decode(bytes: ArrayBuffer) {
  try { return (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes)) }
  catch { throw new Error('This file could not be read as audio. Try a WAV, MP3, M4A, FLAC or OGG recording.') }
}
function mono(b: AudioBuffer) {
  const out = new Float32Array(Math.min(b.length, LONGEST * RATE))
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < out.length; i++) out[i] += d[i] / b.numberOfChannels }
  return out
}

const unpack = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

/** Samples were analysed ahead of time by this same app (scripts/samples.mjs), so they open at once. */
export async function openSample(id: string) {
  player.wake(); leave(false)
  app().set({ phase: 'working', problem: null, work: { step: 'Opening the recording', done: 0.4, detail: '' } })
  try {
    const [meta, sound] = await Promise.all([
      fetch(`/samples/${id}.json`).then((r) => { if (!r.ok) throw new Error('The sample could not be loaded. Check your connection and try again.'); return r.json() }),
      fetch(`/samples/${id}.mp3`).then((r) => r.arrayBuffer()),
    ])
    player.load(mono(await decode(sound)))
    app().grow({ ...meta, relief: unpack(meta.relief) })
    app().set({ phase: 'forest' }); player.play(0)
  } catch (e) { trouble(e) }
}

export async function listenTo(pcm: Float32Array, title: string, extra: Partial<Analysis> = {}): Promise<Analysis> {
  app().set({ work: { step: 'Waking the listening model', done: 0, detail: wakingNote } })
  await wakeListener()
  const mine = ++job, windows: WindowResult[] = [], seconds = pcm.length / RATE
  app().set({ work: { step: 'Listening', done: 0, detail: '' } })
  return new Promise((ok, fail) => {
    onWindow = (w, done) => {
      windows.push(w)
      app().set({ work: { step: 'Listening', done, detail: `${clockText(done * seconds)} of ${clockText(seconds)}` } })
    }
    onDone = () => ok(assemble(title, pcm.length / RATE, windows, extra)); onFail = fail
    const copy = pcm.slice()
    send({ type: 'file', job: mine, pcm: copy }, [copy.buffer])
  })
}

export async function openFile(file: File) {
  player.wake(); leave(false)
  app().set({ phase: 'working', problem: null, work: { step: 'Reading the recording', done: 0, detail: '' } })
  try {
    const sound = await decode(await file.arrayBuffer()), pcm = mono(sound)
    if (sound.duration < 3) throw new Error('This recording is shorter than 3 seconds. Pick a longer one.')
    const a = await listenTo(pcm, file.name.replace(/\.[^.]+$/, ''), sound.duration > LONGEST ? { note: `Only the first ${LONGEST / 60} minutes were used.` } : {})
    player.load(pcm); app().grow(a); app().set({ phase: 'forest' }); player.play(0)
  } catch (e) { trouble(e) }
}

let mic: { stop: () => void } | null = null
export async function listenLive() {
  const ctx = player.wake(); leave(false)
  app().set({ phase: 'working', problem: null, work: { step: 'Waiting for your microphone', done: 0, detail: '' } })
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      .catch(() => { throw new Error('Hearwood cannot hear the microphone. Allow it in your browser, then try again.') })
    mic = { stop: () => stream.getTracks().forEach((t) => t.stop()) }
    await wakeListener()
    const mine = ++job, windows: WindowResult[] = []
    // A second context at the model's own rate does the resampling for us.
    const ear = new AudioContext({ sampleRate: RATE })
    await ear.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('tap',class extends AudioWorkletProcessor{process(i){if(i[0][0])this.port.postMessage(i[0][0].slice());return true}})`], { type: 'text/javascript' })))
    const tap = new AudioWorkletNode(ear, 'tap', { numberOfOutputs: 0 })
    ear.createMediaStreamSource(stream).connect(tap)
    const all = new Float32Array(LIVE_LONGEST * RATE)
    let n = 0, next = 0
    tap.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      if (n + data.length > all.length) return void stopLive()
      all.set(data, n); n += data.length
      if (n >= (next + WINDOW) * RATE) { const pcm = all.slice(next * RATE, (next + WINDOW) * RATE); send({ type: 'live', job: mine, pcm, t: next }, [pcm.buffer]); next += HOP }
    }
    mic = { stop: () => { stream.getTracks().forEach((t) => t.stop()); void ear.close(); player.load(all.slice(0, Math.max(RATE, n))) } }
    onFail = trouble
    onWindow = (w) => { windows.push(w); app().grow(assemble('Your microphone', w.t + WINDOW, windows)) }
    void ctx
    clock.t = 0
    app().grow(assemble('Your microphone', 60, []))
    player.liveClock = () => Math.max(0, n / RATE - LIVE_LAG)
    app().set({ phase: 'forest', live: true, playing: false })
  } catch (e) { mic?.stop(); mic = null; trouble(e) }
}

/** Ends live listening and keeps the forest, now playable like any recording. */
export function stopLive() {
  if (!mic) return
  const m = mic, at = clock.t
  mic = null; m.stop(); job++
  clock.t = at
  app().set({ live: false })
}

export function leave(toStart = true) {
  if (mic) { const m = mic; mic = null; m.stop() }
  job++; if (worker) send({ type: 'cancel' })
  player.stop()
  app().set({ live: false, picked: null, panel: 'none', world: null, ...(toStart ? { phase: 'start' as const, problem: null } : {}) })
}
