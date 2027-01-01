// domain/types.ts — 纯类型约定，各层只通过这些类型对话，不互相 import 实现。

export type Comic = {
  id: string
  title: string
  cover: string
  latest: string
  rank?: number // 首页人气新作榜排名
  platform?: string // 平台名（韩文原文，显示时翻译）
  categoryLabel?: string // 일반/성인/BL·GL
}

export type Chapter = {
  comicId: string
  chapterId: string
  title: string
}

export type ChapterPage = {
  title: string
  images: string[]
  prev: Chapter | null
  next: Chapter | null
  htmlLength: number
}

export type ListParams = {
  category: string // ""=일반, "BL·GL", "성인"
  sort: string // ""=최신순, "popular"=인기순
  weekday: string // ""=全部, 월/화/수/목/금/토/일/완결
  status: string // ""=全部, 연재중/완결/휴재
  genre: string // ""=全部, 类型 ID（详细筛选里解析）
  platform: string // ""=全部, 平台 slug
  query: string // 非空时走搜索
}

export type DetailInfo = {
  description: string
  cover: string
  author: string
  platform: string
  categoryLabel: string
  tags: string[]
  schedule: string // 如 금·토·일요일 연재
  status: string // 연재중/완결/휴재
}

export type FilterOption = { value: string; label: string }
export type FilterOptions = { genres: FilterOption[]; platforms: FilterOption[] }

export type HistoryEntry = {
  comic: Comic
  chapter: Chapter
  page: number // 上次读到的页序（从 0 起）
  at: number
}
