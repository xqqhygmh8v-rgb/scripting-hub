// Service: persisted search history. Storage access lives here only.

declare const Storage: {
  get<T>(key: string): T | null
  set(key: string, value: unknown): void
}

const HISTORY_KEY = "18mh.searchHistory.v1"
const HISTORY_LIMIT = 10

export function loadSearchHistory(): string[] {
  try {
    const saved = Storage.get<string[]>(HISTORY_KEY)
    return Array.isArray(saved) ? saved.slice(0, HISTORY_LIMIT) : []
  } catch { return [] }
}

/** Prepend `word`, de-duplicate, cap the list, persist, return the new list. */
export function rememberSearch(history: string[], word: string): string[] {
  const next = [word, ...history.filter(entry => entry !== word)]
    .slice(0, HISTORY_LIMIT)
  try { Storage.set(HISTORY_KEY, next) } catch { /* history is optional */ }
  return next
}
