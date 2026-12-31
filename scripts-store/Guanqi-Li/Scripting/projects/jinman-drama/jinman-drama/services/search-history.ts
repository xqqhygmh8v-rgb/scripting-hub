// Service: persisted search history. Storage access lives here only.

declare const Storage: {
  get<T>(key: string): T | null
  set(key: string, value: unknown): void
}

const HISTORY_KEY = "18mh03.searchHistory.v1"
const HISTORY_LIMIT = 12

export function loadSearchHistory(): string[] {
  try { return Storage.get<string[]>(HISTORY_KEY) ?? [] } catch { return [] }
}

/** Prepend `word`, de-duplicate, cap the list, persist, return the new list. */
export function rememberSearch(history: string[], word: string): string[] {
  const next = [word, ...history.filter(entry => entry !== word)]
    .slice(0, HISTORY_LIMIT)
  try { Storage.set(HISTORY_KEY, next) } catch { /* ignore */ }
  return next
}
