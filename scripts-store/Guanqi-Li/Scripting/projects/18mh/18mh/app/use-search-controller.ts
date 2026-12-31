// App layer (调度): search flow, paging, and history rules.

import { useMemo, useObservable } from "scripting"
import { errorText } from "../domain/format"
import type { Item } from "../domain/types"
import { hideKeyboard } from "../platform/runtime"
import { imageLoader } from "../services/image-loader"
import {
  loadSearchHistory, rememberSearch,
} from "../services/search-history"
import { fetchSearch } from "../services/site-api"
import type { SearchKind, SearchViewProps } from "../ui/pages/SearchView"

type SearchController = Omit<
  SearchViewProps, "detailPresented" | "detailContent" |
  "onDetailPresentedChange" | "onClose"
> & {
  detailItem: Item | null
  setDetailItem: (item: Item | null) => void
}

export function useSearchController(): SearchController {
  const keyword = useObservable("")
  const kind = useObservable<SearchKind>("all")
  const items = useObservable<Item[]>([])
  const loading = useObservable(false)
  const settledY = useObservable(0)
  const error = useObservable("")
  const page = useObservable(0)
  const total = useObservable(1)
  const searched = useObservable("")
  const initialHistory = useMemo(() => loadSearchHistory(), [])
  const history = useObservable<string[]>(initialHistory)
  const detailItem = useObservable<Item | null>(null)

  async function search(word: string, targetKind: SearchKind, nextPage: number) {
    const clean = word.trim()
    if (!clean || loading.value) return
    hideKeyboard()
    loading.setValue(true)
    error.setValue("")
    try {
      const result = await fetchSearch(targetKind, clean, nextPage)
      total.setValue(result.total)
      page.setValue(nextPage)
      searched.setValue(clean)
      if (nextPage <= 1) {
        items.setValue(result.cards)
        history.setValue(rememberSearch(history.value, clean))
      } else {
        const seen = new Set(items.value.map(item => `${item.kind}/${item.id}`))
        items.setValue([...items.value,
          ...result.cards.filter(card => !seen.has(`${card.kind}/${card.id}`))])
      }
      if (!result.cards.length && nextPage <= 1) error.setValue("没有找到相关内容")
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  return {
    keyword: keyword.value,
    kind: kind.value,
    items: items.value,
    loading: loading.value,
    error: error.value,
    searched: searched.value,
    history: history.value,
    page: page.value,
    total: total.value,
    settledY: settledY.value,
    loader: imageLoader,
    detailItem: detailItem.value,
    setDetailItem: item => detailItem.setValue(item),
    onKeywordChange: value => keyword.setValue(value),
    onSubmit: () => void search(keyword.value, kind.value, 1),
    onPickKind: next => {
      kind.setValue(next)
      if (searched.value) void search(searched.value, next, 1)
    },
    onPickHistory: word => {
      keyword.setValue(word)
      void search(word, kind.value, 1)
    },
    onOpenItem: item => detailItem.setValue(item),
    onRetry: () => void search(searched.value, kind.value, 1),
    onLoadMore: () => void search(searched.value, kind.value, page.value + 1),
    onScrollY: y => settledY.setValue(y),
  }
}
