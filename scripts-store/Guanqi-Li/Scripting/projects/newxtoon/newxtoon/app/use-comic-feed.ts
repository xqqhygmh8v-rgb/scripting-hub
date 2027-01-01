// app/use-comic-feed.ts — 调度层：作品列表的分页/筛选/竞态，UI 只拿状态和意图。

import { useEffect, useRef, useState } from "scripting"
import type { Comic, FilterOptions, ListParams } from "../domain/types"
import { loadComicList } from "../services/client"

export const DEFAULT_PARAMS: ListParams = {
  category: "",
  sort: "",
  weekday: "",
  status: "",
  genre: "",
  platform: "",
  query: "",
}

export function useComicFeed(initial: ListParams) {
  const [comics, setComics] = useState<Comic[]>([])
  const [params, setParams] = useState<ListParams>(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [hasMore, setHasMore] = useState(true)
  const [total, setTotal] = useState(0)
  const [filters, setFilters] = useState<FilterOptions>({ genres: [], platforms: [] })
  const pageRef = useRef(1)
  const generationRef = useRef(0)
  const loadingRef = useRef(false)

  async function load(nextPage: number, nextParams: ListParams) {
    if (loadingRef.current && nextPage > 1) return
    const generation = ++generationRef.current
    loadingRef.current = true
    setLoading(true)
    setError("")
    try {
      const result = await loadComicList(nextPage, nextParams)
      if (generation !== generationRef.current) return // 过期响应丢弃
      setHasMore(result.comics.length >= 12)
      if (result.total > 0) setTotal(result.total)
      if (result.filters.genres.length > 0 || result.filters.platforms.length > 0) {
        setFilters(result.filters)
      }
      if (result.comics.length === 0 && nextPage === 1) {
        setError(nextParams.query ? "没搜到作品，换个关键词试试。" : "这一页没解析到作品。")
      }
      setComics((prev) => {
        if (nextPage === 1) return result.comics
        const ids = new Set(prev.map((comic) => comic.id))
        return [...prev, ...result.comics.filter((comic) => !ids.has(comic.id))]
      })
      pageRef.current = nextPage
      setParams(nextParams)
    } catch (e) {
      if (generation !== generationRef.current) return
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (generation === generationRef.current) {
        loadingRef.current = false
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    load(1, initial)
  }, [])

  return {
    comics,
    params,
    loading,
    error,
    hasMore,
    total,
    filters,
    reload: (nextParams: ListParams) => load(1, nextParams),
    loadMore: () => {
      if (hasMore) load(pageRef.current + 1, params)
    },
    retry: () => load(pageRef.current, params),
  }
}
