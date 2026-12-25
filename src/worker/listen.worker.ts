/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/webgpu'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import sawHead from '../data/saw-head.json'
import { HOP, RATE, SPEC_BANDS, SPEC_COLS_PER_SECOND, WINDOW, type WindowResult } from '../lib/types'

ort.env.wasm.wasmPaths = { wasm: wasmUrl }
ort.env.logLevel = 'error'

export type ToWorker =
  | { type: 'load'; url: string }
  | { type: 'file'; job: number; pcm: Float32Array }
  | { type: 'live'; job: number; pcm: Float32Array; t: number }
  | { type: 'cancel' }
export type FromWorker =
  | { type: 'download'; loaded: number; total: number }
  | { type: 'waking' }
  | { type: 'ready'; engine: string }
  | { type: 'window'; job: number; window: WindowResult; progress: number }
  | { type: 'done'; job: number; ms: number }
  | { type: 'error'; job?: number; message: string }

const post = (m: FromWorker, transfer: Transferable[] = []) => self.postMessage(m, transfer)
let session: ort.InferenceSession | null = null
let loadedUrl = ''
let currentJob = -1

async function fetchModel(url: string) {
  const cache = 'caches' in self ? await caches.open('hearwood-models').catch(() => null) : null
  const hit = await cache?.match(url)
  if (hit) return new Uint8Array(await hit.arrayBuffer())
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`The listening model could not be downloaded (${res.status}).`)
  const total = Number(res.headers.get('content-length')) || 0
  // Written straight into one buffer when the size is known, so that the model is never in memory twice.
  let all = new Uint8Array(total || 1 << 26), loaded = 0, told = 0
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read()
    if (done) break
    if (loaded + value.length > all.length) { const more = new Uint8Array(Math.max(all.length * 2, loaded + value.length)); more.set(all.subarray(0, loaded)); all = more }
    all.set(value, loaded); loaded += value.length
    if (loaded - told > 1e6) { told = loaded; post({ type: 'download', loaded, total }) }
  }
  return all.subarray(0, loaded)
}

/** Keeps the model for the next visit. Nobody waits for this: it runs beside the listening. */
async function keepModel(url: string, bytes: Uint8Array) {
  try {
    const cache = await caches.open('hearwood-models')
    if (!(await cache.match(url))) await cache.put(url, new Response(bytes as Uint8Array<ArrayBuffer>))
  } catch { /* Private windows and full disks: the model is simply fetched again next time. */ }
}

async function load(url: string) {
  if (session && loadedUrl === url) return post({ type: 'ready', engine: 'cached' })
  // Compiling the runtime takes a first visitor many seconds, so it runs while the model downloads. The browser
  // reuses the compiled code for the session below as long as something still holds on to it.
  const runtime = WebAssembly.compileStreaming(fetch(wasmUrl)).catch(() => null)
  const bytes = await fetchModel(url)
  post({ type: 'waking' })
  await session?.release()
  session = null
  const engines = 'gpu' in navigator ? ['webgpu', 'wasm'] : ['wasm']
  for (const engine of engines) {
    try {
      const s = await ort.InferenceSession.create(bytes, { executionProviders: [engine] })
      await s.run({ inputs: new ort.Tensor('float32', new Float32Array(RATE * WINDOW), [1, RATE * WINDOW]) })
      session = s; loadedUrl = url
      post({ type: 'ready', engine })
      await runtime
      return void keepModel(url, bytes)
    } catch (e) { if (engine === engines.at(-1)) throw e }
  }
}

function sawScore(embedding: Float32Array) {
  const { w, b, mean, scale } = sawHead as { w: number[]; b: number; mean: number[]; scale: number[] }
  let z = b
  for (let i = 0; i < w.length; i++) z += w[i] * ((embedding[i] - mean[i]) / scale[i])
  return 1 / (1 + Math.exp(-z))
}

async function listen(clip: Float32Array, t: number): Promise<WindowResult> {
  const out = await session!.run({ inputs: new ort.Tensor('float32', clip, [1, RATE * WINDOW]) })
  const label = out.label.data as Float32Array
  const top: [number, number][] = []
  for (let i = 0; i < label.length; i++) {
    if (top.length < 12) { top.push([i, label[i]]); top.sort((a, b) => b[1] - a[1]) }
    else if (label[i] > top[11][1]) { top[11] = [i, label[i]]; top.sort((a, b) => b[1] - a[1]) }
  }
  // The model's own spectrogram is 500 frames by 128 bands; average it down for the ground.
  const full = out.spectrogram.data as Float32Array
  const cols = SPEC_COLS_PER_SECOND * WINDOW, spec = new Float32Array(cols * SPEC_BANDS)
  for (let x = 0; x < cols; x++) {
    const f0 = Math.floor((x * 500) / cols), f1 = Math.floor(((x + 1) * 500) / cols)
    for (let y = 0; y < SPEC_BANDS; y++) {
      let peak = -Infinity
      for (let f = f0; f < f1; f++) peak = Math.max(peak, full[f * 128 + y * 2], full[f * 128 + y * 2 + 1])
      spec[y * cols + x] = peak
    }
  }
  const saw = sawScore(out.embedding.data as Float32Array)
  for (const k in out) out[k].dispose()
  return { t, top, saw, spec }
}

async function answer({ data }: MessageEvent<ToWorker>) {
  const job = 'job' in data ? data.job : undefined
  try {
    if (data.type === 'load') await load(data.url)
    if (data.type === 'cancel') currentJob = -1
    if (data.type === 'live') {
      const window = await listen(data.pcm, data.t)
      post({ type: 'window', job: data.job, window, progress: 1 }, [window.spec.buffer])
    }
    if (data.type === 'file') {
      currentJob = data.job
      const started = performance.now(), n = RATE * WINDOW
      const seconds = data.pcm.length / RATE
      const count = Math.max(1, Math.ceil((seconds - WINDOW) / HOP) + 1)
      for (let i = 0; i < count && currentJob === data.job; i++) {
        const clip = new Float32Array(n)
        clip.set(data.pcm.subarray(i * HOP * RATE, i * HOP * RATE + n))
        const window = await listen(clip, i * HOP)
        post({ type: 'window', job: data.job, window, progress: (i + 1) / count }, [window.spec.buffer])
        await new Promise((r) => setTimeout(r))
      }
      if (currentJob === data.job) post({ type: 'done', job: data.job, ms: performance.now() - started })
    }
  } catch (e) { post({ type: 'error', job, message: e instanceof Error ? e.message : String(e) }) }
}

// ONNX Runtime starts its threads by running this same file again under another name. In those copies its own
// message handler must stay in place, or the session waits for ever. This only shows up in the bundled build.
if (!self.name.startsWith('em-pthread')) self.onmessage = answer
