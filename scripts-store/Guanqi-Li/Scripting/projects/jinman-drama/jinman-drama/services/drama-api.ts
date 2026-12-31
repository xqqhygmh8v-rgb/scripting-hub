// Service: drama data from the site API.
// Wraps the legacy core.ts (encrypted transport + normalization);
// callers get plain domain data and never touch the wire format.

import { apiCall, normalizeItem, thumbUrl } from "../core"
import type { DetailData, Item } from "../domain/types"

export type PageResult = {
  items: Item[]
  /** Raw total from the API; 0 when the API did not report one. */
  totalCount: number
}

async function fetchPage(
  path: string, params: Record<string, unknown>, errorMessage: string,
): Promise<PageResult> {
  const result = await apiCall(path, params)
  if (result.code !== 200) throw new Error(result.message || errorMessage)
  const items = ((result.data?.list ?? []) as any[]).map(normalizeItem)
  return { items, totalCount: Number(result.data?.total_count) || 0 }
}

export function fetchSectionPage(
  sectionId: number, page: number,
): Promise<PageResult> {
  return fetchPage(
    "/dramas/section-list", { section_id: sectionId, page }, "接口返回异常")
}

export function searchDramas(
  keyword: string, page: number,
): Promise<PageResult> {
  return fetchPage("/dramas/search", { keyword, page }, "搜索接口异常")
}

export async function fetchDetail(item: Item): Promise<DetailData> {
  const result = await apiCall("/dramas/detail", { id: Number(item.id) })
  if (result.code !== 200) throw new Error(result.message || "详情接口异常")
  const subject = result.data?.subject ?? {}
  const episodes = ((result.data?.episodes?.list ?? []) as any[]).map(entry => ({
    no: Number(entry.no) || 0,
    stream: String(entry.play_url?.encrypt_url ?? ""),
  }))
  const stream = String(result.data?.current_episode?.play_url?.encrypt_url ??
    episodes[0]?.stream ?? "")
  return {
    title: String(subject.title ?? item.title),
    cover: thumbUrl(subject.image) || item.cover,
    description: String(subject.description ?? ""),
    stream,
    streamStatus: stream ? "" : "拉不到播放地址（可能需要登录/VIP）",
    episodes,
  }
}
