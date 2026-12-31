// Service facade for site data. App containers call this; the legacy
// core.ts (fetch + SSR parsing) stays behind it. URL building for each
// list/detail/search request lives here, not in pages.

import {
  fetchText, parseCards, parseCategoryPage, parseHome, parseSearchCounts,
  parseSearchHome, parseSeriesDetail, parseSeriesTags, parseSiblings,
  parseTotal, parseVideoDetail,
} from "../core"
import type {
  CategoryData, HomeData, PageResult, SearchCounts, SearchHome,
  SeriesDetail, TagCount, VideoDetail,
} from "../domain/types"

export const siteApi = {
  async videoDetail(id: string): Promise<VideoDetail> {
    return parseVideoDetail(await fetchText(`/v/${id}`))
  },

  async seriesDetail(id: string): Promise<SeriesDetail> {
    return parseSeriesDetail(await fetchText(`/s/${id}`))
  },

  async home(): Promise<HomeData> {
    return parseHome(await fetchText("/home"))
  },

  async category(): Promise<CategoryData> {
    const parsed = parseCategoryPage(await fetchText("/cat"))
    if (!parsed.main.length) throw new Error("分类数据解析失败")
    return parsed
  },

  async searchHome(): Promise<SearchHome> {
    return parseSearchHome(await fetchText("/search"))
  },

  async videoPage(chip: string, order: string, page: number): Promise<PageResult> {
    const path = chip
      ? `/t/${encodeURIComponent(chip)}?order=${order}&page=${page}`
      : `/v?order=${order}&page=${page}`
    const html = await fetchText(path)
    return { items: parseCards(html, "video"), total: parseTotal(html) }
  },

  async categoryPage(
    tag: string, order: string, page: number,
  ): Promise<PageResult & { siblings: TagCount[] }> {
    const html = await fetchText(
      `/t/${encodeURIComponent(tag)}?order=${order}&page=${page}`)
    return {
      items: parseCards(html, "video"),
      total: parseTotal(html),
      siblings: page === 1 ? parseSiblings(html) : [],
    }
  },

  async seriesPage(
    tag: string, status: string, sort: string, page: number,
  ): Promise<PageResult & { tags: TagCount[] }> {
    const params = new URLSearchParams()
    if (tag) params.set("tag", tag)
    if (status !== "all") params.set("f", status)
    if (sort !== "updated") params.set("s", sort)
    params.set("page", String(page))
    const html = await fetchText(`/series?${params.toString()}`)
    return {
      items: parseCards(html, "series"),
      total: parseTotal(html),
      tags: page === 1 ? parseSeriesTags(html) : [],
    }
  },

  async searchPage(
    keyword: string, tab: string, filter: string, sort: string, page: number,
  ): Promise<PageResult & { counts: SearchCounts | null }> {
    const params = new URLSearchParams()
    params.set("q", keyword)
    if (filter) params.set("t", filter)
    if (sort) params.set("sort", sort)
    if (tab === "series") params.set("tab", "series")
    params.set("page", String(page))
    const html = await fetchText(`/search?${params.toString()}`)
    return {
      items: parseCards(html, tab === "series" ? "series" : "video"),
      total: parseTotal(html),
      counts: page === 1 ? parseSearchCounts(html) : null,
    }
  },
}
