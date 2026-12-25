// Screenshots for the gallery, 3:2. node scripts/gallery.mjs outDir
import { chromium } from 'playwright'
const out = process.argv[2], b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2600,0', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] })
const open = async (sample, viewport = { width: 1440, height: 960 }, deviceScaleFactor = 1.5) => {
  const p = await b.newPage({ viewport, deviceScaleFactor }); p.on('pageerror', (e) => console.log('pageerror', e.message))
  await p.goto(process.env.URL ?? 'http://localhost:5173'); await p.waitForTimeout(3500)
  if (sample) { await p.getByRole('button', { name: sample === 'saw' ? /with a chainsaw/ : /Play an Amazon/ }).click(); await p.getByLabel('Pause').waitFor({ timeout: 40000 }) }
  return p
}
const at = async (p, t) => { await p.evaluate((t) => window.hearwood.player.seek(t), t - 6); await p.waitForTimeout(6200) }
const shot = (p, name) => p.screenshot({ path: `${out}/${name}.png` })
let p = await open('dawn')
await at(p, 100); await shot(p, '01-forest')
await at(p, 33.5)
const label = p.locator('#root button').filter({ hasText: /Woodpecker/ }).last(); await label.evaluate((e) => e.click()); await p.waitForTimeout(900); await shot(p, '02-hear-the-call')
await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Field report' }).click(); await p.waitForTimeout(1000)
await p.getByRole('button', { name: 'Write the report' }).click(); await p.waitForTimeout(16000); await shot(p, '04-field-report'); await p.close()
p = await open('saw'); await at(p, 101.5); await shot(p, '03-chainsaw'); await p.close()
p = await open(null); await shot(p, '05-start'); await p.close()
await b.close()
