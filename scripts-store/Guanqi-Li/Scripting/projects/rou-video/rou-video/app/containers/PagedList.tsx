// App container: wires the pagination controller to the list view.

import type { Item, PageResult } from "../../domain/types"
import { PagedListView } from "../../ui/components/PagedListView"
import { usePagedList } from "../use-paged-list"

export function PagedList({ active, resetKey, cols, header, fetchPage, onOpen }: {
  active: boolean
  resetKey: string
  cols: number
  header?: unknown
  fetchPage: (page: number) => Promise<PageResult>
  onOpen: (item: Item) => void
}) {
  const list = usePagedList({ active, resetKey, fetchPage })
  return <PagedListView
    header={header}
    items={list.items}
    cols={cols}
    loading={list.loading}
    error={list.error}
    hasMore={list.hasMore}
    onRetry={list.onRetry}
    onLoadMore={list.onLoadMore}
    onOpen={onOpen} />
}
