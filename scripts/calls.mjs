// Writes the calls of a sample with their colours, for the demo video. node scripts/calls.mjs out.json
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error' })
const { speciesOf, inkOf, giveInks } = await v.ssrLoadModule('/src/lib/species.ts'), out = {}
for (const id of ['dawn', 'saw']) { const a = JSON.parse(readFileSync(`public/samples/${id}.json`, 'utf8')); giveInks(a.calls.map((c) => c.sci)); out[id] = { saws: a.saws, note: a.note, calls: a.calls.map((c) => ({ t: c.t0, f: c.freq, p: c.p, name: speciesOf(c.sci).common, ink: inkOf(speciesOf(c.sci)) })) } }
writeFileSync(process.argv[2], JSON.stringify(out)); await v.close(); process.exit(0)
