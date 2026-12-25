import { listenTo } from '../src/lib/session'
import { useApp } from '../src/state'
import { RATE, type Analysis } from '../src/lib/types'
export async function analyse(url: string, extra: Partial<Analysis>) {
  const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await (await fetch(url)).arrayBuffer())
  const t = performance.now(), a = await listenTo(sound.getChannelData(0), extra.title ?? '', extra)
  let s = ''
  for (const b of a.relief) s += String.fromCharCode(b)
  return { engine: useApp.getState().engine, seconds: (performance.now() - t) / 1000, analysis: { ...a, relief: btoa(s) } }
}
