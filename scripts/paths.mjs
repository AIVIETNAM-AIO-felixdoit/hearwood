// Checks the two ways in that samples do not cover: opening a file and listening live. node scripts/paths.mjs clip.flac mic.wav bad.mp3 out-prefix
import { chromium } from 'playwright'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const [, , clip, mic, bad, out] = process.argv
const b = await chromium.launchPersistentContext(join(tmpdir(), 'hearwood-chrome'), { channel: 'chrome', headless: false, viewport: { width: 1280, height: 720 }, permissions: ['microphone'],
  args: ['--window-position=-2400,0', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${mic}`] })
const p = b.pages()[0]
p.on('console', (m) => m.type() === 'error' && console.log('console:', m.text().slice(0, 300))); p.on('pageerror', (e) => console.log('pageerror', e.message))
await p.goto(process.env.URL ?? 'http://localhost:5173'); await p.waitForTimeout(1500)
await p.locator('input[type=file]').setInputFiles(bad); console.log('bad file:', await p.getByRole('alert').textContent())
let t = Date.now()
await p.locator('input[type=file]').setInputFiles(clip); await p.getByLabel('Pause').waitFor({ timeout: 60000 })
console.log('file ready in', (Date.now() - t) / 1000, 's:', await p.locator('section p').first().textContent(), '|', await p.getByRole('button', { name: /species$/ }).textContent())
await p.getByRole('button', { name: 'Start over' }).click()
await p.getByRole('button', { name: 'Use the microphone' }).click(); await p.getByRole('button', { name: 'Stop listening' }).waitFor({ timeout: 30000 })
await p.waitForTimeout(27000); console.log('live:', await p.getByRole('button', { name: /species$/ }).textContent()); await p.screenshot({ path: `${out}-live.png` })
await p.getByRole('button', { name: 'Stop listening' }).click(); await p.getByLabel('Play').click(); await p.waitForTimeout(800)
console.log('after stop, playing:', await p.getByLabel('Pause').isVisible())
await b.close()
