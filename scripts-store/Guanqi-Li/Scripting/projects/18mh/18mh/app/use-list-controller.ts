// App layer (调度): one list tab's paging, filter-selection rules,
// and load flow. Filter rows combine by rebuilding the URL from each
// row's current pick; link rows (category/tag/sort) are mutually
// exclusive on the site, parameter rows combine freely.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../domain/format"
import type {
  FilterOption, FilterRow, Item, TabDef,
} from "../domain/types"
import { imageLoader } from "../services/image-loader"
import { fetchListPage } from "../services/site-api"
import type { ListViewProps } from "../ui/pages/ListView"
import { pageCache, pendingTagRef } from "./cache"

type ListController = Omit<ListViewProps, "onOpenTagPicker"> & {
  pickTag: (label: string, href: string) => void
}

export function useListController(
  tab: TabDef,
  active: boolean,
  epoch: number,
  resetSignal: number,
  onOpenItem: (item: Item) => void,
): ListController {
  const cached = pageCache.get(tab.key)
  const items = useObservable<Item[]>(cached?.items ?? [])
  const loading = useObservable(false)
  const settledY = useObservable(0)
  const error = useObservable("")
  const page = useObservable(cached?.page ?? 0)
  const total = useObservable(cached?.total ?? 1)
  const started = useRef(!!cached)
  const lastEpoch = useRef(epoch)
  const filters = useObservable<FilterRow[]>(cached?.filters ?? [])
  const pending = pendingTagRef.current?.kind === tab.key
    ? pendingTagRef.current : null
  if (pending) pendingTagRef.current = null
  const selected = useObservable<Record<string, string>>(
    pending ? { tag: pending.label } : cached?.selected ?? {})
  const basePath = useRef(pending
    ? `/${tab.key}/tag/${encodeURIComponent(pending.label)}`
    : cached?.basePath ?? tab.path)
  const query = useRef<Record<string, string>>(cached?.query ?? {})
  const rowSel = useRef<Record<string, FilterOption>>(pending
    ? { tag: { label: pending.label, href: `/${tab.key}/tag/${encodeURIComponent(pending.label)}` } }
    : cached?.rowSel ?? {})

  function rebuildFilterUrl() {
    // 同一行后选替换先选，不同行组合；每次从各行当前选择重建网址
    const hrefOf = (row: string) => {
      const o = rowSel.current[row]
      return o?.href && o.label !== "全部" ? o.href : ""
    }
    basePath.current = hrefOf("tag") || hrefOf("category") || hrefOf("sort") || tab.path
    const nextQuery: Record<string, string> = {}
    for (const o of Object.values(rowSel.current)) {
      if (o.key && o.value) nextQuery[o.key] = o.value
    }
    query.current = nextQuery
  }

  // 分类/标签/排序的链接选项在原站是整页跳转、互斥（服务端不认组合）：
  // 点了其中一行的链接选项，其它链接行的高亮复位到默认，避免亮着却不生效；
  // 状态/字数/时长/字幕等参数行可与链接行任意组合，不受影响。
  function applyPick(rowName: string, option: FilterOption) {
    const nextSelected = { ...selected.value, [rowName]: option.label }
    const nextRowSel = { ...rowSel.current, [rowName]: option }
    const isPathPick = !!option.href && option.label !== "全部"
    if (isPathPick) {
      for (const row of filters.value) {
        if (row.name === rowName) continue
        if (nextRowSel[row.name]?.href) {
          delete nextRowSel[row.name]
          nextSelected[row.name] = row.options[0].label
        }
      }
    }
    rowSel.current = nextRowSel
    selected.setValue(nextSelected)
    rebuildFilterUrl()
  }

  function saveCache() {
    pageCache.set(tab.key, {
      items: items.value, page: page.value, total: total.value,
      filters: filters.value, selected: selected.value,
      basePath: basePath.current, query: query.current, rowSel: rowSel.current,
    })
  }

  const reloadPending = useRef(false)
  async function load(nextPage: number, append: boolean) {
    if (loading.value) {
      if (!append) reloadPending.current = true
      return
    }
    loading.setValue(true)
    error.setValue("")
    try {
      const result = await fetchListPage({
        tabKey: tab.key,
        basePath: basePath.current,
        query: query.current,
        page: nextPage,
        wantFilters: !filters.value.length,
      })
      if (result.filters) filters.setValue(result.filters)
      total.setValue(result.total)
      page.setValue(nextPage)
      if (append) {
        const seen = new Set(items.value.map(item => `${item.kind}/${item.id}`))
        items.setValue([...items.value,
          ...result.cards.filter(card => !seen.has(`${card.kind}/${card.id}`))])
      } else {
        items.setValue(result.cards)
      }
      saveCache()
      if (!result.cards.length && !append) error.setValue("没有解析到内容，站点可能改版了")
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
      if (reloadPending.current) {
        reloadPending.current = false
        void load(1, false)
      }
    }
  }

  useEffect(() => {
    if (active && !started.current) {
      started.current = true
      void load(1, false)
    }
  }, [active])

  const lastReset = useRef(resetSignal)
  useEffect(() => {
    if (resetSignal !== lastReset.current) {
      lastReset.current = resetSignal
      selected.setValue({})
      rowSel.current = {}
      basePath.current = tab.path
      query.current = {}
      void load(1, false)
    }
  }, [resetSignal])

  useEffect(() => {
    if (epoch !== lastEpoch.current) {
      lastEpoch.current = epoch
      if (pendingTagRef.current?.kind === tab.key) {
        basePath.current = `/${tab.key}/tag/${encodeURIComponent(pendingTagRef.current.label)}`
        selected.setValue({ tag: pendingTagRef.current.label })
        rowSel.current = {
          tag: { label: pendingTagRef.current.label, href: basePath.current },
        }
        query.current = {}
        pendingTagRef.current = null
      }
      started.current = true
      void load(1, false)
    }
  }, [epoch])

  return {
    tab,
    filters: filters.value,
    selected: selected.value,
    items: items.value,
    loading: loading.value,
    error: error.value,
    page: page.value,
    total: total.value,
    settledY: settledY.value,
    loader: imageLoader,
    onPickFilter: (rowName, option) => {
      applyPick(rowName, option)
      saveCache()
      void load(1, false)
    },
    pickTag: (label, href) => {
      applyPick("tag", { label, href })
      void load(1, false)
    },
    onOpenItem,
    onRetry: () => void load(1, false),
    onLoadMore: () => void load(page.value + 1, true),
    onScrollY: y => settledY.setValue(y),
  }
}
