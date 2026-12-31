// Domain types and UI contracts: plain data plus the interfaces the
// UI is allowed to depend on. No imports from other layers.

export type Category = { id: number; name: string }
export type Comic = {
  bookID: number
  title: string
  author: string
  coverURL: string
  updatedAt: string
  latestChapter: number | null
}
export type Catalog = { page: number; totalPage: number; books: Comic[] }
export type Chapter = { id: number; title: string; number?: number }
export type ChapterPage = { totalPage: number; chapters: Chapter[] }
export type ReaderChapter = { chapter: Chapter; images: string[] }
export type ReaderOpening = { data: ReaderChapter } | { error: unknown }

export type ReadingRecord = {
  book: Comic
  chapter: Chapter
  page: number
  pageCount: number
  readAt: number
}

export type MainTab = "home" | "history" | "profile"
export type CatalogEntry = {
  data?: Catalog
  loading?: boolean
  error?: string
  needsLogin?: boolean
}

export type ChapterDirectory = {
  totalPage: number
  pages: Map<number, Chapter[]>
  chapters: Chapter[]
  index: Map<number, { offset: number; page: number }>
}
export type ChapterDirectoryCache = Map<number, ChapterDirectory>

export type ImageTiming = {
  queuedAt: number
  startedAt?: number
  receivedAt?: number
  processingAt?: number
  finishedAt?: number
  outcome?: "ready" | "failed" | "cancelled"
}

export type ReaderPage = {
  id: string
  url: string
  chapter: Chapter
  number: number
  count: number
}

/** Contract the UI uses for covers; implemented in services/cover-cache. */
export type CoverLoader = {
  watch(url: string): {
    promise: Promise<UIImage | null>
    release: () => void
  }
}
