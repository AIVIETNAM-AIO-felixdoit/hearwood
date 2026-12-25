import type { Ref } from 'react'
import stats from '../data/stats.json'

const pct = (n: number) => `${Math.round(n * 100)}%`
export function About({ ref }: { ref: Ref<HTMLDialogElement> }) {
  return (
    <dialog ref={ref} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }} className="scroll m-auto max-h-[88vh] w-[min(46rem,94vw)] overflow-y-auto rounded-xl bg-mist p-7 text-pine backdrop:bg-pine/60 sm:p-10">
      <h2 tabIndex={-1} autoFocus className="text-4xl font-semibold tracking-tight outline-none">How it works</h2>
      <div className="mt-5 max-w-[62ch] space-y-4 text-lg leading-snug">
        <p>Hearwood cuts a recording into five second pieces and passes each one through Perch, an open model from Google Research that knows the voices of thousands of animals. This all happens in your browser.</p>
        <p>The forest is drawn from the result. The ground is the recording itself: time runs away from you, low sounds rise on the left bank and high sounds on the right. Each stand of trees marks one call, and surer calls grow larger stands. Each species has its own kind of tree and flower colour.</p>
        <p>Perch was not trained to name chainsaws, so Hearwood adds a small detector of its own, trained on forest recordings with real saws in them.</p>
      </div>
      <h3 className="mt-8 text-2xl font-semibold tracking-tight">How often it is right</h3>
      <div className="mt-3 max-w-[62ch] space-y-4 text-lg leading-snug">
        <p>We checked it against {stats.hours} hours of Amazon dawn that experts had labelled by hand. Each hour was scored with settings tuned only on the other five. When Hearwood named a species, the experts had marked it in the same five seconds <strong>{pct(stats.precision)}</strong> of the time.</p>
        <p>The percentage beside each call is meant to be taken at its word. Of the calls it was 70 to 80% sure about, 78% were right. Above 90%, 96% were right.</p>
        <p>It is a cautious listener. It picked up <strong>{pct(stats.recall)}</strong> of everything the experts marked, which includes many faint and distant animals. Silence in the forest does not prove that nothing was there.</p>
        <p>The chainsaw detector was tested on recordings it had never heard. It found <strong>{pct(stats.sawRecall)}</strong> of the five second pieces with a saw, and raised a false alarm on <strong>{pct(stats.sawFalse)}</strong> of those without one.</p>
      </div>
      <h3 className="mt-8 text-2xl font-semibold tracking-tight">What to keep in mind</h3>
      <div className="mt-3 max-w-[62ch] space-y-4 text-lg leading-snug">
        <p>This version listens for species of the Amazon basin. Elsewhere it will miss local animals or mistake them for Amazonian ones.</p>
        <p>The chainsaw sample is a simulation. A real saw recording was mixed into the real dawn recording, and the birds were faded out by us. The detections in it are real, the story is not a record of one place.</p>
      </div>
      <h3 className="mt-8 text-2xl font-semibold tracking-tight">Sources</h3>
      <ul className="mt-3 max-w-[62ch] space-y-2 text-lg leading-snug [&_a]:underline [&_a]:underline-offset-4">
        <li><a href="https://zenodo.org/records/7079124" target="_blank" rel="noreferrer">Annotated soundscapes from the Southwestern Amazon Basin</a>, CC BY 4.0. Cut and converted to MP3.</li>
        <li><a href="https://zenodo.org/records/5824433" target="_blank" rel="noreferrer">Environmental recordings containing chainsaw events</a>, CC BY 4.0. Cut and mixed.</li>
        <li><a href="https://www.kaggle.com/models/google/bird-vocalization-classifier" target="_blank" rel="noreferrer">Perch v2</a> by Google Research, Apache 2.0, in the <a href="https://huggingface.co/tphakala/Perch-v2-Models" target="_blank" rel="noreferrer">Amazon slice</a> by tphakala.</li>
        <li>Species names from Wikidata, families from the GBIF backbone taxonomy.</li>
      </ul>
      <form method="dialog" className="mt-8"><button className="rounded-full bg-pine px-7 py-3 text-lg font-semibold text-mist hover:bg-[#0b2720]">Close</button></form>
    </dialog>
  )
}
