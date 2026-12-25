import { lazy, Suspense, useEffect, useRef } from 'react'
import { useApp } from './state'
import { player } from './lib/player'
import { Start, Working } from './ui/Start'
import { Names } from './ui/Names'
import { Strip } from './ui/Strip'
import { Card, Report, SpeciesList } from './ui/Panels'
import { About } from './ui/About'

const Forest = lazy(() => import('./scene/Forest'))

export default function App() {
  const { phase, world, picked, panel, live } = useApp(), about = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const s = useApp.getState()
      if (s.phase !== 'forest' || (e.target as HTMLElement).matches('input,textarea,button')) return
      if (e.code === 'Space' && !s.live) { e.preventDefault(); if (s.playing) player.pause(); else player.play() }
      if (e.code === 'Escape') s.set({ picked: null, panel: 'none' })
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <>
      <Suspense fallback={null}><Forest /></Suspense>
      {phase === 'start' && <Start onAbout={() => about.current?.showModal()} />}
      {phase === 'working' && <Working />}
      {phase === 'forest' && world && <>
        <Names />
        {!world.analysis.calls.length && <div role="status" className="rise pointer-events-none absolute left-5 top-5 max-w-xl text-white sm:left-10 sm:top-10">
          <p className="text-3xl font-semibold tracking-tight sm:text-4xl">{live ? 'Listening. Nothing clear yet.' : 'Nothing here was clear enough to name.'}</p>
          <p className="mt-3 text-lg leading-snug">{live ? 'The forest runs a few seconds behind the microphone. Hold it close to the sound.' : 'Hearwood only plants what it is reasonably sure of, and it knows animals of the Amazon basin. Try a closer or cleaner recording.'}</p>
        </div>}
        {picked !== null && world.analysis.calls[picked] ? <Card key={picked} id={picked} /> : panel === 'species' ? <SpeciesList /> : panel === 'report' ? <Report /> : null}
        <Strip />
      </>}
      <About ref={about} />
    </>
  )
}
