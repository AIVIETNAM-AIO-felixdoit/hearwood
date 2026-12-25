export type Kind =
  | 'songbird' | 'antbird' | 'parrot' | 'toucan' | 'owl' | 'woodpecker' | 'dove' | 'raptor'
  | 'hummingbird' | 'trogon' | 'gamebird' | 'waterbird' | 'frog' | 'insect' | 'monkey' | 'mammal'

export interface Species { sci: string; common: string; kind: Kind }

/** One stretch of singing by one species. `freq` runs 0 (low) to 1 (high). */
export interface Call { id: number; sci: string; t0: number; t1: number; p: number; freq: number }

/** What the model said about one 5 s window. `top` holds [label index, raw score]. */
export interface WindowResult { t: number; top: [number, number][]; saw: number; spec: Float32Array }

export interface Analysis {
  title: string
  credit?: string
  note?: string
  duration: number
  calls: Call[]
  /** Spans in which a chainsaw was recognised, in seconds. */
  saws: [number, number][]
  /** Relief map, SPEC_COLS_PER_SECOND columns per second and SPEC_BANDS rows, 0..255. */
  relief: Uint8Array
  cols: number
}

export const WINDOW = 5
export const HOP = 2.5
export const RATE = 32000
export const SPEC_BANDS = 64
/** Animal voices sit in this part of the model's 64 pitch bands; the valley shows only these. */
export const BAND_LOW = 8
export const BAND_HIGH = 52
export const SPEC_COLS_PER_SECOND = 8
