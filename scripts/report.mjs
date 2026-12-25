// Asks a running copy for a report on a sample. node scripts/report.mjs url sample [question]
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
const [, , url, id, question] = process.argv
const v = await createServer({ server: { middlewareMode: true }, logLevel: 'error' }), { factsOf } = await v.ssrLoadModule('/src/lib/facts.ts')
const j = JSON.parse(readFileSync(`public/samples/${id}.json`, 'utf8')), facts = factsOf({ ...j, relief: new Uint8Array(0) }), t = Date.now()
const r = await fetch(`${url}/api/report`, { method: 'POST', body: JSON.stringify({ facts, question }) })
console.log(r.status, r.headers.get('x-model'), `headers after ${Date.now() - t} ms`); console.log(await r.text(), `\n[${Date.now() - t} ms]`)
await v.close(); process.exit(0)
