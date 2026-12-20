// ============================================================
// Otokon Source Interface
// 对应 Shared/Sources/Source.swift + 官方 Runner.Source 协议
// ============================================================

import {
  Manga, Chapter, Page, FilterBase, Listing,
  MangaPageResult, ImageRequest, DeepLink,
  SourceInfo, SourceContentRating, SourceFilter, SourceFilterValue,
} from "../types/index"

/**
 * Source 抽象基类 — 对应官方 Runner.Source 协议
 * 替代原生源的 WASM-based source system
 */
export abstract class Source {
  abstract readonly id: string
  abstract readonly name: string
  abstract readonly lang: string
  abstract readonly version: number
  abstract readonly nsfw: number
  readonly url?: string

  // --- 原始 Source 信息 ---
  toSourceInfo(): SourceInfo {
    return {
      sourceId: this.id,
      name: this.name,
      languages: [this.lang],
      version: this.version,
      contentRating: this.nsfw > 0 ? SourceContentRating.Nsfw
        : this.nsfw < 0 ? SourceContentRating.Suggestive
          : SourceContentRating.Safe,
      external: true,
    }
  }

  // ============ 核心方法 ============

  /**
   * 获取 manga 列表（带过滤器和分页）
   * 对应 Source.getMangaList
   */
  abstract getMangaList(filters: FilterBase[], page: number): Promise<MangaPageResult>

  /**
   * 获取 manga 详情
   * 对应 Source.getMangaDetails
   */
  abstract getMangaDetails(manga: Manga): Promise<Manga>

  /**
   * 获取章节列表
   * 对应 Source.getChapterList
   */
  abstract getChapterList(manga: Manga): Promise<Chapter[]>

  /**
   * 获取章节页面列表
   * 对应 Source.getPageList
   */
  abstract getPageList(chapter: Chapter, manga: Manga, preferDataSaver?: boolean): Promise<Page[]>

  /**
   * 获取图片请求（用于自定义 headers 等）
   * 对应 Source.getImageRequest
   */
  async getImageRequest(url: string): Promise<ImageRequest> {
    return { id: 0, url, method: "GET" }
  }

  // ============ 可选方法 ============

  /**
   * 搜索 manga
   * 对应 Source.fetchSearchManga
   */
  async searchManga(
    query: string,
    page: number = 1,
    _filters?: SourceFilterValue[],
  ): Promise<MangaPageResult> {
    // Default: use listing with title filter
    return { manga: [], hasNextPage: false }
  }

  /**
   * 获取 listings（如 "Latest", "Popular" 等）
   * 对应 Source.listings
   */
  getListings(): Listing[] {
    return []
  }

  /**
   * 获取 listing 的 manga 列表
   * 对应 Source.getMangaListing
   */
  async getMangaListing(listing: Listing, page: number = 1): Promise<MangaPageResult> {
    return this.getMangaList([], page)
  }

  /**
   * 获取过滤器
   * 对应 Source.getFilters
   */
  async getFilters(): Promise<FilterBase[]> {
    return []
  }

  async getSourceFilters(): Promise<SourceFilter[]> {
    return []
  }

  async processCoverImage(
    _bytes: Uint8Array,
    _url?: string,
    _headers?: Record<string, string>,
  ): Promise<Uint8Array | null> {
    return null
  }

  async getPageDescription(_page: Page): Promise<string | null> {
    return _page.description || null
  }

  async getAlternateCovers(_manga: Manga): Promise<string[]> {
    return []
  }

  async getBaseUrl(): Promise<string | null> {
    return null
  }

  async getSourceSettings(): Promise<any[] | null> {
    return null
  }

  async getHome(): Promise<any | null> {
    return null
  }

  async handleNotification(_notification: string): Promise<void> {}

  /**
   * 处理 URL（用于 deep link）
   * 对应 Source.handleUrl
   */
  async handleUrl(url: string): Promise<DeepLink | null> {
    return null
  }

  /**
   * 图片请求所需请求头（如 Referer）
   */
  getImageHeaders(): Record<string, string> {
    return {}
  }

  /**
   * 源侧页面图片处理（对应官方 Runner process_page_image）
   * 返回处理后的图片字节；返回 null 表示不处理或处理失败，使用原图。
   */
  async processPageImage(
    _page: Page,
    _bytes: Uint8Array,
    _headers?: Record<string, string>,
  ): Promise<Uint8Array | null> {
    return null
  }

  /**
   * 初始化源
   * 对应 Source.initialize
   */
  async initialize(): Promise<void> {}

  /**
   * 更新 manga（获取最新章节列表等）
   * 对应 Source.getMangaUpdate
   */
  async getMangaUpdate(manga: Manga): Promise<Manga> {
    return this.getMangaDetails(manga)
  }
}
