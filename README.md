<p align="center">
  <img src="docs/banner.jpg" alt="Inlaid wood picture: a green and red bird sings on a branch, and trees grow out of a sound wave. Hearwood, see what the forest is saying." width="100%">
</p>

# Hearwood

**Hearwood turns a wild sound recording into a 3D forest you can walk through, so that rangers, teachers and volunteers can see which animals called, when, and how sure the AI is.**

[![Live demo](https://img.shields.io/badge/demo-hearwood.vercel.app-12362e)](https://hearwood.vercel.app)
[![Demo video](https://img.shields.io/badge/video-2%20min%209%20s-c42b36?logo=youtube)](https://youtu.be/PLcqpkckdgM)
[![Perch v2](https://img.shields.io/badge/model-Perch%20v2-1f7a5a)](https://www.kaggle.com/models/google/bird-vocalization-classifier)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?logo=threedotjs)](https://threejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![SLAY HACKS 2026](https://img.shields.io/badge/SLAY%20HACKS-2026-c42b36)](https://slayy-hacks.devpost.com/)
[![MIT license](https://img.shields.io/badge/license-MIT-f3b71e)](LICENSE)

- **[Live demo](https://hearwood.vercel.app)**: runs in the browser, no account, no install
- **[Demo video](https://youtu.be/PLcqpkckdgM)** (2 min 9 s)
- **[Devpost submission](https://devpost.com/software/hearwood)**: write-up and gallery
- Built from scratch during **[SLAY HACKS 2026](https://slayy-hacks.devpost.com/)** (Devpost)

## The problem

One recorder left in a forest for a day brings home 24 hours of sound. That is 1,440 minutes somebody has to listen to, and at dawn in the Amazon several animals call at once. Most people hear only noise in it.

Good models can already name the animals, but what they give back is a table of species codes, times and scores. A ranger can work with that after some training. A school class or a volunteer group usually cannot, and it is hard for anyone to notice from a table that a place has gone quiet.

## What it does

Press **Play an Amazon dawn** and you are standing in an empty valley. When the model recognises a call, a tree grows at that moment and the animal flies in to sing from it. After three minutes there is a forest around you: 43 calls from 8 species, all from one real recording made in Peru.

| The forest grows | Check a call by ear | A chainsaw starts |
| --- | --- | --- |
| ![A misty valley with three named birds singing in two trees](docs/forest.jpg) | ![Panel for the Red-necked Woodpecker with a picture of the sound and a Hear this call button](docs/call.jpg) | ![Trees leaning and falling under a brown sky](docs/chainsaw.jpg) |

1. Play one of the two samples, open your own recording, or use the microphone.
2. Watch the ground: it is the recording itself. Time runs away from you, low sounds rise on the left and high sounds on the right.
3. Every call plants a stand of trees. Surer calls plant bigger stands, and each species has its own flower colour.
4. Click an animal to hear the exact five seconds the model heard, and how sure it is.
5. If a chainsaw is heard, the birds leave, the trees around it fall and the sky turns brown.
6. Open the field report for calls over time, a written summary, answers to your questions, and a CSV of every call.

Your own recordings are analysed on your device and are never uploaded.

## How it works

```mermaid
flowchart LR
  A[Recording or microphone] --> B[5 second windows, 32 kHz]
  B --> C[Perch v2 in the browser]
  C --> D[Calibrated species calls]
  C --> E[Chainsaw detector]
  D --> F[3D forest]
  E --> F
  D --> G[Counts and times only]
  E --> G
  G --> H[Written report by Muse Spark]
```

Three models do different jobs:

- **Perch v2** by Google Research names the species. It runs in a web worker through ONNX Runtime Web, on WebGPU when the browser has it and on WebAssembly when it does not. I use a version cut down to the Amazon basin (133 MB, downloaded once and kept in the browser).
- **The chainsaw detector** is my own. Perch has no chainsaw label, so I trained a logistic regression on top of its sound embeddings, using forest recordings with annotated saws.
- **Muse Spark** through the Meta Model API writes the field report. It receives species names, counts and times, never audio. The prompt tells it not to add a species that was not heard and not to claim a trend from one recording.

Raw model scores are not probabilities, so I fitted a calibration against expert labels. It also uses how often the same species was heard within 90 seconds, because an animal that calls again is more likely to be real. When two close relatives are named at the same time, only the surer one is kept. That one rule lifted precision from 59% to 67%.

Where to look in the code:

- [`src/worker/listen.worker.ts`](src/worker/listen.worker.ts): downloads the model and runs it on each window
- [`src/lib/calls.ts`](src/lib/calls.ts): calibration, close relatives, and merging windows into calls
- [`src/scene/layout.ts`](src/scene/layout.ts): turns calls into trees, perches and falls. The whole scene is a function of the playback time, so you can scrub in both directions
- [`src/scene/Trees.tsx`](src/scene/Trees.tsx): growth, wind and falling, all in the vertex shader
- [`api/report.ts`](api/report.ts): the only server code. It keeps the key private and streams the report
- [`scripts/training`](scripts/training): how the calibration and the chainsaw detector were made

## How often it is right

I tested species naming on six hours of Amazon dawn that experts had labelled by hand. Each hour was scored with settings tuned only on the other five. The chainsaw detector was tested on recordings it had never heard.

| Question | Result |
| --- | --- |
| When it names a species, did the experts mark it too? | 67% |
| The same, for calls it was more than 90% sure about | 96% |
| How much of everything the experts marked did it find? | 14% |
| How many five second pieces with a chainsaw did it find? | 61% |
| How often did it report a chainsaw where there was none? | 12% |

It is a cautious listener. It misses most of the faint and distant animals, so silence in the forest does not prove that nothing was there. The app says this too, under "How it works".

## What is real and what is simulated

| Part | Status |
| --- | --- |
| Amazon dawn sample | Real recording from Peru. The calls were found by the same model and settings, saved in advance so that it plays at once |
| Chainsaw sample | Simulated mix. The dawn and the saw are both real, but come from different places, and I faded the birds out. The app labels it |
| Your file or microphone | Analysed live in your browser |
| Field report | Written live by Muse Spark from the counts |
| Animals and trees | Illustrations. Shapes and flower colours show the kind of animal and the species, not an exact likeness |

## Run it locally

You need Node.js 22 or newer.

```bash
git clone https://github.com/AIVIETNAM-AIO-felixdoit/hearwood.git
cd hearwood
npm ci
npm run dev
```

Open http://localhost:5173. Everything except the written report works without a key. For the report, copy `.env.example` to `.env.local`:

| Variable | Needed | Meaning |
| --- | --- | --- |
| `MODEL_API_KEY` | For the written report | A key for the [Meta Model API](https://ai.developer.meta.com/docs/) |
| `REPORT_MODEL` | No | Use another model than `muse-spark-1.3` |

```bash
npm test        # 34 tests
npm run build   # type check and production build
```

The tests cover calibration and merging of calls, both sample recordings, and the report endpoint. For the scene they check that every tree is fully grown before its animal lands, that the path stays clear, and that the trees felled by the saw fall where you can see them and away from the path.

## Bugs worth telling

**Birds landed on trees that were not there yet.** A tree started growing when its call was heard, but it needs almost three seconds to grow, so the bird sat in the air. Trees now sprout 3.2 seconds before the call. With the microphone the future is unknown, so the whole forest runs a few seconds behind the sound.

**The chainsaw scene hid its own point.** The trees did fall, but mostly behind the viewer, and one crown fell across the path and covered the screen. Now the camera steps back when the saw starts, and the trees fall sideways, in view.

**The report misread time.** The model was given seconds, and once wrote "the first three minutes" when it meant the first three half-minutes. It now gets clock times such as "1:30 to 2:00".

## Limitations

- **Amazon only.** Elsewhere it will miss local animals or mistake them for Amazonian ones.
- **The first analysis is slow.** Your first own recording needs a 133 MB download and some start-up time. On my laptop with integrated graphics it took about 80 seconds, and 30 to 45 seconds on later visits. The two samples start right away.
- **Chainsaw alerts are not reliable enough to act on alone.** With 12% false alarms, somebody has to listen before anyone is sent out.
- **Not tested with real rangers or classes yet,** and only checked in Chrome.

## What's next

1. More regions, starting with Southeast Asia. That needs a new cut of Perch and labelled recordings to calibrate it.
2. Whole-day recordings, with the forest folded into one hour per valley.
3. Two recordings of the same place side by side, for example before and after logging.
4. A test with a ranger team and with a school class.

## Credits

- Forest audio: [annotated soundscapes from the Southwestern Amazon Basin](https://zenodo.org/records/7079124), CC BY 4.0, cut and converted to MP3
- Chainsaw audio: [environmental recordings containing chainsaw events](https://zenodo.org/records/5824433), CC BY 4.0, cut and mixed
- [Perch v2](https://www.kaggle.com/models/google/bird-vocalization-classifier) by Google Research, Apache 2.0, in the [Amazon cut](https://huggingface.co/tphakala/Perch-v2-Models) by tphakala
- Species names from Wikidata (CC0), families from the GBIF backbone taxonomy
- Typefaces: Familjen Grotesk and Literata, SIL Open Font License
- Built with React, Three.js, React Three Fiber, ONNX Runtime Web, Tailwind CSS, Zustand and Vite

The code is under the [MIT license](LICENSE). The recordings and the model keep their own licences.
