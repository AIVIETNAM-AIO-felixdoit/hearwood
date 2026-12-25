import { BAND_HIGH, BAND_LOW, HOP, SPEC_BANDS, SPEC_COLS_PER_SECOND, WINDOW, type Call, type WindowResult } from './types'

/** Turns raw model scores into honest odds. Fitted by scripts/training/cal.py and cv.py against expert labels. */
export interface Calibration { score: number; support: number; bias: number; threshold: number; sawThreshold: number }

export const probability = (score: number, support: number, c: Calibration) => 1 / (1 + Math.exp(-(c.score * score + c.support * support + c.bias)))

/**
 * An animal that calls repeatedly is likelier to be real than one that appears once.
 * Support is the second best score for the same species within 90 s, taken from windows that do not overlap this one.
 */
const NEARBY = 90 / HOP
export function supportFor(windows: WindowResult[], at: number, index: number) {
  let first = 0, second = 0
  for (let i = Math.max(at % 2, at - NEARBY); i <= Math.min(windows.length - 1, at + NEARBY); i++) {
    if (i === at || (i - at) % 2) continue
    const s = windows[i].top.find(([k]) => k === index)?.[1] ?? 0
    if (s > first) { second = first; first = s } else if (s > second) second = s
  }
  return second
}

/** A new tree is planted at most this often while one animal keeps singing. */
const REPLANT = 6

/**
 * Close relatives sound alike, and the model often names two of them at once. Within 30 s, only the surest
 * species of a genus is kept. On labelled recordings this lifted precision from 59% to 67%.
 */
const RIVALS = 30 / HOP
export function settleRivals(found: { at: number; index: number; genus: string; p: number }[]) {
  const by = new Map<string, typeof found>()
  for (const f of found) by.set(f.genus, [...(by.get(f.genus) ?? []), f])
  return found.filter((f) => !by.get(f.genus)!.some((o) => o.index !== f.index && Math.abs(o.at - f.at) <= RIVALS && o.p > f.p))
}

/** Joins neighbouring windows in which the same species was heard into calls. */
export function toCalls(
  windows: WindowResult[], labels: string[], isSpecies: (label: string) => boolean,
  cal: Calibration, relief: Uint8Array, cols: number,
): Call[] {
  const open = new Map<string, Call>()
  const done: Call[] = []
  const found = windows.flatMap((w, at) => w.top.filter(([index]) => isSpecies(labels[index])).map(([index, score]) =>
    ({ at, index, genus: labels[index].split(' ')[0], p: probability(score, supportFor(windows, at, index), cal) })).filter((f) => f.p >= cal.threshold))
  for (const { at, index, p } of settleRivals(found)) {
    const w = windows[at], sci = labels[index]
    const current = open.get(sci)
    if (current && w.t - current.t1 <= 0.01 && w.t - current.t0 < REPLANT) {
      current.t1 = w.t + WINDOW
      current.p = Math.max(current.p, p)
      continue
    }
    const t0 = current && w.t < current.t1 ? w.t + HOP : w.t
    const call: Call = { id: 0, sci, t0, t1: w.t + WINDOW, p, freq: 0.5 }
    open.set(sci, call)
    done.push(call)
  }
  for (const c of done) Object.assign(c, loudest(c, relief, cols))
  done.sort((x, y) => x.t0 - y.t0)
  done.forEach((c, i) => { c.id = i })
  return done
}

/** Finds where in time and pitch a call stands out most, nudged so that species do not stack up. */
function loudest(c: Call, relief: Uint8Array, cols: number) {
  const from = Math.max(0, Math.floor(c.t0 * SPEC_COLS_PER_SECOND))
  const to = Math.min(cols, Math.ceil(Math.min(c.t1, c.t0 + WINDOW) * SPEC_COLS_PER_SECOND))
  let best = -1, col = from, band = SPEC_BANDS / 2
  for (let x = from; x < to; x++) for (let y = BAND_LOW + 1; y < BAND_HIGH; y++) {
    const v = relief[y * cols + x]
    if (v > best) { best = v; col = x; band = y }
  }
  return { t0: Math.min(col / SPEC_COLS_PER_SECOND, c.t1 - 0.5), freq: (band - BAND_LOW) / (BAND_HIGH - BAND_LOW) }
}

/** Joins windows that sound like a chainsaw. One lone window is not enough. */
export function toSaws(windows: WindowResult[], threshold: number): [number, number][] {
  const spans: [number, number][] = []
  let start = -1, count = 0, last = 0
  const close = () => { if (count >= 2) spans.push([start, last + WINDOW]); start = -1; count = 0 }
  for (const w of windows) {
    if (w.saw >= threshold) { if (start < 0) start = w.t; count++; last = w.t } else if (start >= 0 && w.t - last > HOP * 2) close()
  }
  close()
  return spans
}

/** Turns raw spectrogram columns into relief: steady hum is flattened, new sounds stand up. */
export function toRelief(windows: WindowResult[], cols: number): Uint8Array {
  const raw = new Float32Array(cols * SPEC_BANDS)
  const per = SPEC_COLS_PER_SECOND * WINDOW
  for (const w of windows) {
    const x0 = Math.round(w.t * SPEC_COLS_PER_SECOND)
    for (let x = 0; x < per && x0 + x < cols; x++)
      for (let y = 0; y < SPEC_BANDS; y++) raw[y * cols + x0 + x] = w.spec[y * per + x]
  }
  const out = new Uint8Array(raw.length)
  const peaks: number[] = []
  const lifted = new Float32Array(raw.length)
  for (let y = 0; y < SPEC_BANDS; y++) {
    const row = raw.slice(y * cols, (y + 1) * cols)
    const median = Float32Array.from(row).sort()[row.length >> 1]
    for (let x = 0; x < cols; x++) {
      const v = Math.max(0, row[x] - median)
      lifted[y * cols + x] = v
      if (((x + y) & 7) === 0) peaks.push(v)
    }
  }
  peaks.sort((a, b) => a - b)
  const top = peaks[Math.floor(peaks.length * 0.985)] || 1
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, (lifted[i] / top) * 255)
  return out
}
