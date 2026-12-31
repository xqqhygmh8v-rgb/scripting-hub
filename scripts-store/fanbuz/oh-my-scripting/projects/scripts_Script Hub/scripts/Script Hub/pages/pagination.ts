import { useRef, useState } from "scripting"

const PAGE_SIZE = 20
const PRELOAD_ROWS = 6

// Return individual List children. Keep the limit across data refreshes, but discard
// the old elements and their callbacks whenever the results change.
export function usePagedRows<T, View>(
  rows: T[], key: string,
  renderRow: (entry: T, onAppear?: () => void) => View,
  renderMore: (loadMore: () => void) => View,
): View[] {
  const current = useRef<{ key: string; rows: T[]; limit: number; views: View[] } | undefined>(undefined)
  const [, redraw] = useState(0)
  const previous = current.current
  if (!previous || previous.key !== key || previous.rows !== rows) {
    current.current = { key, rows, limit: previous?.key === key ? previous.limit : PAGE_SIZE, views: [] }
  }
  const page = current.current!
  const { limit, views } = page
  const more = rows.length > limit
  function loadMore() {
    // Several rows can appear together, or after a filter change.
    if (current.current !== page || page.limit !== limit || !more) return
    page.limit += PAGE_SIZE
    redraw((n) => n + 1)
  }
  while (views.length < Math.min(limit, rows.length)) {
    const index = views.length
    views.push(renderRow(rows[index], more && index >= limit - PRELOAD_ROWS ? loadMore : undefined))
  }
  return more ? [...views, renderMore(loadMore)] : views
}
