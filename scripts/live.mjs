// Plays the dawn sample on the public site and saves a picture. node scripts/live.mjs url out.png
import { chromium } from 'playwright'
const b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,0', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: 1440, height: 810 } }), bad = []
p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 300))); p.on('pageerror', (e) => bad.push(e.message))
p.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`))
await p.goto(process.argv[2], { timeout: 45000 })
await p.getByRole('button', { name: /Play an Amazon/ }).click(); await p.getByLabel('Pause').waitFor({ timeout: 30000 })
await p.waitForTimeout(12000); await p.screenshot({ path: process.argv[3] })
console.log('problems:', bad.length ? bad : 'none'); await b.close()
