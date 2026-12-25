// Analyses public/samples/*.mp3 with the app itself and saves the result, so that samples open at once.
// Usage: npm run dev, then node scripts/samples.mjs
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const url = process.env.URL ?? 'http://localhost:5173'
const credit = 'Forest audio: Inkaterra Reserva Amazonica, Peru, from Zenodo record 7079124, CC BY 4.0.'
const jobs = {
  dawn: { title: 'Amazon dawn, Peru', credit },
  saw: { title: 'The same dawn, with a chainsaw', note: 'Simulated mix: real dawn, real saw, not the same place.', credit: credit + ' Chainsaw audio: Zenodo record 5824433, CC BY 4.0. Mixed by us, with the forest faded out by hand.' },
}
const only = process.argv[2]
// A kept profile means the 133 MB model is fetched once, not on every run.
const browser = await chromium.launchPersistentContext(join(tmpdir(), 'hearwood-chrome'), { channel: 'chrome', args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan'] })
const page = await browser.newPage()
page.on('console', (m) => m.type() === 'error' && console.log('page:', m.text().slice(0, 300)))
await page.goto(url + '/analyse.html')
// The dev server may reload the page once after code changes. Let that happen before the long part starts.
await page.evaluate(() => import('/scripts/analyse.ts').then(() => {})).catch(() => {})
await page.waitForTimeout(2500)
await page.reload()
for (const [id, extra] of Object.entries(jobs)) {
  if (only && only !== id) continue
  const out = await page.evaluate(async ([id, extra]) => {
    const { analyse } = await import('/scripts/analyse.ts')
    return analyse(`/samples/${id}.mp3`, extra)
  }, [id, extra])
  writeFileSync(`public/samples/${id}.json`, JSON.stringify(out.analysis))
  console.log(id, out.engine, `${out.seconds.toFixed(1)}s`, out.analysis.calls.length, 'calls', new Set(out.analysis.calls.map((c) => c.sci)).size, 'species', 'saws', JSON.stringify(out.analysis.saws))
}
await browser.close()
