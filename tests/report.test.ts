import { afterEach, expect, it, vi } from 'vitest'
import handler, { inClockTime } from '../api/report'
const post = (body: string) => handler(new Request('http://x/api/report', { method: 'POST', body }))
const saved = process.env.MODEL_API_KEY
afterEach(() => { vi.unstubAllGlobals(); if (saved === undefined) delete process.env.MODEL_API_KEY; else process.env.MODEL_API_KEY = saved })
it('refuses anything but POST', async () => expect((await handler(new Request('http://x/api/report'))).status).toBe(405))
it('says so when no key is set', async () => { delete process.env.MODEL_API_KEY; expect((await post('{}')).status).toBe(503) })
it('rejects bad, empty and oversized requests before calling the model', async () => {
  process.env.MODEL_API_KEY = 'test'
  expect((await post('nope')).status).toBe(400)
  expect((await post(JSON.stringify({ facts: { species: [], calls: 0 } }))).status).toBe(400)
  expect((await post('x'.repeat(50_000))).status).toBe(413)
})

const facts = JSON.stringify({ facts: { species: [{}], calls: 1 } })
const events = (...texts: string[]) => texts.map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`).join('') + 'data: [DONE]\n\n'
it('passes the text on, even when an event is cut in half', async () => {
  process.env.MODEL_API_KEY = 'test'
  const bytes = new TextEncoder().encode(events('The tro', 'gon sang é.'))
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7)); c.close() } })))
  expect(await (await post(facts)).text()).toBe('The trogon sang é.')
})
it('tries the second model only when the first is not available', async () => {
  process.env.MODEL_API_KEY = 'test'
  const asked: string[] = []
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => { asked.push(JSON.parse(init.body as string).model); return asked.length === 1 ? new Response('', { status: 404 }) : new Response(events('ok')) })
  expect((await post(facts)).headers.get('x-model')).toBe('muse-ember-1.1'); expect(asked).toEqual(['muse-spark-1.3', 'muse-ember-1.1'])
})
it.each([[429, 429], [401, 502], [500, 502]])('turns a %i from the model into a %i with a plain message', async (theirs, ours) => {
  process.env.MODEL_API_KEY = 'test'
  vi.stubGlobal('fetch', async () => new Response('secret detail', { status: theirs }))
  const r = await post(facts); expect(r.status).toBe(ours); expect(await r.text()).not.toContain('secret')
})

it('gives the model clock times instead of bare seconds', () => {
  const sent = JSON.parse(JSON.stringify({ species: [{ first: 2.5, last: 177.5, calls: 18 }], stretches: [{ from: 90, to: 120 }], chainsaw: [[93, 165]] }, inClockTime))
  expect(sent).toEqual({ species: [{ first: '0:02', last: '2:57', calls: 18 }], stretches: [{ from: '1:30', to: '2:00' }], chainsaw: ['1:33 to 2:45'] })
})
