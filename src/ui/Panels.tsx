import { useEffect, useMemo, useRef, useState } from 'react'
import { clock, useApp } from '../state'
import { clockText, factsOf } from '../lib/facts'
import { inkOf, kindName, speciesOf } from '../lib/species'
import { player } from '../lib/player'
import { SPEC_BANDS, SPEC_COLS_PER_SECOND } from '../lib/types'

const frame = 'leaf-panel slide scroll absolute right-0 top-0 bottom-36 w-full overflow-y-auto p-6 sm:right-4 sm:top-4 sm:bottom-36 sm:w-[25rem] sm:rounded-xl'
const percent = (p: number) => `${Math.round(p * 100)}%`
function Close() { return <button aria-label="Close" onClick={() => { player.stopClip(); useApp.getState().set({ panel: 'none', picked: null }) }} className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-full hover:bg-veil"><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M2 2l12 12M14 2L2 14" /></svg></button> }

export function Card({ id }: { id: number }) {
  const a = useApp((s) => s.world!.analysis), call = a.calls[id], canvas = useRef<HTMLCanvasElement>(null), [on, setOn] = useState(false)
  const from = Math.max(0, Math.min(call.t0 - 1.5, a.duration - 5)), s = speciesOf(call.sci), others = a.calls.filter((c) => c.sci === call.sci)
  useEffect(() => {
    const g = canvas.current!.getContext('2d')!, c0 = Math.round(from * SPEC_COLS_PER_SECOND), n = 5 * SPEC_COLS_PER_SECOND, pic = new ImageData(n, SPEC_BANDS)
    for (let y = 0; y < SPEC_BANDS; y++) for (let x = 0; x < n; x++) pic.data.set([18, 54, 46, a.relief[y * a.cols + c0 + x] ?? 0], ((SPEC_BANDS - 1 - y) * n + x) * 4)
    g.canvas.width = n; g.canvas.height = SPEC_BANDS; g.putImageData(pic, 0, 0)
    setOn(false); return () => player.stopClip()
  }, [a, from])
  const live = useApp((x) => x.live)
  return (
    <aside className={frame} aria-label={s.common}>
      <div className="flex items-start justify-between gap-3"><h2 className="font-plate text-3xl font-semibold leading-tight">{s.common}</h2><Close /></div>
      <p className="font-plate mt-1 text-lg italic text-bark">{call.sci}</p>
      <div className="relative mt-5 overflow-hidden rounded-md bg-veil">
        <canvas ref={canvas} className="block h-32 w-full" />
        <span className="absolute top-0 h-full w-1" style={{ left: `${((call.t0 - from) / 5) * 100}%`, background: inkOf(s) }} />
      </div>
      {!live && <button onClick={() => { if (on) { player.stopClip(); setOn(false) } else { setOn(true); player.playClip(from, 5, () => setOn(false)) } }} className="mt-4 w-full rounded-full bg-pine py-3 text-lg font-semibold text-mist hover:bg-[#0b2720]">{on ? 'Stop' : 'Hear this call'}</button>}
      <p className="mt-5 text-[17px] leading-snug">Hearwood is <strong>{percent(call.p)}</strong> sure of this one, heard at {clockText(call.t0)}. {call.p < 0.7 ? 'Treat it as a lead to check by ear, not a record.' : 'It can still be wrong, so check by ear before you log it.'}</p>
      {others.length > 1 && !live && <div className="mt-5"><h3 className="font-semibold">Also heard at</h3><div className="mt-2 flex flex-wrap gap-2">{others.filter((c) => c.id !== id).slice(0, 14).map((c) => <button key={c.id} onClick={() => { player.stopClip(); player.seek(Math.max(0, c.t0 - 1)); useApp.getState().set({ picked: c.id }) }} className="rounded-full bg-veil px-3 py-1.5 tabular-nums hover:bg-white">{clockText(c.t0)}</button>)}</div></div>}
      <a className="mt-6 inline-block text-[17px] underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.inaturalist.org/search?q=${encodeURIComponent(call.sci)}`}>See photos on iNaturalist</a>
    </aside>
  )
}

export function SpeciesList() {
  const a = useApp((s) => s.world!.analysis), f = useMemo(() => factsOf(a), [a])
  const groups = useMemo(() => { const m = new Map<string, typeof f.species>(); for (const s of f.species) m.set(s.group, [...(m.get(s.group) ?? []), s]); return [...m] }, [f])
  const go = (sci: string) => { const c = a.calls.filter((x) => x.sci === sci).sort((x, y) => y.p - x.p)[0]; if (!useApp.getState().live) { player.seek(Math.max(0, c.t0 - 1)) } useApp.getState().set({ picked: c.id }) }
  return (
    <aside className={frame} aria-label="Species heard">
      <div className="flex items-start justify-between"><h2 className="text-3xl font-semibold tracking-tight">Species heard</h2><Close /></div>
      {!groups.length && <p className="mt-4 text-[17px]">Nothing recognised yet. Calls close to the microphone work best.</p>}
      {groups.map(([g, list]) => (
        <section key={g} className="mt-6"><h3 className="font-semibold text-bark">{g}</h3>
          <ul className="mt-1">{list.map((s) => (
            <li key={s.sci}><button onClick={() => go(s.sci)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-veil">
              <i className="size-3.5 shrink-0 rounded-full" style={{ background: inkOf(speciesOf(s.sci)) }} />
              <span className="min-w-0 flex-1"><span className="block truncate text-[17px] font-medium">{s.common}</span><span className="font-plate block truncate italic text-bark">{s.sci}</span></span>
              <span className="text-right tabular-nums">{s.calls} {s.calls === 1 ? 'call' : 'calls'}<span className="block text-bark">{percent(s.best)}</span></span>
            </button></li>))}</ul></section>))}
    </aside>
  )
}

export function Report() {
  const a = useApp((s) => s.world!.analysis), f = useMemo(() => factsOf(a), [a])
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), [ask, setAsk] = useState('')
  const write = async (question = '') => {
    setBusy(true); setBad(''); setText('')
    try {
      const r = await fetch('/api/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ facts: f, question }) })
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? 'The report writer did not answer. Try again in a minute.')
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
      for (;;) { const { done, value } = await reader.read(); if (done) break; setText((t) => t + value) }
    } catch (e) { setBad(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  const most = Math.max(1, ...f.stretches.map((s) => s.calls))
  const save = () => {
    const rows = ['start_s,end_s,scientific_name,common_name,confidence', ...a.calls.map((c) => `${c.t0.toFixed(1)},${c.t1.toFixed(1)},${c.sci},"${speciesOf(c.sci).common}",${c.p.toFixed(2)}`)]
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' })); l.download = `${a.title} calls.csv`; l.click(); URL.revokeObjectURL(l.href)
  }
  return (
    <aside className={frame} aria-label="Field report">
      <div className="flex items-start justify-between"><h2 className="text-3xl font-semibold tracking-tight">Field report</h2><Close /></div>
      <p className="mt-3 text-[17px] leading-snug">{f.calls} calls from {f.species.length} species in {clockText(f.seconds)}. {f.chainsaw.length ? <strong className="text-macaw">Chainsaw heard from {clockText(f.chainsaw[0][0])}.</strong> : 'No chainsaw heard.'}</p>
      <h3 className="mt-6 font-semibold">Calls over time</h3>
      <div className="mt-2 flex h-28 items-end gap-1.5">{f.stretches.map((s) => { const saw = a.saws.some(([x, y]) => x < s.to && y > s.from); return (
        <button key={s.from} onClick={() => player.seek(s.from)} aria-label={`${clockText(s.from)}: ${s.calls} calls, ${s.species} species`} className="flex h-full flex-1 flex-col justify-end text-center tabular-nums hover:opacity-80">
          <span>{s.calls}</span><span className="rounded-t" style={{ height: `${(s.calls / most) * 68}%`, minHeight: 3, background: saw ? 'var(--color-macaw)' : 'var(--color-pine)' }} /><span className="mt-1 text-bark">{clockText(s.from)}</span>
        </button>) })}</div>
      {f.chainsaw.length > 0 && <p className="mt-1 text-bark">Red bars overlap the chainsaw.</p>}
      <div className="mt-6">
        {!text && !busy && <button onClick={() => void write()} disabled={!f.calls} className="w-full rounded-full bg-pine py-3 text-lg font-semibold text-mist hover:bg-[#0b2720] disabled:opacity-50">Write the report</button>}
        {busy && !text && <p role="status" className="text-[17px]">Writing from the calls above</p>}
        {bad && <p role="alert" className="mt-3 text-[17px] text-macaw">{bad}</p>}
        {text && <div className="font-plate space-y-3 text-[17px] leading-relaxed" aria-live="polite">{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.replace(/[*#]/g, '')}</p>)}</div>}
      </div>
      {f.calls > 0 && <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (ask.trim()) void write(ask.trim()) }}>
        <label htmlFor="ask" className="font-semibold">Ask about this recording</label>
        <div className="mt-2 flex gap-2"><input id="ask" value={ask} maxLength={300} onChange={(e) => setAsk(e.target.value)} placeholder="Which of these need old forest?" className="min-w-0 flex-1 rounded-full bg-white px-4 py-2.5 text-[17px] placeholder:text-bark" /><button disabled={busy} className="rounded-full bg-pine px-5 font-semibold text-mist disabled:opacity-50">Ask</button></div>
      </form>}
      <button onClick={save} className="mt-6 text-[17px] underline underline-offset-4">Save all calls as CSV</button>
      {a.credit && <p className="mt-6 text-bark">{a.credit}</p>}
      <span hidden>{clock.t}</span>
    </aside>
  )
}
export { kindName }
