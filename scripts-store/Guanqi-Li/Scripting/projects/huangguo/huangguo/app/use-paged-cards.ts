// App layer (调度): generic paged-list state machine shared by
// card lists and the topics list. First load runs when the page
// becomes active for a new resetKey; load-more de-duplicates by key.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../domain/format"

export type PagedState<T> = {
  items: T[]
  loading: boolean
  loadingMore: boolean
  error: string
  moreError: string
  hasMore: boolean
  showEmpty: boolean
  onRefresh: () => Promise<void>
  onRetry: () => void
  onRetryMore: () => void
  onLoadMore: () => void
}

export function usePagedCards<T>(options: {
  active: boolean
  resetKey: string
  fetchPage: (page: number) => Promise<{ items: T[]; hasMore: boolean }>
  keyOf: (item: T) => string
}): PagedState<T> {
  const { active, resetKey, fetchPage, keyOf } = options
  const items = useObservable<T[]>([])
  const page = useObservable(0)
  const hasMore = useObservable(false)
  const loading = useObservable(false)
  const loadingMore = useObservable(false)
  const error = useObservable("")
  const moreError = useObservable("")
  const startedKey = useRef("")
  const generation = useRef(0)

  async function loadFirst() {
    const gen = ++generation.current
    loading.setValue(true)
    error.setValue("")
    moreError.setValue("")
    try {
      const result = await fetchPage(1)
      if (gen !== generation.current) return
      items.setValue(result.items)
      page.setValue(1)
      hasMore.setValue(result.hasMore)
    } catch (caught) {
      if (gen === generation.current) error.setValue(errorText(caught))
    } finally {
      if (gen === generation.current) loading.setValue(false)
    }
  }

  async function loadMore() {
    if (!hasMore.value || loading.value || loadingMore.value || moreError.value) return
    const gen = generation.current
    const nextPage = page.value + 1
    loadingMore.setValue(true)
    try {
      const result = await fetchPage(nextPage)
      if (gen !== generation.current) return
      const seen = new Set(items.value.map(keyOf))
      items.setValue([
        ...items.value,
        ...result.items.filter(item => !seen.has(keyOf(item))),
      ])
      page.setValue(nextPage)
      hasMore.setValue(result.hasMore && result.items.length > 0)
    } catch (caught) {
      if (gen === generation.current) moreError.setValue(errorText(caught))
    } finally {
      if (gen === generation.current) loadingMore.setValue(false)
    }
  }

  useEffect(() => {
    if (active && startedKey.current !== resetKey) {
      startedKey.current = resetKey
      void loadFirst()
    }
  }, [active, resetKey])

  return {
    items: items.value,
    loading: loading.value,
    loadingMore: loadingMore.value,
    error: error.value,
    moreError: moreError.value,
    hasMore: hasMore.value,
    showEmpty: !items.value.length && startedKey.current === resetKey,
    onRefresh: () => {
      startedKey.current = resetKey
      return loadFirst()
    },
    onRetry: () => void loadFirst(),
    onRetryMore: () => {
      moreError.setValue("")
      void loadMore()
    },
    onLoadMore: () => void loadMore(),
  }
}
