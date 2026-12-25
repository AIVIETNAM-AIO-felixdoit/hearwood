// Production build, with and without WebGPU. node scripts/fallback.mjs clip.flac [webgpu|wasm]
// FRESH=1 starts with an empty browser, as a first visitor would. URL=... tests another copy.
import { chromium } from 'playwright'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
const b = await chromium.launchPersistentContext(process.env.FRESH ? mkdtempSync(join(tmpdir(), 'hearwood-fresh-')) : join(tmpdir(), 'hearwood-chrome'), { channel: 'chrome', headless: false, viewport: { width: 1280, height: 720 }, args: ['--window-position=-2400,0', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const url = process.env.URL ?? 'http://localhost:4173'
for (const gpu of process.argv[3] === 'wasm' ? [false] : process.argv[3] === 'webgpu' ? [true] : [true, false]) {
  const p = await b.newPage()
  // Workers read navigator.gpu themselves, so the switch is made in the worker script on its way in.
  if (!gpu) await p.route('**/listen.worker*.js', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: "delete WorkerNavigator.prototype.gpu;\n" + (await a.text()) }) })
  p.on('console', (m) => m.type() === 'error' && console.log('console:', m.text().slice(0, 300))); p.on('pageerror', (e) => console.log('pageerror', e.message))
  await p.goto(url); console.log(gpu ? 'webgpu' : 'wasm', 'isolated:', await p.evaluate(() => crossOriginIsolated))
  const t = Date.now()
  await p.locator('input[type=file]').setInputFiles(process.argv[2])
  const end = p.getByLabel('Pause').or(p.getByRole('alert')).first()
  for (let i = 0; i < 15 && !(await end.isVisible()); i++) {
    console.log('   ', ((Date.now() - t) / 1000).toFixed(0) + 's', (await p.getByRole('status').first().innerText({ timeout: 500 }).catch(() => '')).replace(/\n+/g, ' | '))
    await end.waitFor({ timeout: 6000 }).catch(() => {})
  }
  console.log('  ', (Date.now() - t) / 1000, 's', await p.getByRole('alert').textContent({ timeout: 300 }).catch(() => ''), await p.getByRole('button', { name: /species$/ }).textContent({ timeout: 1000 }).catch(() => 'no result'))
  await p.close()
}
await b.close()
