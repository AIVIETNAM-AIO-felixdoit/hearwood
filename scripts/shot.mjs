// Development helper: node scripts/shot.mjs out-prefix sample t1,t2,...  [width height]
import { chromium } from 'playwright'
const [, , out, sample, times = '', w = 1440, h = 810] = process.argv
const b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,0', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: +w, height: +h } })
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 400)))
p.on('pageerror', (e) => console.log('pageerror', e.message))
await p.goto(process.env.URL ?? 'http://localhost:5173'); await p.waitForTimeout(3500)
if (!sample || sample === 'start') await p.screenshot({ path: `${out}-start.png` })
else {
  await p.getByRole('button', { name: sample === 'saw' ? /with a chainsaw/ : /Play an Amazon/ }).click()
  await p.getByLabel('Pause').waitFor({ timeout: 30000 })
  for (const t of times.split(',')) {
    await p.evaluate((t) => window.hearwood.player.seek(t), +t - 2)
    await p.waitForTimeout(2300); await p.screenshot({ path: `${out}-${t}.png` })
  }
  const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; performance.now() - s > 3000 ? r(n / 3) : requestAnimationFrame(f) }; f() }))
  console.log('fps', fps.toFixed(1))
}
await b.close()
