// Service: reading progress persistence. Storage access lives here.

import type { Chapter, Item } from "../domain/types"

declare const Storage: {
  get<T>(key: string): T | null
  set(key: string, value: unknown): void
}

const PROGRESS_KEY = "18mh.progress.v1"

export function saveProgress(item: Item, chapter: Chapter): void {
  try {
    const all = JSON.parse(Storage.get<string>(PROGRESS_KEY) ?? "{}")
    all[`${item.kind}:${item.id}`] = chapter.n
    Storage.set(PROGRESS_KEY, JSON.stringify(all))
  } catch { /* ignore */ }
}

export function readProgress(item: Item): number {
  try {
    const all = JSON.parse(Storage.get<string>(PROGRESS_KEY) ?? "{}")
    return Number(all[`${item.kind}:${item.id}`] ?? 0)
  } catch { return 0 }
}
