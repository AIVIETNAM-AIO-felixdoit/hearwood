import { useEffect, useMemo, useRef } from 'react'
import { clock, useApp } from '../state'
import { BAND_HIGH, BAND_LOW } from '../lib/types'
import { inkOf, speciesOf } from '../lib/species'
import { clockText } from '../lib/facts'
import { player } from '../lib/player'
import { leave, stopLive } from '../lib/session'

/** The recording as a strip. Every dot is a call; drag anywhere to move through the forest. */
export function Strip() {
  const { world, playing, live, panel, set } = useApp()
  const canvas = useRef<HTMLCanvasElement>(null), head = useRef<HTMLDivElement>(null), time = useRef<HTMLSpanElement>(null), count = useRef<HTMLSpanElement>(null), slider = useRef<HTMLDivElement>(null)
  const a = world!.analysis
  const total = useMemo(() => new Set(a.calls.map((c) => c.sci)).size, [a])
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!
    const paint = () => {
      const w = (c.width = c.clientWidth * devicePixelRatio), h = (c.height = c.clientHeight * devicePixelRatio)
      const rows = BAND_HIGH - BAND_LOW + 1, pic = new ImageData(a.cols, rows)
      for (let y = 0; y < rows; y++) for (let x = 0; x < a.cols; x++) pic.data.set([18, 54, 46, a.relief[(y + BAND_LOW) * a.cols + x] * 0.8], ((rows - 1 - y) * a.cols + x) * 4)
      const off = new OffscreenCanvas(a.cols, rows); off.getContext('2d')!.putImageData(pic, 0, 0)
      g.clearRect(0, 0, w, h)
      g.fillStyle = 'rgba(196,43,54,.2)'; for (const [x, y] of a.saws) g.fillRect((x / a.duration) * w, 0, ((y - x) / a.duration) * w, h)
      g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, w, h)
      for (const call of a.calls) {
        g.beginPath(); g.arc((call.t0 / a.duration) * w, h - (0.08 + call.freq * 0.84) * h, 4 * devicePixelRatio, 0, 7)
        g.fillStyle = inkOf(speciesOf(call.sci)); g.fill(); g.lineWidth = 1.2 * devicePixelRatio; g.strokeStyle = '#f4faf6'; g.stroke()
      }
    }
    paint(); const r = new ResizeObserver(paint); r.observe(c); return () => r.disconnect()
  }, [a])
  useEffect(() => {
    let frame = 0
    const step = () => {
      frame = requestAnimationFrame(step)
      if (head.current) head.current.style.left = `${Math.min(100, (clock.t / a.duration) * 100)}%`
      if (time.current) time.current.textContent = clockText(clock.t)
      if (count.current) count.current.textContent = String(new Set(a.calls.filter((c) => c.t0 <= clock.t).map((c) => c.sci)).size)
      slider.current?.setAttribute('aria-valuenow', String(Math.round(clock.t)))
    }
    step(); return () => cancelAnimationFrame(frame)
  }, [a])
  const jump = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); player.seek(((e.clientX - b.left) / b.width) * a.duration) }
  const tab = (id: 'species' | 'report', label: React.ReactNode) =>
    <button onClick={() => set({ panel: panel === id ? 'none' : id, picked: null })} aria-expanded={panel === id} className={`rounded-full px-3 py-1.5 text-[17px] font-medium transition-colors sm:px-4 sm:py-2 ${panel === id ? 'bg-pine text-mist' : 'hover:bg-veil'}`}>{label}</button>
  return (
    <section aria-label="Recording" className="leaf-panel rise absolute inset-x-0 bottom-0 px-4 pb-3 pt-2 sm:px-6">
      <div className="mb-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 sm:gap-x-3">
        {live
          ? <button onClick={stopLive} className="rounded-full bg-macaw px-5 py-2 text-[17px] font-semibold text-white">Stop listening</button>
          : <button onClick={() => (playing ? player.pause() : player.play())} aria-label={playing ? 'Pause' : 'Play'} className="grid size-11 place-items-center rounded-full bg-pine text-mist hover:bg-[#0b2720]">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden>{playing ? <path d="M3 1h4v16H3zM11 1h4v16h-4z" /> : <path d="M4 1l13 8L4 17z" />}</svg>
            </button>}
        <span ref={time} className="w-12 text-[17px] tabular-nums" />
        <p className="mr-auto truncate pl-2 max-sm:w-[55%] sm:pl-0 text-[17px] font-semibold">{live ? 'Listening through your microphone' : a.title}{a.note && <span className="ml-3 font-normal text-bark max-md:hidden">{a.note}</span>}</p>
        {tab('species', <><span ref={count} className="tabular-nums" />{live ? '' : ` of ${total}`} species</>)}
        {!live && tab('report', 'Field report')}
        <button onClick={() => leave()} className="rounded-full px-3 py-1.5 text-[17px] font-medium hover:bg-veil sm:px-4 sm:py-2">Start over</button>
      </div>
      <div ref={slider} role="slider" tabIndex={0} aria-label="Position in the recording" aria-valuemin={0} aria-valuemax={Math.round(a.duration)}
        onKeyDown={(e) => { const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (d && !live) player.seek(clock.t + d) }}
        onPointerDown={(e) => { if (live) return; e.currentTarget.setPointerCapture(e.pointerId); jump(e) }} onPointerMove={(e) => { if (e.buttons && !live) jump(e) }}
        className="relative h-14 cursor-pointer touch-none rounded-md bg-veil">
        <canvas ref={canvas} className="absolute inset-0 size-full" />
        <div ref={head} className="pointer-events-none absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded-full bg-macaw" />
      </div>
    </section>
  )
}
