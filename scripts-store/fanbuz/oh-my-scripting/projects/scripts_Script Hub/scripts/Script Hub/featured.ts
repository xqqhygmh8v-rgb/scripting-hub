import type { Entry } from "./types"

const FEATURED_COUNT = 5

export function heat(entry: Entry) {
  return Math.log1p(entry.downloadCount) * 2 + Math.log1p(entry.stars)
}

// Stars belong to the whole repository, so they also qualify its tests and demos.
// Those only repeat their name as the summary, which leaves nothing to recommend.
function canFeature(entry: Entry) {
  const names = [entry.name, entry.localizedNames.en, entry.localizedNames.zh].map((name) => name?.toLowerCase())
  const described = [entry.summary.zh, entry.summary.en].some((summary) => summary && !names.includes(summary.toLowerCase()))
  return described && (entry.trust === "official" || entry.downloadCount >= 100 || entry.stars >= 30)
}

function hash(text: string) {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index++) value = Math.imul(value ^ text.charCodeAt(index), 0x01000193)
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b)
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35)
  return (value ^ (value >>> 16)) >>> 0
}

// Weighted draw: the lowest number wins, and hotter scripts tend to draw lower.
// It depends only on the day and the key, so refreshing doesn't reshuffle the picks.
const draw = (day: number, key: string, heatValue: number) =>
  -Math.log((hash(`${day}:${key}`) + 1) / 0x100000002) / (1 + heatValue / 20)

const authorKey = (entry: Entry) =>
  (entry.author.github ?? entry.author.name ?? entry.repo ?? entry.canonicalId).toLowerCase()

/** A new selection every local day, one script per author. */
export function dailyFeatured(entries: Entry[], date: Date) {
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
  const authors = new Map<string, Entry[]>()
  for (const entry of entries.filter(canFeature)) {
    const key = authorKey(entry)
    const group = authors.get(key)
    if (group) group.push(entry)
    else authors.set(key, [entry])
  }
  // Authors sit out every other day and scripts two days out of three, so nobody holds a spot
  // two days running. Both only come back early when the row would otherwise stay empty.
  return [...authors].map(([key, group]) => {
    const [pick] = group.map((entry) => ({
      entry,
      resting: (hash(entry.canonicalId) + day) % 3 ? 1 : 0,
      order: draw(day, entry.canonicalId, heat(entry)),
    })).sort((a, b) => a.resting - b.resting || a.order - b.order)
    return {
      entry: pick.entry,
      resting: (hash(key) + day) % 2 * 2 + pick.resting,
      order: draw(day, key, Math.max(...group.map(heat))),
    }
  }).sort((a, b) => a.resting - b.resting || a.order - b.order).slice(0, FEATURED_COUNT).map(({ entry }) => entry)
}
