// ============================================================
// Otokon Type Definitions
// 1:1 mapping of official Swift models to TypeScript
// 对应: Shared/Models/ + 官方 Runner 协议
// ============================================================

// --- Manga ---
// 对应 Shared/Models/Manga.swift + 官方 Runner.Manga

export enum MangaStatus {
  Unknown = 0,
  Ongoing = 1,
  Completed = 2,
  Cancelled = 3,
  Hiatus = 4,
}

export enum ContentRating {
  Safe = "safe",
  Suggestive = "suggestive",
  Nsfw = "nsfw",
}

export enum Viewer {
  Default = 0,
  Rtl = 1,        // right-to-left (manga)
  Ltr = 2,        // left-to-right (comics)
  Vertical = 3,
  Webtoon = 4,
}

export enum ReadingMode {
  Default = "default",
  Rtl = "rtl",
  Ltr = "ltr",
  Vertical = "vertical",
  Webtoon = "webtoon",
  Continuous = "continuous",
}

export interface Manga {
  sourceKey: string
  key: string
  title: string
  cover?: string           // cover image URL
  artists?: string[]
  authors?: string[]
  description?: string
  url?: string
  tags?: string[]
  status: MangaStatus
  contentRating: ContentRating
  viewer: Viewer
  updateStrategy?: string
  nextUpdateTime?: number
  chapters?: Chapter[]
}

// --- Chapter ---
// 对应 Shared/Models/ChapterIdentifier.swift + 官方 Runner.Chapter

export interface Chapter {
  key: string
  title?: string
  chapterNumber?: number
  volumeNumber?: number
  dateUploaded?: number     // timestamp
  scanlators?: string[]
  url?: string
  language?: string
  thumbnail?: string
  locked?: boolean
}

export interface ChapterIdentifier {
  sourceKey: string
  mangaKey: string
  chapterKey: string
}

// --- Page ---
// 对应官方 Runner.Page

export interface PageImageRequest {
  url: string
  method?: string
  headers?: Record<string, string>
  bodyBase64?: string | null
}

export interface Page {
  key: string
  index: number
  imageURL?: string
  base64?: string
  isTextPage?: boolean
  hasDescription?: boolean
  description?: string
  text?: string             // extracted text for text reader
  headers?: Record<string, string>
  context?: Record<string, string>   // 源返回的原始页面上下文（用于源侧图片处理）
  imageRequest?: PageImageRequest     // 源侧改写的图片请求
}

// --- Source Info ---
// 对应 Shared/Models/SourceInfo.swift

export enum SourceContentRating {
  Safe = "safe",
  Suggestive = "suggestive",
  Nsfw = "nsfw",
}

export interface SourceInfo {
  sourceId: string
  iconUrl?: string
  name: string
  altNames?: string[]
  languages: string[]
  version: number
  contentRating: SourceContentRating
  external: boolean
}

export interface ExternalSourceInfo {
  url: string
  minAppVersion?: string
}

// --- Manga Info (图书馆条目) ---
// 对应 Shared/Models/MangaInfo.swift

export interface MangaInfo {
  mangaId: string
  sourceId: string
  coverUrl?: string
  title?: string
  author?: string
  url?: string
  unread: number
  downloads: number
  category?: number
  updatedAt?: number
  dateAdded?: number
  lastOpened?: number
  lastRead?: number
  lastUpdated?: number
  chapterCount?: number
  lastReadChapter?: number
}

// --- Filters ---
// 对应 Shared/Models/FilterGroup.swift + Source.swift FilterInfo

export enum FilterType {
  Title = "title",
  Author = "author",
  Select = "select",
  Sort = "sort",
  Check = "check",
  Genre = "genre",
  Group = "group",
}

export interface SortSelection {
  index: number
  ascending: boolean
}

export interface FilterBase {
  type: FilterType
  name: string
}

export interface TitleFilter extends FilterBase {
  type: FilterType.Title
  value?: string
}

export interface AuthorFilter extends FilterBase {
  type: FilterType.Author
  value?: string
}

export interface SelectFilter extends FilterBase {
  type: FilterType.Select
  options: string[]
  value: number
}

export interface SortFilter extends FilterBase {
  type: FilterType.Sort
  options: string[]
  canAscend: boolean
  value: SortSelection
}

export interface CheckFilter extends FilterBase {
  type: FilterType.Check
  canExclude: boolean
  id?: string
  value?: boolean
}

export interface GenreFilter extends FilterBase {
  type: FilterType.Genre
  canExclude: boolean
  id?: string
  value?: boolean
}

export interface GroupFilter extends FilterBase {
  type: FilterType.Group
  filters: FilterBase[]
}

export type AnyFilter = TitleFilter | AuthorFilter | SelectFilter | SortFilter | CheckFilter | GenreFilter | GroupFilter

export type SourceFilterKind =
  | "text"
  | "sort"
  | "check"
  | "select"
  | "multi-select"
  | "note"
  | "range"

export interface SourceFilter {
  id: string
  name: string
  title?: string | null
  hideFromHeader?: boolean | null
  kind: SourceFilterKind
  placeholder?: string | null
  options?: string[]
  ids?: string[] | null
  canAscend?: boolean
  sortDefault?: { index: number; ascending: boolean } | null
  canExclude?: boolean
  default?: any
  isGenre?: boolean
  usesTagStyle?: boolean
  defaultIncluded?: string[] | null
  defaultExcluded?: string[] | null
  min?: number | null
  max?: number | null
  decimal?: boolean
  text?: string
}

export interface SourceFilterValue {
  kind: SourceFilterKind
  id: string
  value?: string | number
  index?: number
  ascending?: boolean
  included?: string[]
  excluded?: string[]
  from?: number | null
  to?: number | null
}

// --- Listing ---
// 对应官方 Runner.Listing

export interface Listing {
  id?: string
  name: string
}

// --- Manga Page Result ---
// 对应官方 Runner.MangaPageResult

export interface MangaPageResult {
  manga: Manga[]
  hasNextPage: boolean
}

// --- Image Request ---
// 对应 Source.ImageRequest

export interface ImageRequest {
  id: number
  url?: string
  method?: "GET" | "POST"
  headers?: Record<string, string>
  body?: string
}

// --- Deep Link ---
// 对应官方 Runner.DeepLink

export interface DeepLink {
  manga?: MangaIdentifier
  chapter?: ChapterIdentifier
}

export interface MangaIdentifier {
  sourceKey: string
  mangaKey: string
}

// --- History / Progress ---
// 对应 Shared/Data/Database/Objects/HistoryObject.swift

export interface HistoryEntry {
  sourceId: string
  mangaId: string
  chapterId: string
  progress: number        // current page
  totalPages: number
  scrollPosition?: number
  completed: boolean
  dateRead: number         // timestamp
  mangaTitle?: string
  chapterTitle?: string
  coverUrl?: string
}

export interface ReadingSession {
  chapterIdentifier: ChapterIdentifier
  startDate: number
  endDate: number
  pagesRead: number
}

// --- Download ---
// 对应 Shared/Data/Downloads/

export enum DownloadStatus {
  Pending = "pending",
  Downloading = "downloading",
  Finished = "finished",
  Failed = "failed",
}

export interface DownloadEntry {
  id: string
  sourceKey: string
  mangaKey: string
  chapterKey: string
  mangaTitle: string
  chapterTitle?: string
  coverUrl?: string
  status: DownloadStatus
  progress: number         // 0-1
  totalPages: number
  downloadedPages: number
  pages: Page[]            // cached page data
  archivePath?: string     // 压缩后的 zip 路径
}

// --- Library Category ---
// 对应官方 Runner 分类

export enum LibraryCategory {
  All = 0,
  Reading = 1,
  Completed = 2,
  Planning = 3,
  OnHold = 4,
  Dropped = 5,
  ReReading = 6,
}

// --- Tracker ---
// 对应 Shared/Tracking/Tracker.swift

export enum TrackStatus {
  None = "none",
  Reading = "reading",
  Completed = "completed",
  Planning = "planning",
  OnHold = "on_hold",
  Dropped = "dropped",
  ReReading = "re_reading",
}

export enum TrackerType {
  AniList = "anilist",
  MyAnimeList = "mal",
}

export interface TrackEntry {
  trackerType: TrackerType
  trackerId: string
  mangaId: string
  sourceId: string
  title?: string
  status: TrackStatus
  progress: number
  totalChapters: number
  score: number
  volumes?: number
  totalVolumes?: number
  startReadDate?: number
  finishReadDate?: number
  chapterOffset?: number
}

export interface TrackerState {
  [TrackerType.AniList]?: TrackerAuth
  [TrackerType.MyAnimeList]?: TrackerAuth
}

export interface TrackerAuth {
  accessToken: string
  refreshToken?: string
  tokenType?: string
  expiresAt?: number
  userId: string
  username?: string
}

// --- Settings ---
// 对应 UserDefaults keys

export type ChapterSortOption = "sourceOrder" | "chapter" | "uploadDate"

export type LibraryLayout = "list" | "cards"

export type PageLayout = "single" | "double" | "auto"
export type AutoScrollPosition = "left" | "right"
export type TextTheme = "default" | "sepia" | "paper" | "gray"
export type ReaderOrientationMode = "device" | "portrait" | "landscape"
export type PillarboxOrientation = "both" | "portrait" | "landscape"

export type TranslationTarget = "off" | "zh-Hans" | "zh-Hant"

export type LibrarySortOption =
  | "alphabetical"
  | "lastRead"
  | "lastOpened"
  | "lastUpdated"
  | "dateAdded"
  | "lastChapter"
  | "unreadChapters"
  | "totalChapters"

export type LibraryPinType = "none" | "unread" | "updatedChapters"

export interface ChapterSortSettings {
  option: ChapterSortOption
  ascending: boolean
}

export const DEFAULT_CHAPTER_SORT_SETTINGS: ChapterSortSettings = {
  option: "sourceOrder",
  ascending: false,
}

export interface ReaderSettings {
  readingMode: ReadingMode
  downSampleImages: boolean
  upscaleImages: boolean
  cropBorders: boolean
  disableDoubleTap: boolean
  disableQuickActions: boolean
  tapZones: "auto" | "left-right" | "l-shaped" | "kindle" | "edge" | "custom"
  customTapZones: string[]
  invertTapZones: boolean
  backgroundColor: "system" | "auto" | "white" | "black"
  textReaderStyle: "paged" | "scroll"
  skipDuplicateChapters: boolean
  markDuplicateChapters: boolean
  preloadImageCount: number
  upscaleModel: UpscaleModelChoice
  upscaleQuality: "fast" | "best"
  dualPage: boolean
  pageLayout: PageLayout
  splitWideImages: boolean
  reverseSplitOrder: boolean
  pagedPageOffset: boolean
  verticalInfiniteScroll: boolean
  autoScroll: boolean
  autoScrollSpeed: number
  autoScrollPosition: AutoScrollPosition
  pillarbox: boolean
  pillarboxAmount: number
  pillarboxOrientation: PillarboxOrientation
  hideBarsOnSwipe: boolean
  animatePageTransitions: boolean
  orientation: ReaderOrientationMode
  textFontFamily: string
  textFontSize: number
  textLineSpacing: number
  textHorizontalPadding: number
  textTheme: TextTheme
  textAppearance: "system" | "light" | "dark"
}

export type UpscaleModelChoice = "off" | "waifu2x" | "real-esrgan"

export interface GeneralSettings {
  incognitoMode: boolean
  useSystemAppearance: boolean
  appearance: 0 | 1       // 0 = light, 1 = dark
  deleteDownloadAfterReading: boolean
  defaultReadingMode: ReadingMode
  updateInterval: number   // hours
  libraryLayout: LibraryLayout
  translationTarget: TranslationTarget
  iCloudSync: boolean
  trackerUpdateAfterReading: boolean
  trackerAutoSyncFromTracker: boolean
  downloadOnlyOnWifi: boolean
  downloadCompress: boolean
  downloadParallel: boolean
  lockHistoryTab: boolean
  librarySortOption: LibrarySortOption
  librarySortAscending: boolean
  libraryPinTitles: LibraryPinType
  libraryUnreadBadges: boolean
  libraryDownloadedBadges: boolean
  libraryDefaultCategory: number | null
  librarySkipTitles: string[]
  browseShowNsfw: boolean
  browseLanguages: string[]
  autoBackupEnabled: boolean
  autoBackupIntervalDays: number
  autoBackupCategories: string[]
  scriptFontFamily: string
  importedFonts: string[]
  newChapterNotifications: boolean
  lockLibrary: boolean
  libraryShowUncategorized: boolean
  libraryExcludedCategories: number[]
  updateOnlyOnWifi: boolean
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  readingMode: ReadingMode.Default,
  downSampleImages: false,
  upscaleImages: false,
  cropBorders: false,
  disableDoubleTap: false,
  disableQuickActions: false,
  tapZones: "auto",
  customTapZones: ["prev", "toggle", "next", "prev", "toggle", "next", "prev", "toggle", "next"],
  invertTapZones: false,
  backgroundColor: "black",
  textReaderStyle: "paged",
  skipDuplicateChapters: true,
  markDuplicateChapters: true,
  preloadImageCount: 2,
  upscaleModel: "off",
  upscaleQuality: "fast",
  dualPage: false,
  pageLayout: "single",
  splitWideImages: false,
  reverseSplitOrder: false,
  pagedPageOffset: false,
  verticalInfiniteScroll: true,
  autoScroll: false,
  autoScrollSpeed: 5,
  autoScrollPosition: "right",
  pillarbox: false,
  pillarboxAmount: 20,
  pillarboxOrientation: "both",
  hideBarsOnSwipe: false,
  animatePageTransitions: true,
  orientation: "device",
  textFontFamily: "",
  textFontSize: 18,
  textLineSpacing: 6,
  textHorizontalPadding: 20,
  textTheme: "default",
  textAppearance: "system",
}

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  incognitoMode: false,
  useSystemAppearance: true,
  appearance: 0,
  deleteDownloadAfterReading: false,
  defaultReadingMode: ReadingMode.Default,
  updateInterval: 6,
  libraryLayout: "list",
  translationTarget: "zh-Hans",
  iCloudSync: false,
  trackerUpdateAfterReading: true,
  trackerAutoSyncFromTracker: false,
  downloadOnlyOnWifi: false,
  downloadCompress: true,
  downloadParallel: true,
  lockHistoryTab: false,
  librarySortOption: "lastOpened",
  librarySortAscending: false,
  libraryPinTitles: "none",
  libraryUnreadBadges: true,
  libraryDownloadedBadges: true,
  libraryDefaultCategory: null,
  librarySkipTitles: ["hasUnread", "completed", "notStarted"],
  browseShowNsfw: true,
  browseLanguages: [],
  autoBackupEnabled: true,
  autoBackupIntervalDays: 1,
  autoBackupCategories: ["library", "progress", "history", "settings", "sources", "tracking", "downloads", "sessions"],
  scriptFontFamily: "",
  importedFonts: [],
  newChapterNotifications: true,
  lockLibrary: false,
  libraryShowUncategorized: true,
  libraryExcludedCategories: [],
  updateOnlyOnWifi: false,
}

// --- 进度条目（单章） ---
export interface ChapterProgress {
  completed: boolean
  progress: number
  totalPages: number
  scrollPosition?: number
  updatedAt?: number
}

// --- 外部源 / 源列表条目 ---
export interface CommunitySourceItem {
  id: string
  name: string
  version: number
  iconURL: string
  downloadURL: string
  languages: string[]
  contentRating: number
  altNames?: string[]
  baseURL?: string
  minAppVersion?: string
  maxAppVersion?: string
}

