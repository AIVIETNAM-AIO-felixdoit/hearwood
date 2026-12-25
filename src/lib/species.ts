import type { Kind, Species } from './types'
import table from '../data/species.json'

/** sci -> [common name, kind]. Built from Wikidata (names) and GBIF (families). */
const known = table as unknown as Record<string, [string, Kind]>

export const isAnimal = (label: string) => label.includes(' ')
export function speciesOf(sci: string): Species {
  const row = known[sci]
  return { sci, common: row?.[0] ?? sci, kind: row?.[1] ?? 'songbird' }
}

export function hash(text: string, salt = 0) {
  let h = 2166136261 ^ salt
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

/** Plumage: [body, accent, belly]. Picked per species from what the group really wears. */
const plumage: Record<Kind, [string, string, string][]> = {
  parrot: [['#1f9d4c', '#f2b705', '#7cc242'], ['#d7263d', '#1767c4', '#f2b705'], ['#1767c4', '#f2b705', '#f2b705'], ['#2f9e44', '#d7263d', '#59b368']],
  toucan: [['#15191c', '#f28a1b', '#fff3d6'], ['#1a1d22', '#e0452f', '#f7d038'], ['#214d36', '#f2b705', '#c23b22']],
  trogon: [['#0f6e5b', '#e2323c', '#e2323c'], ['#2b4ea0', '#f5b81c', '#f5b81c']],
  hummingbird: [['#0e8f6f', '#d62598', '#c9e4d8'], ['#1a7fb0', '#18b57e', '#e3ece8']],
  owl: [['#7a5637', '#f0b429', '#d9b48a'], ['#8a6b52', '#f5c542', '#cfb79d']],
  woodpecker: [['#8f3f1f', '#e02f2f', '#d99a4e'], ['#23262b', '#e02f2f', '#e8dcc3']],
  dove: [['#8b7b8b', '#b0506a', '#c9b8c0'], ['#7f8fa0', '#c06a4a', '#d3cdd0']],
  raptor: [['#4b4f58', '#f2b705', '#e6e2da'], ['#5b3a29', '#f2b705', '#d8b98f']],
  gamebird: [['#5c4433', '#c8553d', '#a58566'], ['#3e4a45', '#c85a3a', '#8f9a8d']],
  waterbird: [['#dfe7ea', '#e08a2e', '#ffffff'], ['#6c7f8c', '#d9a441', '#c8d3d8']],
  antbird: [['#4a4f57', '#e7e3d8', '#8b9199'], ['#9a5a34', '#1d2023', '#e5cda6'], ['#2b2f36', '#f3f3ef', '#6d737c']],
  songbird: [['#f0b51f', '#3e5c33', '#ffe07a'], ['#2f7fd1', '#142a45', '#9fd0f2'], ['#c4472f', '#3b2320', '#e88b62'], ['#6f8f3a', '#f3d34a', '#e6df8a'], ['#8d5a34', '#e6cfa7', '#d9b98b']],
  frog: [['#2fb344', '#e4572e', '#d8f0b0'], ['#e5a11f', '#1d6fb8', '#f7e3a1']],
  insect: [['#5d7d3a', '#c7e07f', '#93b05f']],
  monkey: [['#8c3b1f', '#2b1a14', '#c0602f'], ['#4a3a30', '#d9c0a3', '#6e574a']],
  mammal: [['#7a5a43', '#d9b48a', '#a5825f']],
}
export function plumageOf(s: Species) {
  const set = plumage[s.kind]
  return set[Math.floor(hash(s.sci, 7) * set.length)]
}
/** Flower colours. Within one recording no two species share a colour until all of these are used. */
const flowers = ['#d8323c', '#f3b71e', '#7b4bc4', '#f07a1f', '#e0559b', '#1f7fd6', '#fff1e0', '#18a08c', '#a3202f', '#c9d43a', '#4a56d6', '#f59a86', '#8a5a2b', '#7fd0ea']
const given = new Map<string, string>()
export function giveInks(calls: string[]) {
  const counts = new Map<string, number>()
  for (const c of calls) counts.set(c, (counts.get(c) ?? 0) + 1)
  // Live listening rebuilds the forest often, so a species keeps the colour it already has.
  for (const known of [...given.keys()]) if (!counts.has(known)) given.delete(known)
  for (const [sci] of [...counts].sort((a, b) => b[1] - a[1])) if (!given.has(sci)) {
    const used = new Set(given.values())
    given.set(sci, flowers.find((f) => !used.has(f)) ?? flowers[Math.floor(hash(sci, 5) * flowers.length)])
  }
}
export const inkOf = (s: Species) => given.get(s.sci) ?? flowers[0]

export const kindName: Record<Kind, string> = {
  songbird: 'Songbirds', antbird: 'Antbirds', parrot: 'Parrots and macaws', toucan: 'Toucans', owl: 'Owls', woodpecker: 'Woodpeckers',
  dove: 'Doves', raptor: 'Birds of prey', hummingbird: 'Hummingbirds', trogon: 'Trogons and motmots', gamebird: 'Tinamous and guans',
  waterbird: 'Waterbirds', frog: 'Frogs', insect: 'Insects', monkey: 'Monkeys', mammal: 'Other mammals',
}
