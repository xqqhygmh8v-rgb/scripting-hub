// Domain types and service contracts: plain data + the interfaces
// the UI is allowed to depend on. No imports from other layers.
// Shapes mirror the legacy core.ts parser output; services/site-api
// is the only place that touches core.ts and hands these out.

export type Kind = "comic" | "novel" | "cartoon" | "drama" | "mv"

export type Item = {
  kind: Kind
  id: string
  title: string
  cover: string
  badge: string
  meta: string
  path: string
}

export type Chapter = { n: number; label: string; path: string }
export type Episode = { n: number; id: string; path: string }

export type Detail = {
  title: string
  cover: string
  intro: string
  status: string
  updated: string
  author: string
  tags: string[]
  chapters: Chapter[]
  stream: string
  playScript: string
  episodes: Episode[]
  recommend: Item[]
  notFound: boolean
}

export type FilterOption = {
  label: string; href?: string; key?: string; value?: string
}
export type FilterRow = { name: string; label: string; options: FilterOption[] }
export type TagOption = { label: string; href: string; count: string }
export type TagGroup = { title: string; tags: TagOption[] }

export type TabKey = "home" | Kind
export type TabDef = {
  key: TabKey; title: string; icon: string; path: string; cols: number
}

export const KIND_LABEL: Record<Kind, string> = {
  comic: "漫画", cartoon: "动漫", drama: "短剧", novel: "小说", mv: "视频",
}

export type ThumbImage = {
  width: number; height: number
  preparingThumbnail?(size: { width: number; height: number }): ThumbImage | null
}

export type LoadedImage = {
  path: string
  width: number
  height: number
  image?: ThumbImage
}

/** Contract the UI uses for covers; implemented in services/image-loader. */
export type ImageLoader = {
  /** Synchronous cache peek (memory / thumb / disk), null when not cached. */
  peek(url: string, height?: number): LoadedImage | null
  load(url: string, needSize?: boolean): Promise<LoadedImage | null>
  /** Move a queued image to the front of the load queue. */
  boost(url: string): void
}

export type PlayerSession = {
  player: unknown
  dispose(): void
}

export type PlayerCreateResult =
  | { kind: "ready"; session: PlayerSession }
  | { kind: "error"; message: string; dispose(): void }
  | { kind: "unavailable" }

/** Contract the UI uses for playback; implemented in services/player. */
export type PlayerFactory = {
  create(
    stream: string,
    onError: (message: string) => void,
  ): Promise<PlayerCreateResult>
}
