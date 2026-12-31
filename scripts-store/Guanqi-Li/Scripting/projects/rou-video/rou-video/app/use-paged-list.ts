// App layer （调度）: pagination state machine for list pages.
// First load when the tab becomes active / resetKey changes, append
// with de-duplication, error kept for tap-to-retry. Fetching itself
// is injected (site-api via the container); rendering is
// ui/components/PagedListView.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../domain/format"
import type { Item, PageResult } from "../domain/types"

export function usePagedList({ active, resetKey, fetchPage }: {
  active: boolean
  resetKey: string
  fetchPage: (page: number) => Promise<PageResult>
}) {
  const items = useObservable<Item[]>([])
  const page = useObservable(0)
  const total = useObservable(0)
  const loading = useObservable(false)
  const error = useObservable("")
  const startedFor = useRef("")
  const fetchRef = useRef(fetchPage)
  fetchRef.current = fetchPage

  async function load(nextPage: number) {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      const result = await fetchRef.current(nextPage)
      const merged = nextPage > 1 ? [...items.value, ...result.items] : result.items
      const seen = new Set<string>()
      items.setValue(merged.filter(item => {
        if (seen.has(item.id)) return false
        seen.add(item.id)
        return true
      }))
      page.setValue(nextPage)
      total.setValue(result.total || items.value.length)
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    if (active && startedFor.current !== resetKey) {
      startedFor.current = resetKey
      items.setValue([])
      page.setValue(0)
      total.setValue(0)
      void load(1)
    }
  }, [active, resetKey])

  const hasMore = items.value.length > 0 &&
    (total.value === 0 || items.value.length < total.value)

  return {
    items: items.value,
    loading: loading.value,
    error: error.value,
    hasMore,
    onRetry: () => void load(1),
    onLoadMore: () => { if (!loading.value) void load(page.value + 1) },
  }
}
