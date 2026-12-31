import type { OnlineBlockedKeywordScope } from "../comic-ui-utils"
import type {
  ComicSourceAdapter, OnlineAuth, OnlineChapter, OnlineComic, OnlineComicDetails,
  OnlineProgressIdentity, PageItem,
} from "../types"

// Stable agreement between the detail container (app), its controller and the
// pure detail view: services arrive as callbacks, never as imports in ui/.
export type ComicDetailProps = {
  auth: OnlineAuth
  adapter: ComicSourceAdapter
  comicId: string
  onReadingUpdate?: () => void
  onCollectionUpdate?: () => void
  blockedKeywords?: string[]
  onBlockKeyword?: (keyword: string, scope?: OnlineBlockedKeywordScope) => void
  onManageBlockedKeywords?: () => void
  onCloseSource?: () => void
  dialog: {
    alert: (params: { title: string; message: string }) => Promise<void>
  }
  normalizeOnlineThumbUrl: (thumb: any, host?: any) => string
  cacheOnlineImage: (url: string, namespace: string, fileName: string) => Promise<string>
  buildOnlineReaderProgressKey: (identity: OnlineProgressIdentity) => string
  getOnlineChapterProgress: (identity: OnlineProgressIdentity) => { lastReadAt: number; lastPage: number; totalPages: number }
  getOnlineChapterProgressLabel: (identity: OnlineProgressIdentity, chapter: OnlineChapter) => string
  pushOnlineReadingHistory: (record: any) => void
  getContinueChapter: (sourceId: string, comicId: string, chapters: OnlineChapter[]) => OnlineChapter | null
  getOnlineComicBlockedKeywordHits: (comic: OnlineComicDetails, blockedKeywords: string[]) => string[]
  filterComic: (comic: OnlineComic, blockedKeywords: string[]) => boolean
  formatRelativeTime: (timestamp: number) => string
  presentReaderFullScreen: (element: any) => Promise<void>
  renderReaderView: (params: {
    fileName: string
    title: string
    progressStorageKey: string
    onlineProgress: any
    onProgressUpdate?: () => void
    initialPages: PageItem[]
    chapters: OnlineChapter[]
    selectedChapter: OnlineChapter
    loadChapterPages: (chapter: OnlineChapter) => Promise<PageItem[]>
  }) => any
  renderSearchResultsView: (params: {
    auth: OnlineAuth
    adapter: ComicSourceAdapter
    keyword: string
    title: string
    onReadingUpdate?: () => void
    onCollectionUpdate?: () => void
    blockedKeywords?: string[]
    onBlockKeyword?: (keyword: string, scope?: OnlineBlockedKeywordScope) => void
    onManageBlockedKeywords?: () => void
    onCloseSource?: () => void
  }) => any
  renderCollectionView: (params: {
    auth: OnlineAuth
    adapter: ComicSourceAdapter
    title: string
    description: string
    eyebrow: string
    statusText: string
    comics: OnlineComic[]
    total: number
    pageSize: number
    onReadingUpdate?: () => void
    onCollectionUpdate?: () => void
    blockedKeywords?: string[]
    onBlockKeyword?: (keyword: string, scope?: OnlineBlockedKeywordScope) => void
    onManageBlockedKeywords?: () => void
    onCloseSource?: () => void
  }) => any
  renderRecommendationList: (comics: OnlineComic[]) => any
}
