// App layer (调度): one section tab's paging state and load flow.
// First load happens when the tab first becomes active.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../domain/format"
import type { Item } from "../domain/types"
import { fetchSectionPage } from "../services/drama-api"
import { imageLoader } from "../services/image-loader"
import type { SectionViewProps } from "../ui/pages/SectionView"

export function useSectionController(
  sectionId: number,
  active: boolean,
  onOpenItem: (item: Item) => void,
): SectionViewProps {
  const items = useObservable<Item[]>([])
  const page = useObservable(0)
  const total = useObservable(0)
  const loading = useObservable(false)
  const error = useObservable("")
  const started = useRef(false)

  async function load(nextPage: number) {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      const result = await fetchSectionPage(sectionId, nextPage)
      items.setValue(nextPage > 1 ? [...items.value, ...result.items] : result.items)
      page.setValue(nextPage)
      total.setValue(result.totalCount || items.value.length)
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    if (active && !started.current) {
      started.current = true
      void load(1)
    }
  }, [active])

  return {
    items: items.value,
    loading: loading.value,
    error: error.value,
    hasMore: items.value.length > 0 && items.value.length < total.value,
    loader: imageLoader,
    onOpenItem,
    onRetry: () => void load(1),
    onLoadMore: () => { if (!loading.value) void load(page.value + 1) },
    onLoadMoreVisible: () => {
      if (!error.value) void load(page.value + 1)
    },
  }
}
