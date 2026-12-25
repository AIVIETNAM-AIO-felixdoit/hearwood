import { useEffect, useRef } from 'react'
import { useApp } from '../state'
import { inkOf, speciesOf } from '../lib/species'
import { singers } from '../scene/Birds'

const MOST = 5
/** Names float over whichever animals are singing right now. */
export function Names() {
  const world = useApp((s) => s.world), box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!world || !box.current) return
    const root = box.current, tags = new Map<string, HTMLButtonElement>()
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      const seen = [...singers].filter(([, s]) => !s.behind).sort((a, b) => b[1].call - a[1].call).slice(0, MOST)
      const live = new Set(seen.map(([k]) => k)), taken: { x: number; y: number }[] = []
      for (const [k, el] of tags) if (!live.has(k)) { el.remove(); tags.delete(k) }
      for (const [sci, s] of seen) {
        let el = tags.get(sci)
        if (!el) {
          const sp = speciesOf(sci)
          el = document.createElement('button'); el.className = 'pointer-events-auto absolute left-0 top-0 whitespace-nowrap rounded-full bg-mist/95 py-1.5 pl-2.5 pr-4 text-left leading-tight text-pine will-change-transform'
          const dot = document.createElement('i'); dot.className = 'mr-2 inline-block size-3 rounded-full'; dot.style.background = inkOf(sp)
          const name = document.createElement('span'); name.className = 'text-[17px] font-semibold'; name.textContent = sp.common
          el.append(dot, name); el.onclick = () => useApp.getState().set({ picked: singers.get(sci)?.call ?? null })
          root.append(el); tags.set(sci, el)
        }
        let { x, y } = s
        for (const t of taken) if (Math.abs(t.x - x) < 210 && Math.abs(t.y - y) < 40) y = t.y - 42
        taken.push({ x, y })
        const w = el.offsetWidth; x = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2)); y = Math.max(8, Math.min(window.innerHeight - 170, y - 40))
        el.style.transform = `translate(${x}px,${y}px) scale(${0.7 + 0.3 * s.on})`; el.style.opacity = String(s.on)
      }
    }
    draw()
    return () => { cancelAnimationFrame(frame); tags.forEach((t) => t.remove()) }
  }, [world])
  return <div ref={box} className="pointer-events-none absolute inset-0 overflow-hidden" />
}
