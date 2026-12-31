// Domain layer: plain data types shared by every layer.
// Extracted from legacy core.ts, which re-exports them so existing
// imports keep working. No layer imports.

export type Item = {
  id: string
  kind: "video" | "series"
  title: string
  cover: string
  badge: string      // 左上角标：720P / 本周更新 等
  duration: string   // 右下角标：时长 / 全 X 集
  meta: string       // 来源 · 播放量 · 时间
}

export type PageResult = { items: Item[]; total: number }

export type HomeSection = {
  title: string
  morePath: string
  items: Item[]
}
export type HomeData = {
  watching: Item[]   // 大家正在看（剧集大卡）
  sections: HomeSection[]
}

export type VideoDetail = {
  title: string
  meta: string
  tags: string[]       // 繁体原名（请求用），显示时转简
  description: string  // 空表示无简介
  related: Item[]
  watching: Item[]
  chase: Item[]        // 猜你想追（剧集）
}

export type Episode = { id: string; no: number; label: string }

export type SeriesDetail = {
  title: string
  cover: string
  meta: string
  description: string
  tags: string[]
  episodes: Episode[]
  similar: Item[]
}

export type CatMain = { id: string; count: number; kids: number; cover: string }
export type CatTag = { id: string; count: number }
export type CatGroup = { parent: string; tags: CatTag[] }
export type CategoryData = {
  main: CatMain[]
  genre: CatTag[]
  groups: CatGroup[]
}

export type SearchHome = { hot: string[]; weekly: Item[] }
export type SearchCounts = { videos: number; series: number }
export type TagCount = { id: string; count: string }
