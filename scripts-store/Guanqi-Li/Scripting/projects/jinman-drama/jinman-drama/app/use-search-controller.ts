// App layer (调度): search flow, paging, and history rules.

import { useEffect, useObservable } from "scripting"
import { errorText } from "../domain/format"
import type { Item } from "../domain/types"
import { hideKeyboard } from "../platform/runtime"
import { searchDramas } from "../services/drama-api"
import { imageLoader } from "../services/image-loader"
import { loadSearchHistory, rememberSearch } from "../services/search-history"
import type { SearchViewProps } from "../ui/pages/SearchView"

type SearchController = Omit<
  SearchViewProps, "detailPresented" | "detailContent" |
  "onDetailPresentedChange" | "onClose"
> & {
  detailItem: Item | null
  setDetailItem: (item: Item | null) => void
}

export function useSearchController(): SearchController {
  const keyword = useObservable("")
  const items = useObservable<Item[]>([])
  const page = useObservable(0)
  const total = useObservable(0)
  const loading = useObservable(false)
  const error = useObservable("")
  const searched = useObservable(false)
  const activeKeyword = useObservable("")
  const history = useObservable<string[]>([])
  const detailItem = useObservable<Item | null>(null)

  useEffect(() => {
    history.setValue(loadSearchHistory())
  }, [])

  async function search(word: string, nextPage: number) {
    const clean = word.trim()
    if (!clean || loading.value) return
    hideKeyboard()
    if (nextPage === 1) activeKeyword.setValue(clean)
    loading.setValue(true)
    error.setValue("")
    searched.setValue(true)
    try {
      const result = await searchDramas(clean, nextPage)
      items.setValue(nextPage > 1 ? [...items.value, ...result.items] : result.items)
      page.setValue(nextPage)
      total.setValue(result.totalCount || items.value.length)
      if (nextPage === 1) {
        history.setValue(rememberSearch(history.value, clean))
      }
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  return {
    keyword: keyword.value,
    items: items.value,
    loading: loading.value,
    error: error.value,
    searched: searched.value,
    history: history.value,
    hasMore: items.value.length > 0 && items.value.length < total.value,
    loader: imageLoader,
    onKeywordChange: value => keyword.setValue(value),
    onSearch: () => void search(keyword.value, 1),
    onPickHistory: word => {
      keyword.setValue(word)
      void search(word, 1)
    },
    onOpenItem: item => detailItem.setValue(item),
    onRetry: () => void search(activeKeyword.value || keyword.value, 1),
    onLoadMore: () => {
      if (!loading.value) void search(activeKeyword.value, page.value + 1)
    },
    onLoadMoreVisible: () => {
      if (!error.value) void search(activeKeyword.value, page.value + 1)
    },
    detailItem: detailItem.value,
    setDetailItem: item => detailItem.setValue(item),
  }
}
