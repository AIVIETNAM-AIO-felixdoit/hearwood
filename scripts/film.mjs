// Films the app for the demo video, one exact frame at a time, so the result is smooth on any machine.
// node scripts/film.mjs outDir [shot,shot] [every]     every=10 films only each tenth frame, for a quick look
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
const [, , out, only, every = 1] = process.argv, FPS = 60, step = +every
const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) }
const mix = (a, b, k) => a + (b - a) * ease(k)
// at(s) returns what to do s seconds into the shot: look, picked, cursor [x, y, pressed].
const shots = {
  open: { sample: 'dawn', from: 100, long: 8.5, ui: false, at: (s) => ({ lift: 1.5, yaw: mix(-0.1, 0.1, s / 8) }) },
  ground: { sample: 'dawn', from: 62, long: 8, ui: false, at: (s) => ({ lift: mix(17, 13, s / 8), pitch: mix(-0.52, -0.4, s / 8) }) },
  plant: { sample: 'dawn', from: 25.6, long: 8.5, ui: true, at: (s) => ({ lift: 0.6, yaw: mix(0.02, -0.06, s / 8) }) },
  dense: { sample: 'dawn', from: 88.5, long: 9, ui: true, at: () => ({ lift: 1 }) },
  click: { sample: 'dawn', from: 31.5, long: 9.5, ui: true, pick: true, at: () => ({ lift: 1 }) },
  saw: { sample: 'saw', from: 87, long: 22.5, ui: true, at: (s) => ({ lift: mix(0.6, 1.6, s / 20) }) },
  start: { sample: null, from: 0, long: 8, ui: true, cursor: true, at: () => ({}) },
  end: { sample: 'dawn', from: 150, long: 9.5, ui: false, at: (s) => ({ lift: mix(1, 5, s / 11), pitch: mix(0, -0.05, s / 11) }) },
}
const b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,0', '--force-device-scale-factor=1.3333334', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })
let page, on
const stage = async (sample) => {
  if (page && on === sample) return
  await page?.close(); page = await b.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 }); on = sample
  page.on('pageerror', (e) => console.log('pageerror', e.message))
  await page.goto('http://localhost:5173'); await page.waitForFunction(() => window.hearwoodStage, null, { timeout: 60000 }); await page.waitForTimeout(2500)
  if (sample) { await page.getByRole('button', { name: sample === 'saw' ? /with a chainsaw/ : /Play an Amazon/ }).click(); await page.getByLabel('Pause').waitFor({ timeout: 60000 }) }
  await page.evaluate(() => {
    const { player, clock } = window.hearwood
    player.pause(); player.tick = () => {}
    let now = performance.now(), queue = new Map(), id = 0; const born = new WeakMap()
    performance.now = () => now
    const real = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => { queue.set(++id, f); return id }; window.cancelAnimationFrame = (i) => queue.delete(i)
    const css = document.createElement('style'); css.id = 'film'; document.head.append(css)
    const arrow = document.createElement('div'); arrow.innerHTML = '<svg width="44" height="44" viewBox="0 0 24 24"><path d="M5 2l14 11-6.4.9L16 21l-3 1.3-3.3-7L5 19z" fill="#12362e" stroke="#fff" stroke-width="1.5"/></svg>'
    arrow.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none;transform-origin:8px 4px;display:none'; document.body.append(arrow)
    window.film = (t, ms, o = {}) => new Promise((done) => real(() => {
      now += ms; clock.t = t; clock.energy = 0.22
      Object.assign(window.hearwoodStage.look, { yaw: 0, pitch: 0, lift: 0, ...o.look })
      if (o.cursor) { arrow.style.display = 'block'; arrow.style.transform = `translate(${o.cursor[0]}px,${o.cursor[1]}px) scale(${1 - 0.18 * (o.cursor[2] ?? 0)})` } else arrow.style.display = 'none'
      const run = [...queue.values()]; queue.clear(); run.forEach((f) => f(now))
      for (const a of document.getAnimations()) {
        if (!born.has(a)) { born.set(a, now); a.pause() }
        const at = now - born.get(a), end = a.effect.getComputedTiming().endTime
        if (at >= end) a.finish(); else a.currentTime = at
      }
      done()
    }))
  })
}
for (const [name, s] of Object.entries(shots)) {
  if (only && only !== 'all' && !only.split(',').includes(name)) continue
  await stage(s.sample)
  await page.evaluate(({ ui, sample }) => { document.getElementById('film').textContent = ui ? '' : '#root>*:not(#forest){display:none!important}'; if (sample) window.hearwoodStage.useApp.getState().set({ playing: true, picked: null, panel: 'none' }) }, { ui: s.ui, sample: s.sample })
  const warm = Date.now(), first = s.at(0)
  for (let i = 0; i < 480; i++) await page.evaluate(([t, look]) => window.film(t, 1000 / 60, { look }), [s.from + Math.min(0, (i - 479) / 60), first])
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS / step), '-i', '-', '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-pix_fmt', 'yuv420p', '-g', '30', `${out}/${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] })
  const cdp = await page.context().newCDPSession(page), began = Date.now(), n = Math.round(s.long * FPS)
  let spot = null, open = null
  for (let i = 0; i < n; i++) {
    const at = i / FPS, look = s.at(at); let cursor = null
    if (s.pick) { // Glide to a singing animal, click its name, then press "Hear this call".
      if (at >= 0.9 && !spot) spot = await page.evaluate(() => { const l = [...document.querySelectorAll('#root button')].filter((e) => e.className.includes('will-change')).map((e) => ({ r: e.getBoundingClientRect(), e })).filter(({ r }) => r.y > 60 && r.y < 600 && r.x > 200 && r.x < 1000).sort((a, b) => Math.abs(a.r.x - 760) - Math.abs(b.r.x - 760))[0]; if (l) window.filmPick = l.e; return l ? [l.r.x + l.r.width / 2, l.r.y + 18] : null })
      if (spot && at < 2.6) { const now = await page.evaluate(() => { const r = window.filmPick.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + 18] : null }); if (now) spot = now }
      if (at >= 2.5 && spot && !open) { await page.evaluate(() => window.filmPick.click()); open = 'soon' }
      if (at >= 3.6 && open === 'soon') open = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /Hear this call/.test(e.textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
      const home = [900, 600], one = spot ?? home, two = Array.isArray(open) ? open : one
      const k1 = (at - 0.9) / 1.4, k2 = (at - 3.7) / 1.3
      cursor = k2 > 0 ? [mix(one[0], two[0], k2), mix(one[1], two[1], k2), at > 5.2 && at < 5.45 ? 1 : 0] : [mix(home[0], one[0], k1), mix(home[1], one[1], k1), at > 2.4 && at < 2.62 ? 1 : 0]
      if (i === Math.round(5.35 * FPS)) await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => /Hear this call/.test(e.textContent)); b?.click(); window.hearwoodStage.useApp.getState().set({ playing: true }) })
    }
    if (s.cursor) {
      const [o, m] = await page.evaluate(() => ['Open a recording', 'Use the microphone'].map((n) => { const r = [...document.querySelectorAll('button')].find((e) => e.textContent === n).getBoundingClientRect(); return [r.x + r.width * 0.6, r.y + r.height * 0.55] }))
      const k1 = (at - 0.6) / 1.4, k2 = (at - 3.4) / 1.3
      cursor = k2 > 0 ? [mix(o[0], m[0], k2), mix(o[1], m[1], k2)] : [mix(1150, o[0], k1), mix(700, o[1], k1)]
    }
    await page.evaluate(([t, look, cursor]) => window.film(t, 1000 / 60, { look, cursor }), [s.from + (s.pick ? Math.min(at, 2.5) + Math.max(0, at - 2.5) * 0.35 : at), look, cursor])
    if (i % step) continue
    if (!i) console.log(name, 'pixel ratio', await page.evaluate(() => devicePixelRatio))
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true })
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await once(ff.stdin, 'drain')
  }
  ff.stdin.end(); await once(ff, 'close')
  console.log(name, 'warm-up', warm && ((began - warm) / 1000).toFixed(0) + 's', n, 'frames', ((Date.now() - began) / 1000).toFixed(0) + 's', s.pick ? `spot ${spot} button ${open}` : '')
}
await b.close()
