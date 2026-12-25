import { useRef, useState } from 'react'
import { useApp } from '../state'
import { listenLive, openFile, openSample, prepare } from '../lib/session'

export function Start({ onAbout }: { onAbout: () => void }) {
  const input = useRef<HTMLInputElement>(null), problem = useApp((s) => s.problem), [over, setOver] = useState(false)
  const take = (f?: File) => { if (f) void openFile(f) }
  return (
    <main className={`absolute inset-0 flex flex-col justify-between overflow-y-auto p-5 sm:p-10 ${over ? 'ring-8 ring-inset ring-pollen' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]) }}>
      <header className="flex items-baseline justify-between text-white">
        <p className="text-2xl font-semibold tracking-tight">Hearwood</p>
        <button onClick={onAbout} className="text-lg underline decoration-white/50 underline-offset-4 hover:decoration-white">How it works</button>
      </header>
      <div className="mt-16 max-w-5xl">
        <h1 className="text-[clamp(2.7rem,8vw,6.6rem)] font-semibold leading-[.93] tracking-[-.035em] text-white [text-wrap:balance]">This forest is empty until something sings.</h1>
        <p className="mt-6 max-w-[36rem] text-lg leading-snug text-white sm:text-xl">Give Hearwood a recording from the wild. It works out which animals are calling, and grows a stand of trees for every call it hears.</p>
        {problem && <p role="alert" className="mt-6 max-w-xl rounded-md bg-white px-4 py-3 text-macaw">{problem}</p>}
        <div className="mt-8 flex flex-wrap items-stretch gap-3">
          <button onClick={() => void openSample('dawn')} className="rounded-full bg-pollen px-7 py-4 text-lg font-semibold text-pine transition-transform hover:scale-[1.03] active:scale-100">Play an Amazon dawn</button>
          <button onClick={() => void openSample('saw')} className="rounded-full bg-pine px-6 py-4 text-lg font-medium text-mist transition-colors hover:bg-[#0b2720]">Same dawn, with a chainsaw</button>
          <button onClick={() => { prepare(); input.current?.click() }} className="rounded-full bg-mist px-6 py-4 text-lg font-medium transition-colors hover:bg-white">Open a recording</button>
          <button onClick={() => void listenLive()} className="rounded-full bg-mist px-6 py-4 text-lg font-medium transition-colors hover:bg-white">Use the microphone</button>
          <input ref={input} type="file" accept="audio/*,.flac,.wav,.mp3,.m4a,.ogg" className="sr-only" tabIndex={-1} aria-label="Open a recording" onChange={(e) => { take(e.target.files?.[0]); e.target.value = '' }} />
        </div>
        <p className="mt-5 max-w-[36rem] text-white">Your own recordings are analysed on this device and never uploaded. The first one fetches a 133 MB model.</p>
      </div>
    </main>
  )
}

export function Working() {
  const { step, done, detail } = useApp((s) => s.work)
  return (
    <div className="absolute inset-0 flex items-end p-5 sm:p-10" role="status">
      <div className="w-full max-w-xl text-white">
        <p className="text-4xl font-semibold tracking-tight sm:text-5xl">{step}</p>
        <p className="mt-3 min-h-7 text-lg">{detail}</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/30"><div className="h-full rounded-full bg-pollen transition-[width] duration-300" style={{ width: `${Math.max(3, done * 100)}%` }} /></div>
      </div>
    </div>
  )
}
