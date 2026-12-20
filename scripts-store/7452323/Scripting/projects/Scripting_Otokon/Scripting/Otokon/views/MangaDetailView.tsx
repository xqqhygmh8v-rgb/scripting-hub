// ============================================================
// MangaDetailView — 漫画详情
// 修复：加载/进度读取全部移出 render；章节进度批量映射；
//       支持刷新、简介展开、章节去重
// ============================================================

import {
  Button,
  DatePicker,
  HStack,
  Image,
  Label,
  List,
  Menu,
  NavigationLink,
  ScrollView,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import {
  Chapter,
  ChapterProgress,
  ChapterSortOption,
  ChapterSortSettings,
  ContentRating,
  DownloadStatus,
  Manga,
  MangaStatus,
  TrackEntry,
  TrackStatus,
  TrackerType,
  Viewer,
} from "../types/index"
import { SourceManager } from "../sources/SourceManager"
import { StorageManager } from "../storage/StorageManager"
import { ensureWasmSource } from "../sources/wasmSource"
import { RemoteImage } from "../utils/RemoteImage"
import {
  deleteAllDownloadsForManga,
  deleteDownloadById,
  downloadChapter,
  downloadChapters,
  downloadIdFor,
  getDownloadCountForManga,
} from "../utils/downloadManager"
import { TrackSearchResult, TrackerManager, TrackUpdateInput } from "../tracking/tracker"
import { TrackerView } from "./TrackerView"
import {
  getCachedDetail,
  saveCachedDetail,
} from "../utils/detailCache"
import { useGeneralSettings } from "../utils/storeHooks"
import { useTranslatedText } from "../utils/translator"
import { ACCENT, HAS_LIQUID_GLASS, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import {
  EmptyState,
  ErrorState,
  GlassCard,
  IconBadge,
  LoadingState,
} from "../components/UI"
import { ReaderView } from "./reader/ReaderView"

function statusLabel(status: MangaStatus): string {
  switch (status) {
    case MangaStatus.Completed:
      return "已完结"
    case MangaStatus.Ongoing:
      return "连载中"
    case MangaStatus.Hiatus:
      return "暂停更新"
    case MangaStatus.Cancelled:
      return "已取消"
    default:
      return ""
  }
}

function ratingLabel(rating: ContentRating): string {
  if (rating === ContentRating.Safe) return "安全"
  if (rating === ContentRating.Nsfw) return "NSFW"
  return "擦边"
}

function mergeTagLists(a?: string[], b?: string[]): string[] | undefined {
  const out: string[] = []
  const seen = new Set<string>()
  for (const arr of [b, a]) {
    for (const raw of arr || []) {
      const tag = String(raw).trim()
      if (tag && !seen.has(tag)) {
        seen.add(tag)
        out.push(tag)
      }
    }
  }
  return out.length > 0 ? out : undefined
}

function mergeMangaInfo(base: Manga, details: Manga): Manga {
  return {
    ...base,
    ...details,
    title: details.title || base.title,
    cover: details.cover || base.cover,
    description: details.description || base.description,
    authors: details.authors && details.authors.length > 0 ? details.authors : base.authors,
    artists: details.artists && details.artists.length > 0 ? details.artists : base.artists,
    tags: mergeTagLists(base.tags, details.tags),
    url: details.url || base.url,
    status: details.status !== MangaStatus.Unknown ? details.status : base.status,
    viewer: details.viewer !== Viewer.Default ? details.viewer : base.viewer,
    contentRating: details.contentRating || base.contentRating,
  }
}

const CHAPTER_SORT_OPTIONS: { value: ChapterSortOption; label: string }[] = [
  { value: "sourceOrder", label: "来源顺序" },
  { value: "chapter", label: "章节" },
  { value: "uploadDate", label: "上传日期" },
]

const CATEGORY_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "未分类" },
  { value: 1, label: "在读" },
  { value: 2, label: "已读完" },
  { value: 3, label: "计划看" },
  { value: 4, label: "搁置" },
  { value: 5, label: "弃坑" },
  { value: 6, label: "重读" },
]

function chapterSortOptionLabel(option: ChapterSortOption): string {
  switch (option) {
    case "chapter":
      return "章节"
    case "uploadDate":
      return "上传日期"
    default:
      return "来源顺序"
  }
}

function trackStatusLabel(status: TrackStatus): string {
  switch (status) {
    case TrackStatus.Reading:
      return "在读"
    case TrackStatus.Completed:
      return "已读完"
    case TrackStatus.Planning:
      return "计划看"
    case TrackStatus.OnHold:
      return "搁置"
    case TrackStatus.Dropped:
      return "弃坑"
    case TrackStatus.ReReading:
      return "重读"
    default:
      return "未设置"
  }
}

function sortChapters(chapters: Chapter[], sort: ChapterSortSettings): Chapter[] {
  if (sort.option === "sourceOrder") {
    return sort.ascending ? chapters.slice().reverse() : chapters
  }
  const out = chapters.slice()
  if (sort.option === "chapter") {
    out.sort((a, b) => {
      const av = a.chapterNumber != null ? a.chapterNumber : -1
      const bv = b.chapterNumber != null ? b.chapterNumber : -1
      return sort.ascending ? av - bv : bv - av
    })
  } else {
    out.sort((a, b) => {
      const av = a.dateUploaded || 0
      const bv = b.dateUploaded || 0
      return sort.ascending ? av - bv : bv - av
    })
  }
  return out
}

function chapterDisplayLabel(chap: Chapter): string {
  return chap.chapterNumber != null
    ? `第 ${chap.chapterNumber} 话`
    : chap.title || `章节 ${chap.key}`
}

type ChapterFilter = "all" | "unread" | "downloaded" | "downloaded-unread"
type ChapterTitleMode = "default" | "chapter" | "volume"

function chapterFilterLabel(value: ChapterFilter): string {
  switch (value) {
    case "unread":
      return "仅未读"
    case "downloaded":
      return "仅已下载"
    case "downloaded-unread":
      return "已下载未读"
    default:
      return "全部"
  }
}

function ChapterRow({
  chapter,
  manga,
  allChapters,
  progress,
  onProgressChange,
  duplicate,
  downloaded,
  downloadBusy,
  onDownload,
  onMarkRead,
  onMarkUnread,
  titleMode = "default",
  selectable,
  selected,
  onToggleSelect,
}: {
  chapter: Chapter
  manga: Manga
  allChapters: Chapter[]
  progress?: ChapterProgress
  onProgressChange: () => void
  duplicate?: boolean
  downloaded?: boolean
  downloadBusy?: boolean
  onDownload?: () => void
  onMarkRead?: () => void
  onMarkUnread?: () => void
  titleMode?: ChapterTitleMode
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: () => void
}) {
  const titleText = chapter.title
  const label =
    titleMode === "volume" && chapter.volumeNumber != null
      ? `第 ${chapter.volumeNumber} 卷`
      : chapter.chapterNumber != null
        ? `第 ${chapter.chapterNumber} 话`
        : titleText || `章节 ${chapter.key}`
  const dateStr = chapter.dateUploaded
    ? new Date(chapter.dateUploaded).toLocaleDateString("zh-CN")
    : ""
  const metaParts: string[] = []
  if (chapter.scanlators && chapter.scanlators.length > 0) metaParts.push(chapter.scanlators.join(", "))
  if (dateStr) metaParts.push(dateStr)
  if (duplicate) metaParts.push("重复")

  const rowContent = (
    <HStack
      spacing={10}
      padding={{ vertical: 4 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      contentShape="rect"
    >
      {selectable ? (
        <Image
          systemName={selected ? "checkmark.circle.fill" : "circle"}
          font={20}
          foregroundStyle={selected ? ACCENT : "secondaryLabel"}
        />
      ) : undefined}
      <VStack alignment="leading" spacing={2}>
        <Text font="body" lineLimit={1}>{label}</Text>
        {titleText && chapter.chapterNumber != null ? (
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
            {titleText}
          </Text>
        ) : undefined}
        {metaParts.length > 0 ? (
          <Text font="caption2" foregroundStyle="tertiaryLabel" lineLimit={1}>
            {metaParts.join(" · ")}
          </Text>
        ) : undefined}
      </VStack>
      <Spacer />
      {downloaded ? (
        <Image systemName="arrow.down.circle.fill" font={15} foregroundStyle={ACCENT} />
      ) : downloadBusy ? (
        <Image systemName="arrow.down.circle" font={15} foregroundStyle="tertiaryLabel" />
      ) : undefined}
      {progress?.completed ? (
        <Image systemName="checkmark.circle.fill" font={18} foregroundStyle={ACCENT} />
      ) : progress && progress.progress > 0 ? (
        <Text font="caption2" foregroundStyle="secondaryLabel">
          {progress.progress + 1}/{progress.totalPages}
        </Text>
      ) : undefined}
    </HStack>
  )

  if (selectable) {
    return (
      <Button buttonStyle="plain" action={() => onToggleSelect?.()}>
        {rowContent}
      </Button>
    )
  }

  return (
    <NavigationLink
      destination={
        <ReaderView
          manga={manga}
          chapter={chapter}
          allChapters={allChapters}
          onProgressChange={onProgressChange}
        />
      }
      trailingSwipeActions={{
        allowsFullSwipe: false,
        actions: [
          <Button key="download" action={() => onDownload?.()} tint={ACCENT}>
            <Label title={downloaded ? "重新下载" : "下载"} systemImage="arrow.down.circle" />
          </Button>,
          <Button
            key="read"
            action={() => (progress?.completed ? onMarkUnread?.() : onMarkRead?.())}
            tint={ACCENT}
          >
            <Label
              title={progress?.completed ? "标未读" : "标已读"}
              systemImage={progress?.completed ? "circle" : "checkmark.circle"}
            />
          </Button>,
        ],
      }}
    >
      {rowContent}
    </NavigationLink>
  )
}

export function MangaDetailView({
  sourceKey,
  mangaKey,
  manga: initialManga,
  preloadedTitle,
  preloadedCover,
}: {
  sourceKey: string
  mangaKey: string
  manga?: Manga
  preloadedTitle?: string
  preloadedCover?: string
}) {
  const [initialCache] = useState(() => getCachedDetail(sourceKey, mangaKey))
  const [manga, setManga] = useState<Manga | null>(() =>
    initialManga || initialCache?.manga || null,
  )
  const [chapters, setChapters] = useState<Chapter[]>(() => initialCache?.chapters || [])
  const [loading, setLoading] = useState<boolean>(() =>
    !initialManga && !initialCache?.manga,
  )
  const [chaptersLoading, setChaptersLoading] = useState<boolean>(() =>
    !initialCache?.chapters,
  )
  const [loadError, setLoadError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)
  const [progressTick, setProgressTick] = useState(0)
  const [progressMap, setProgressMap] = useState<Record<string, ChapterProgress>>({})
  const [isInLibrary, setIsInLibrary] = useState<boolean>(() =>
    StorageManager.hasManga(sourceKey, mangaKey),
  )
  const [descExpanded, setDescExpanded] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [sourceName, setSourceName] = useState<string>(() => {
    if (sourceKey === "local") return "本地漫画"
    const src = SourceManager.shared.getSource(sourceKey)
    if (src?.name) return src.name
    const ext = StorageManager.getExternalSources().find((s) => s.id === sourceKey)
    if (ext?.name) return ext.name
    return sourceKey
  })
  const [readerSettings] = useState(() => StorageManager.getReaderSettings())
  const [chapterSort, setChapterSort] = useState<ChapterSortSettings>(() =>
    StorageManager.getChapterSortSettings(),
  )
  const [chapterFilter, setChapterFilter] = useState<ChapterFilter>("all")
  const [chapterTitleMode, setChapterTitleMode] = useState<ChapterTitleMode>(() => {
    try {
      const raw = Storage.get<string>(`aidoku_chapter_mode_${sourceKey}_${mangaKey}`)
      return raw === "chapter" || raw === "volume" ? raw : "default"
    } catch {
      return "default"
    }
  })
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({})
  const [batchBusy, setBatchBusy] = useState(false)
  const [selectedCover, setSelectedCover] = useState<string | undefined>(undefined)
  const [alternateCovers, setAlternateCovers] = useState<string[]>([])
  const [category, setCategory] = useState<number>(
    () => StorageManager.getLibraryManga(sourceKey, mangaKey)?.category ?? 0,
  )
  const [categories, setCategories] = useState(() => StorageManager.getLibraryCategories())
  const [downloadCount, setDownloadCount] = useState<number>(() =>
    getDownloadCountForManga(sourceKey, mangaKey),
  )
  const [downloadBusy, setDownloadBusy] = useState(false)
  const [downloadMessage, setDownloadMessage] = useState("")
  const [downloadedKeys, setDownloadedKeys] = useState<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {}
    for (const d of StorageManager.getDownloads()) {
      if (d.sourceKey === sourceKey && d.mangaKey === mangaKey && d.status === DownloadStatus.Finished) {
        out[d.chapterKey] = true
      }
    }
    return out
  })
  const [chapterDownloadBusy, setChapterDownloadBusy] = useState<Record<string, boolean>>({})
  const [trackerEntries, setTrackerEntries] = useState<TrackEntry[]>(() =>
    TrackerManager.getTrackEntriesForManga(sourceKey, mangaKey),
  )
  const [trackerLogged, setTrackerLogged] = useState<TrackerType[]>(() => {
    const out: TrackerType[] = []
    if (TrackerManager.isLoggedIn(TrackerType.AniList)) out.push(TrackerType.AniList)
    if (TrackerManager.isLoggedIn(TrackerType.MyAnimeList)) out.push(TrackerType.MyAnimeList)
    return out
  })
  const [trackerSearchType, setTrackerSearchType] = useState<TrackerType | null>(null)
  const [trackerSearchResults, setTrackerSearchResults] = useState<TrackSearchResult[]>([])
  const [trackerSearchLoading, setTrackerSearchLoading] = useState(false)
  const [trackBusy, setTrackBusy] = useState(false)
  const [trackMessage, setTrackMessage] = useState("")
  const [trackEditType, setTrackEditType] = useState<TrackerType | null>(null)
  const [autoSynced, setAutoSynced] = useState(false)
  const generalSettings = useGeneralSettings()
  const translationTarget = generalSettings.translationTarget

  function chooseChapterSort(option: ChapterSortOption) {
    const next: ChapterSortSettings = chapterSort.option === option
      ? { ...chapterSort, ascending: !chapterSort.ascending }
      : { option, ascending: false }
    setChapterSort(next)
    StorageManager.setChapterSortSettings(next)
  }

  useEffect(() => {
    let alive = true
    const forceRefresh = reloadTick > 0
    const cached = getCachedDetail(sourceKey, mangaKey)

    if (forceRefresh) {
      setRefreshing(true)
    } else {
      setRefreshing(false)
      if (cached) {
        // 持久缓存命中：直接显示，不发网络请求；只有手动刷新才更新
        setManga(cached.manga)
        setChapters(cached.chapters)
        setLoading(false)
        setChaptersLoading(false)
        setLoadError("")
        return () => {
          alive = false
        }
      }
    }

    if (!cached && reloadTick === 0 && !initialManga && !manga) setLoading(true)
    if (!cached && reloadTick === 0) setChaptersLoading(true)
    setLoadError("")

    const base: Manga =
      (forceRefresh && manga) ||
      initialManga ||
      cached?.manga || {
        sourceKey,
        key: mangaKey,
        title: preloadedTitle || "",
        cover: preloadedCover,
        status: MangaStatus.Unknown,
        contentRating: ContentRating.Safe,
        viewer: Viewer.Default,
      }

    ;(async () => {
      try {
        const source = await ensureWasmSource(sourceKey)
        if (!alive) return
        if (source.name) setSourceName(source.name)

        if (forceRefresh) {
          // 强制刷新：先拉详情，外部源会在这里更新章节缓存，再拉章节
          try {
            const details = await source.getMangaDetails(base)
            if (!alive) return
            const merged = mergeMangaInfo(base, details || base)
            setManga(merged)
            setLoading(false)
            const chaps = await source.getChapterList(merged)
            if (!alive) return
            setChapters(chaps)
            setChaptersLoading(false)
            saveCachedDetail(sourceKey, mangaKey, merged, chaps)
            if (chaps.length === 0) {
              setLoadError("章节加载失败，请检查网络后重试")
            }
          } catch (e: any) {
            if (alive) setLoadError(String(e?.message || e || "刷新失败"))
          } finally {
            if (alive) setRefreshing(false)
          }
          return
        }

        // 首次无缓存：详情与章节独立刷新，详情先返回先渲染头部
        let latestManga: Manga | null = null
        let latestChapters: Chapter[] | null = null
        let chaptersFailed = false
        const detailsTask = source
          .getMangaDetails(base)
          .then((details) => {
            if (!alive) return
            const merged = mergeMangaInfo(base, details || base)
            latestManga = merged
            setManga(merged)
            setLoading(false)
          })
          .catch(() => {
            if (!alive) return
            setLoading(false)
          })

        const chaptersTask = source
          .getChapterList(base)
          .then((chaps) => {
            if (!alive) return
            latestChapters = chaps
            setChapters(chaps)
            setChaptersLoading(false)
            if (chaps.length === 0) {
              setLoadError("章节加载失败，请检查网络后重试")
            }
          })
          .catch(() => {
            if (!alive) return
            chaptersFailed = true
            setChaptersLoading(false)
            setLoadError("章节加载失败，请检查网络后重试")
          })

        await Promise.all([detailsTask, chaptersTask])
        if (alive && latestManga && latestChapters && !chaptersFailed) {
          saveCachedDetail(sourceKey, mangaKey, latestManga, latestChapters)
        }
      } catch (e: any) {
        if (!alive) return
        setLoadError(String(e?.message || e || "加载失败"))
        setLoading(false)
        setChaptersLoading(false)
        setRefreshing(false)
      }
    })()

    return () => {
      alive = false
    }
  }, [sourceKey, mangaKey, reloadTick])

  useEffect(() => {
    const map = StorageManager.getProgressMap(sourceKey, mangaKey)
    const obj: Record<string, ChapterProgress> = {}
    map.forEach((value, key) => {
      obj[key] = value
    })
    setProgressMap(obj)
    setIsInLibrary(StorageManager.hasManga(sourceKey, mangaKey))
  }, [sourceKey, mangaKey, progressTick])

  useEffect(() => {
    const update = () => {
      const list = StorageManager.getDownloads().filter(
        (d) => d.sourceKey === sourceKey && d.mangaKey === mangaKey,
      )
      const nextKeys: Record<string, boolean> = {}
      let finishedCount = 0
      for (const d of list) {
        if (d.status === DownloadStatus.Finished) {
          nextKeys[d.chapterKey] = true
          finishedCount += 1
        }
      }
      setDownloadedKeys((prev) => {
        const prevKeys = Object.keys(prev)
        const nextKeyList = Object.keys(nextKeys)
        if (prevKeys.length === nextKeyList.length && nextKeyList.every((k) => prev[k])) return prev
        return nextKeys
      })
      setDownloadCount(finishedCount)
    }
    return StorageManager.subscribe(update)
  }, [sourceKey, mangaKey])

  useEffect(() => {
    // 记录最近打开（用于书架排序）
    if (!StorageManager.hasManga(sourceKey, mangaKey)) return
    try {
      StorageManager.updateLibraryManga(sourceKey, mangaKey, { lastOpened: Date.now() })
    } catch {
      // ignore
    }
  }, [sourceKey, mangaKey])

  useEffect(() => {
    // 记录章节总数与最高已读章节号
    if (!isInLibrary || loading || chapters.length === 0) return
    const lib = StorageManager.getLibraryManga(sourceKey, mangaKey)
    if (!lib) return
    let maxRead = 0
    for (const ch of chapters) {
      if (progressMap[ch.key]?.completed && ch.chapterNumber != null) {
        maxRead = Math.max(maxRead, ch.chapterNumber)
      }
    }
    const count = chapters.length
    if ((lib.chapterCount || 0) === count && (lib.lastReadChapter || 0) === maxRead) return
    StorageManager.updateLibraryManga(sourceKey, mangaKey, {
      chapterCount: count,
      lastReadChapter: maxRead,
    })
  }, [isInLibrary, loading, chapters, progressMap, sourceKey, mangaKey])

  function refreshTrackerState() {
    const logged: TrackerType[] = []
    if (TrackerManager.isLoggedIn(TrackerType.AniList)) logged.push(TrackerType.AniList)
    if (TrackerManager.isLoggedIn(TrackerType.MyAnimeList)) logged.push(TrackerType.MyAnimeList)
    setTrackerLogged(logged)
    setTrackerEntries(TrackerManager.getTrackEntriesForManga(sourceKey, mangaKey))
  }

  useEffect(() => {
    refreshTrackerState()
    setCategory(StorageManager.getLibraryManga(sourceKey, mangaKey)?.category ?? 0)
    setDownloadCount(getDownloadCountForManga(sourceKey, mangaKey))
  }, [sourceKey, mangaKey, progressTick, reloadTick])

  useEffect(() => {
    return TrackerManager.subscribe(() => {
      refreshTrackerState()
    })
  }, [sourceKey, mangaKey])

  useEffect(() => {
    // 开启「从追踪服务回读进度」时，在详情页加载完成后自动拉取一次远程进度
    if (autoSynced) return
    if (!generalSettings.trackerAutoSyncFromTracker) return
    if (loading || chaptersLoading || chapters.length === 0) return
    if (TrackerManager.getTrackEntriesForManga(sourceKey, mangaKey).length === 0) return
    setAutoSynced(true)
    ;(async () => {
      try {
        const marked = await TrackerManager.syncProgressFromTracker(
          { sourceKey, key: mangaKey, title: manga?.title || preloadedTitle || mangaKey },
          chapters,
        )
        if (marked > 0) {
          setProgressTick((t) => t + 1)
          setTrackMessage(`已按追踪服务标记 ${marked} 话为已读`)
        }
      } catch {
        // 回读失败不影响详情页
      }
    })()
  }, [
    autoSynced,
    generalSettings.trackerAutoSyncFromTracker,
    loading,
    chaptersLoading,
    chapters,
    sourceKey,
    mangaKey,
  ])

  useEffect(() => {
    if (!manga) return
    let alive = true
    ;(async () => {
      try {
        const src: any = await ensureWasmSource(sourceKey)
        if (!src || typeof src.getAlternateCovers !== "function") return
        const covers = await src.getAlternateCovers(manga)
        if (alive && Array.isArray(covers)) {
          setAlternateCovers(covers.filter((u: any) => typeof u === "string" && u))
        }
      } catch {
        // 备用封面获取失败时忽略
      }
    })()
    return () => {
      alive = false
    }
  }, [sourceKey, mangaKey, manga?.cover])

  const displayChapters = useMemo(() => {
    if (!readerSettings.skipDuplicateChapters) return sortChapters(chapters, chapterSort)
    const seen = new Set<string>()
    const out: Chapter[] = []
    for (const ch of chapters) {
      if (ch.chapterNumber == null) {
        out.push(ch)
        continue
      }
      const key = `${ch.volumeNumber != null ? ch.volumeNumber : ""}:${ch.chapterNumber}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(ch)
    }
    return sortChapters(out, chapterSort)
  }, [chapters, readerSettings.skipDuplicateChapters, chapterSort])

  const visibleChapters = useMemo(() => {
    if (chapterFilter === "all") return displayChapters
    const wantUnread = chapterFilter === "unread" || chapterFilter === "downloaded-unread"
    const wantDownloaded = chapterFilter === "downloaded" || chapterFilter === "downloaded-unread"
    return displayChapters.filter((ch) => {
      if (wantUnread && progressMap[ch.key]?.completed) return false
      if (wantDownloaded && !downloadedKeys[ch.key]) return false
      return true
    })
  }, [displayChapters, chapterFilter, progressMap, downloadedKeys])

  const selectedCount = useMemo(
    () => visibleChapters.filter((ch) => selectedKeys[ch.key]).length,
    [visibleChapters, selectedKeys],
  )

  const duplicateChapterKeys = useMemo(() => {
    const seen = new Set<string>()
    const dup = new Set<string>()
    for (const ch of chapters) {
      if (ch.chapterNumber == null) continue
      const key = `${ch.volumeNumber != null ? ch.volumeNumber : ""}:${ch.chapterNumber}`
      if (seen.has(key)) dup.add(ch.key)
      else seen.add(key)
    }
    return dup
  }, [chapters])

  const sourceTitle = manga?.title || preloadedTitle || ""
  const translatedTitle = useTranslatedText(sourceTitle, translationTarget)
  const sourceDesc = (manga?.description || initialManga?.description || "").trim()
  const translatedDesc = useTranslatedText(sourceDesc, translationTarget)
  const realTags = useMemo(() => {
    const src = manga?.tags && manga.tags.length > 0 ? manga.tags : initialManga?.tags || []
    const out: string[] = []
    const seen = new Set<string>()
    for (const raw of src) {
      String(raw)
        .split(/[,，、;；|/]/)
        .forEach((part) => {
          const t = part.trim()
          if (t && !seen.has(t)) {
            seen.add(t)
            out.push(t)
          }
        })
    }
    return out
  }, [manga?.tags, initialManga?.tags])

  const unreadCount = useMemo(
    () => displayChapters.filter((ch) => !progressMap[ch.key]?.completed).length,
    [displayChapters, progressMap],
  )

  const resumeChapter = useMemo(() => {
    if (displayChapters.length === 0) return null
    // 优先回到最近一次阅读且未读完的章节
    let latestIndex = -1
    let latestAt = -1
    for (let i = 0; i < displayChapters.length; i++) {
      const p = progressMap[displayChapters[i].key]
      const at = p?.updatedAt || 0
      if (p && at > latestAt) {
        latestAt = at
        latestIndex = i
      }
    }
    if (latestIndex >= 0) {
      const p = progressMap[displayChapters[latestIndex].key]
      if (p && !p.completed) return displayChapters[latestIndex]
    }
    for (const ch of displayChapters) {
      if (!progressMap[ch.key]?.completed) return ch
    }
    return displayChapters[0] || null
  }, [displayChapters, progressMap])

  useEffect(() => {
    if (!isInLibrary || loading || displayChapters.length === 0) return
    const lib = StorageManager.getLibraryManga(sourceKey, mangaKey)
    if (lib && lib.unread !== unreadCount) {
      StorageManager.updateLibraryManga(sourceKey, mangaKey, { unread: unreadCount })
    }
  }, [isInLibrary, loading, unreadCount, displayChapters.length, sourceKey, mangaKey])

  function toggleLibrary() {
    if (isInLibrary) {
      StorageManager.removeFromLibrary(sourceKey, mangaKey)
      setIsInLibrary(false)
    } else {
      StorageManager.addToLibrary({
        mangaId: mangaKey,
        sourceId: sourceKey,
        coverUrl: manga?.cover || preloadedCover,
        title: manga?.title || preloadedTitle,
        unread: unreadCount,
        downloads: 0,
        category: generalSettings.libraryDefaultCategory ?? undefined,
      })
      setIsInLibrary(true)
    }
  }

  async function chooseCategory(value: number) {
    const target = StorageManager.getLibraryCategories().find((c) => c.id === value)
    if (target?.locked) {
      try {
        const ok = await LocalAuth.authenticate(`切换到已锁定分类：${target.name}`)
        if (!ok) return
      } catch {
        return
      }
    }
    setCategory(value)
    if (!isInLibrary) return
    StorageManager.updateLibraryManga(sourceKey, mangaKey, { category: value })
    setProgressTick((t) => t + 1)
  }

  function baseManga(): Manga {
    return (
      manga || {
        sourceKey,
        key: mangaKey,
        title: displayTitle,
        cover: displayCover,
        status: MangaStatus.Unknown,
        contentRating: ContentRating.Safe,
        viewer: Viewer.Default,
      }
    )
  }

  async function handleDownloadAll() {
    if (downloadBusy || displayChapters.length === 0) return
    setDownloadBusy(true)
    setDownloadMessage("准备下载…")
    try {
      const src = await ensureWasmSource(sourceKey)
      const result = await downloadChapters(src, baseManga(), displayChapters, (i, total, info) => {
        setDownloadMessage(
          info.status === DownloadStatus.Finished
            ? `已完成 ${i + 1}/${total}`
            : `下载中 ${i + 1}/${total}（${info.downloadedPages}/${info.totalPages || "?"}）`,
        )
      })
      setDownloadMessage(
        `下载完成：成功 ${result.ok} 话${result.failed > 0 ? `，失败 ${result.failed} 话` : ""}`,
      )
      setDownloadCount(getDownloadCountForManga(sourceKey, mangaKey))
    } catch (e: any) {
      setDownloadMessage(`下载失败：${String(e?.message || e || "未知错误")}`)
    } finally {
      setDownloadBusy(false)
    }
  }

  function handleClearDownloads() {
    deleteAllDownloadsForManga(sourceKey, mangaKey)
    setDownloadCount(0)
    setDownloadMessage("已清除本作的下载")
  }

  async function handleDownloadChapter(chap: Chapter) {
    if (chapterDownloadBusy[chap.key]) return
    setChapterDownloadBusy((prev) => ({ ...prev, [chap.key]: true }))
    setDownloadMessage(`正在下载 ${chapterDisplayLabel(chap)}…`)
    try {
      const src = await ensureWasmSource(sourceKey)
      await downloadChapter(src, baseManga(), chap, (info) => {
        if (info.status === DownloadStatus.Downloading) {
          setDownloadMessage(
            `下载 ${chapterDisplayLabel(chap)}：${info.downloadedPages}/${info.totalPages || "?"}`,
          )
        }
      })
      setDownloadMessage(`已下载：${chapterDisplayLabel(chap)}`)
      setDownloadCount(getDownloadCountForManga(sourceKey, mangaKey))
    } catch (e: any) {
      setDownloadMessage(`下载失败：${String(e?.message || e || "未知错误")}`)
    } finally {
      setChapterDownloadBusy((prev) => ({ ...prev, [chap.key]: false }))
    }
  }

  async function handleDownloadNextUnread(count: number) {
    if (downloadBusy) return
    const targets = displayChapters.filter((ch) => !progressMap[ch.key]?.completed).slice(0, count)
    if (targets.length === 0) {
      setDownloadMessage("没有未读章节需要下载")
      return
    }
    setDownloadBusy(true)
    setDownloadMessage(`准备下载后续 ${targets.length} 话未读章节…`)
    try {
      const src = await ensureWasmSource(sourceKey)
      const result = await downloadChapters(src, baseManga(), targets, (i, total, info) => {
        if (info.status === DownloadStatus.Downloading) {
          setDownloadMessage(
            `下载后续未读 ${i + 1}/${total}（${info.downloadedPages}/${info.totalPages || "?"}）`,
          )
        }
      })
      setDownloadMessage(
        `下载完成：成功 ${result.ok} 话${result.failed > 0 ? `，失败 ${result.failed} 话` : ""}`,
      )
      setDownloadCount(getDownloadCountForManga(sourceKey, mangaKey))
    } catch (e: any) {
      setDownloadMessage(`下载失败：${String(e?.message || e || "未知错误")}`)
    } finally {
      setDownloadBusy(false)
    }
  }

  function handleMarkChapterRead(chap: Chapter, completed: boolean) {
    const id = { sourceKey, mangaKey, chapterKey: chap.key }
    const total = progressMap[chap.key]?.totalPages || 0
    const page = completed ? Math.max(0, total - 1) : 0
    StorageManager.setProgress(id, page, total, completed)
    if (completed) {
      StorageManager.addHistory({
        sourceId: sourceKey,
        mangaId: mangaKey,
        chapterId: chap.key,
        progress: page,
        totalPages: total,
        completed: true,
        dateRead: Date.now(),
        mangaTitle: manga?.title || preloadedTitle,
        chapterTitle: chap.title,
        coverUrl: manga?.cover || preloadedCover,
      })
    } else {
      StorageManager.removeHistory(sourceKey, mangaKey, chap.key)
    }
    setProgressTick((t) => t + 1)
    StorageManager.broadcast()
  }

  function chooseChapterTitleMode(mode: ChapterTitleMode) {
    setChapterTitleMode(mode)
    try {
      Storage.set(`aidoku_chapter_mode_${sourceKey}_${mangaKey}`, mode)
    } catch {
      // ignore
    }
  }

  function toggleSelectChapter(key: string) {
    setSelectedKeys((prev) => {
      const next = { ...prev }
      if (next[key]) delete next[key]
      else next[key] = true
      return next
    })
  }

  async function handleBatchMark(completed: boolean) {
    if (batchBusy) return
    const targets = visibleChapters.filter((ch) => selectedKeys[ch.key])
    if (targets.length === 0) return
    setBatchBusy(true)
    try {
      for (const ch of targets) {
        const total = progressMap[ch.key]?.totalPages || 0
        const page = completed ? Math.max(0, total - 1) : 0
        StorageManager.setProgress(
          { sourceKey, mangaKey, chapterKey: ch.key },
          page,
          total,
          completed,
        )
        if (completed) {
          StorageManager.addHistory({
            sourceId: sourceKey,
            mangaId: mangaKey,
            chapterId: ch.key,
            progress: page,
            totalPages: total,
            completed: true,
            dateRead: Date.now(),
            mangaTitle: manga?.title || preloadedTitle,
            chapterTitle: ch.title,
            coverUrl: manga?.cover || preloadedCover,
          })
        } else {
          StorageManager.removeHistory(sourceKey, mangaKey, ch.key)
        }
      }
      setSelectedKeys({})
      setProgressTick((t) => t + 1)
      StorageManager.broadcast()
    } finally {
      setBatchBusy(false)
    }
  }

  async function handleBatchDownload() {
    if (batchBusy) return
    const targets = visibleChapters.filter((ch) => selectedKeys[ch.key])
    if (targets.length === 0) return
    setBatchBusy(true)
    setDownloadMessage(`准备下载所选 ${targets.length} 话…`)
    try {
      const src = await ensureWasmSource(sourceKey)
      const result = await downloadChapters(src, baseManga(), targets, (i, total, info) => {
        if (info.status === DownloadStatus.Downloading) {
          setDownloadMessage(
            `下载所选 ${i + 1}/${total}（${info.downloadedPages}/${info.totalPages || "?"}）`,
          )
        }
      })
      setDownloadMessage(
        `所选下载完成：成功 ${result.ok} 话${result.failed > 0 ? `，失败 ${result.failed} 话` : ""}`,
      )
      setDownloadCount(getDownloadCountForManga(sourceKey, mangaKey))
    } catch (e: any) {
      setDownloadMessage(`下载失败：${String(e?.message || e || "未知错误")}`)
    } finally {
      setBatchBusy(false)
      setSelectionMode(false)
      setSelectedKeys({})
    }
  }

  function handleBatchDeleteDownloads() {
    const targets = visibleChapters.filter((ch) => selectedKeys[ch.key])
    for (const ch of targets) {
      const id = downloadIdFor(sourceKey, mangaKey, ch.key)
      if (StorageManager.getDownloads().some((d) => d.id === id)) deleteDownloadById(id)
    }
    setDownloadCount(getDownloadCountForManga(sourceKey, mangaKey))
    setSelectedKeys({})
  }

  async function openTrackSearch(type: TrackerType) {
    if (trackBusy) return
    setTrackMessage("")
    setTrackerSearchType(type)
    setTrackerSearchResults([])
    setTrackerSearchLoading(true)
    try {
      const results = await TrackerManager.searchTracker(type, displayTitle, true)
      setTrackerSearchResults(results)
      if (results.length === 0) {
        setTrackMessage("未找到匹配条目，可尝试修改源标题或手动到网页关联")
      }
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "追踪搜索失败"))
    } finally {
      setTrackerSearchLoading(false)
    }
  }

  function cancelTrackSearch() {
    setTrackerSearchType(null)
    setTrackerSearchResults([])
  }

  async function chooseTrackResult(type: TrackerType, result: TrackSearchResult) {
    if (trackBusy) return
    setTrackBusy(true)
    setTrackMessage("")
    try {
      const readCount = displayChapters.filter((ch) => progressMap[ch.key]?.completed).length
      await TrackerManager.registerTrack(
        type,
        { sourceKey, key: mangaKey, title: displayTitle },
        result,
        readCount,
      )
      setTrackerSearchType(null)
      setTrackerSearchResults([])
      setTrackMessage(`已关联：${result.title}`)
      refreshTrackerState()
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "关联失败"))
    } finally {
      setTrackBusy(false)
    }
  }

  async function handleTrackSync(type: TrackerType) {
    if (trackBusy) return
    const entry = trackerEntries.find((e) => e.trackerType === type)
    if (!entry) return
    setTrackBusy(true)
    setTrackMessage("")
    try {
      const readCount = displayChapters.filter((ch) => progressMap[ch.key]?.completed).length
      const next = await TrackerManager.updateEntryState(entry, {
        progress: readCount,
        totalChapters: displayChapters.length || entry.totalChapters,
      })
      setTrackMessage(`已同步进度：${next.progress}/${next.totalChapters || "?"}`)
      refreshTrackerState()
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "同步失败"))
    } finally {
      setTrackBusy(false)
    }
  }

  async function handleTrackStatus(type: TrackerType, status: TrackStatus) {
    if (trackBusy) return
    const entry = trackerEntries.find((e) => e.trackerType === type)
    if (!entry) return
    setTrackBusy(true)
    setTrackMessage("")
    try {
      await TrackerManager.updateEntryState(entry, { status })
      setTrackMessage("已更新追踪状态")
      refreshTrackerState()
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "更新失败"))
    } finally {
      setTrackBusy(false)
    }
  }

  async function handleTrackProgressStep(type: TrackerType, delta: number) {
    if (trackBusy) return
    const entry = trackerEntries.find((e) => e.trackerType === type)
    if (!entry) return
    const nextProgress = Math.max(0, (entry.progress || 0) + delta)
    setTrackBusy(true)
    setTrackMessage("")
    try {
      await TrackerManager.updateEntryState(entry, { progress: nextProgress })
      refreshTrackerState()
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "更新失败"))
    } finally {
      setTrackBusy(false)
    }
  }

  function handleTrackUnlink(type: TrackerType) {
    TrackerManager.removeTrackEntry(mangaKey, sourceKey, type)
    setTrackMessage("已解除关联")
    refreshTrackerState()
  }

  async function handleTrackEdit(type: TrackerType, patch: TrackUpdateInput) {
    if (trackBusy) return
    const entry = trackerEntries.find((e) => e.trackerType === type)
    if (!entry) return
    setTrackBusy(true)
    setTrackMessage("")
    try {
      await TrackerManager.updateEntryState(entry, patch)
      setTrackMessage("已更新追踪详情")
      refreshTrackerState()
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "更新失败"))
    } finally {
      setTrackBusy(false)
    }
  }

  async function handleTrackOffset(type: TrackerType, offset: number) {
    if (trackBusy) return
    const entry = trackerEntries.find((e) => e.trackerType === type)
    if (!entry) return
    setTrackBusy(true)
    setTrackMessage("")
    try {
      await TrackerManager.setChapterOffset(entry, offset)
      setTrackMessage(`章节偏移已设为 ${offset > 0 ? "+" : ""}${offset}`)
      refreshTrackerState()
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "更新失败"))
    } finally {
      setTrackBusy(false)
    }
  }

  async function handleTrackPull(type: TrackerType) {
    if (trackBusy) return
    const entry = trackerEntries.find((e) => e.trackerType === type)
    if (!entry) return
    setTrackBusy(true)
    setTrackMessage("")
    try {
      const count = await TrackerManager.syncProgressFromTracker(
        { sourceKey, key: mangaKey, title: displayTitle },
        displayChapters,
      )
      setTrackMessage(count > 0 ? `已按追踪服务标记 ${count} 话为已读` : "本地进度已与追踪服务同步")
      setProgressTick((t) => t + 1)
      refreshTrackerState()
    } catch (e: any) {
      setTrackMessage(String(e?.message || e || "回读失败"))
    } finally {
      setTrackBusy(false)
    }
  }

  function openTrackerSite(type: TrackerType) {
    const entry = trackerEntries.find((e) => e.trackerType === type)
    if (!entry) return
    try {
      Safari.openURL(TrackerManager.getTrackUrl(entry))
    } catch {
      // ignore
    }
  }

  function chooseCover(url: string) {
    setSelectedCover(url)
    if (isInLibrary) {
      StorageManager.updateLibraryManga(sourceKey, mangaKey, { coverUrl: url })
    }
  }

  const displayTitle = translatedTitle || sourceTitle || "加载中…"
  const displayCover = selectedCover || manga?.cover || preloadedCover || initialManga?.cover
  const desc = (translatedDesc || "").trim() || sourceDesc
  const longDesc = desc.length > 180

  const refreshButton = (
    <Button
      buttonStyle="plain"
      action={() => {
        if (!refreshing) setReloadTick((t) => t + 1)
      }}
      disabled={refreshing}
      accessibilityLabel={refreshing ? "正在刷新" : "刷新详情"}
    >
      <Image
        systemName="arrow.clockwise"
        font={16}
        foregroundStyle={refreshing ? "tertiaryLabel" : "secondaryLabel"}
      />
    </Button>
  )

  const sortButtonTitle = (value: ChapterSortOption, label: string) =>
    chapterSort.option === value
      ? `${chapterSort.ascending ? "↑" : "↓"} ${label}`
      : label

  const chapterSortMenu = (
    <Menu
      label={
        <HStack spacing={4} alignment="center">
          <Image systemName="arrow.up.arrow.down" font={12} foregroundStyle={ACCENT} />
          <Text font="footnote" fontWeight="medium" foregroundStyle={ACCENT}>
            {chapterSortOptionLabel(chapterSort.option)}
          </Text>
          <Image
            systemName={chapterSort.ascending ? "chevron.up" : "chevron.down"}
            font={10}
            foregroundStyle={ACCENT}
          />
        </HStack>
      }
    >
      {CHAPTER_SORT_OPTIONS.map((opt) => (
        <Button
          key={opt.value}
          title={sortButtonTitle(opt.value, opt.label)}
          action={() => chooseChapterSort(opt.value)}
        />
      ))}
    </Menu>
  )

  return (
    <List
      navigationTitle={displayTitle}
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      toolbar={{ topBarTrailing: [refreshButton] }}
    >
      {loadError && !manga && !preloadedTitle ? (
        <Section>
          <ErrorState message={loadError} onRetry={() => setReloadTick((t) => t + 1)} />
        </Section>
      ) : (
        <>
          <Section>
            <GlassCard padding={16} spacing={14} height={216}>
              <HStack spacing={14} alignment="top">
                <RemoteImage
                  url={displayCover}
                  sourceKey={sourceKey}
                  width={84}
                  height={118}
                  cornerRadius={10}
                  fallbackText={displayTitle}
                />
                <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Text font="title3" fontWeight="semibold" lineLimit={2}>{displayTitle}</Text>
                  {manga?.authors && manga.authors.length > 0 ? (
                    <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                      {manga.authors.filter((a) => !!a).join(" · ")}
                    </Text>
                  ) : undefined}
                  <HStack spacing={5} alignment="center">
                    {statusLabel(manga?.status || MangaStatus.Unknown) ? (
                      <Text font="caption2" foregroundStyle="secondaryLabel">
                        {statusLabel(manga?.status || MangaStatus.Unknown)}
                      </Text>
                    ) : undefined}
                    {manga ? (
                      <Text font="caption2" foregroundStyle="secondaryLabel">
                        · {ratingLabel(manga.contentRating)}
                      </Text>
                    ) : undefined}
                    <HStack spacing={3} alignment="center">
                      <Image systemName="globe" font={11} foregroundStyle="tertiaryLabel" />
                      <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>
                        {sourceName}
                      </Text>
                    </HStack>
                  </HStack>
                  {realTags.length > 0 ? (
                    <ScrollView axes="horizontal" frame={{ maxWidth: "infinity", height: 24 }}>
                      <HStack spacing={6} alignment="center">
                        {realTags.map((tag, idx) => (
                          <Text
                            key={`${tag}-${idx}`}
                            font="caption2"
                            foregroundStyle="secondaryLabel"
                            padding={{ horizontal: 6, vertical: 2 }}
                            background="rgba(118,118,128,0.14)"
                            clipShape={{ type: "capsule", style: "continuous" }}
                            lineLimit={1}
                          >
                            {tag}
                          </Text>
                        ))}
                      </HStack>
                    </ScrollView>
                  ) : undefined}
                </VStack>
              </HStack>

              <HStack spacing={12} alignment="center">
                <Button
                  buttonStyle="plain"
                  action={toggleLibrary}
                  accessibilityLabel={isInLibrary ? "已在书架" : "加入书架"}
                >
                  <HStack
                    alignment="center"
                    frame={{ width: 42, height: 42 }}
                    glassEffect={
                      HAS_LIQUID_GLASS
                        ? { glass: UIGlass.regular().interactive(true), shape: { type: "rect", cornerRadius: 21, style: "continuous" } }
                        : undefined
                    }
                    background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.16)"}
                    clipShape={
                      HAS_LIQUID_GLASS
                        ? undefined
                        : { type: "rect", cornerRadius: 21, style: "continuous" }
                    }
                    contentShape="rect"
                  >
                    <Image
                      systemName={isInLibrary ? "bookmark.fill" : "bookmark"}
                      font={17}
                      foregroundStyle={isInLibrary ? ACCENT : "label"}
                    />
                  </HStack>
                </Button>
                {resumeChapter ? (
                  <NavigationLink
                    destination={
                      <ReaderView
                        manga={manga || {
                          sourceKey,
                          key: mangaKey,
                          title: displayTitle,
                          cover: displayCover,
                          status: MangaStatus.Unknown,
                          contentRating: ContentRating.Safe,
                          viewer: Viewer.Default,
                        }}
                        chapter={resumeChapter}
                        allChapters={displayChapters}
                        onProgressChange={() => setProgressTick((t) => t + 1)}
                      />
                    }
                    accessibilityLabel="开始阅读"
                  >
                    <HStack
                      alignment="center"
                      frame={{ width: 46, height: 46 }}
                      background={ACCENT}
                      clipShape={{ type: "rect", cornerRadius: 23, style: "continuous" }}
                      contentShape="rect"
                    >
                      <Image systemName="book.fill" font={18} foregroundStyle="white" />
                    </HStack>
                  </NavigationLink>
                ) : undefined}
              </HStack>
            </GlassCard>
          </Section>

          {desc ? (
            <Section title="简介">
              <VStack alignment="leading" spacing={8} padding={{ vertical: 4 }}>
                <Text font="body" lineLimit={descExpanded ? undefined : 6} lineSpacing={3}>
                  {desc}
                </Text>
                {longDesc ? (
                  <Button
                    title={descExpanded ? "收起" : "展开全部"}
                    action={() => setDescExpanded((v) => !v)}
                    buttonStyle="plain"
                  />
                ) : undefined}
              </VStack>
            </Section>
          ) : undefined}

          {isInLibrary ? (
            <Section title="书架分类">
              <Menu
                label={
                  <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                    <Text foregroundStyle="label">分类</Text>
                    <Spacer />
                    <Text foregroundStyle="secondaryLabel">
                      {categories.find((o) => o.id === category)?.name || "未分类"}
                    </Text>
                    <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="tertiaryLabel" />
                  </HStack>
                }
              >
                {categories.map((cat) => (
                  <Button
                    key={String(cat.id)}
                    title={cat.name + (category === cat.id ? " ✓" : "")}
                    action={() => chooseCategory(cat.id)}
                  />
                ))}
              </Menu>
            </Section>
          ) : undefined}

          <Section title="下载">
            <HStack spacing={8} alignment="center">
              <Text foregroundStyle="label">已下载章节</Text>
              <Spacer />
              <Text font="caption" foregroundStyle="secondaryLabel">{downloadCount} 话</Text>
            </HStack>
            <Button
              buttonStyle="plain"
              action={handleDownloadAll}
              disabled={downloadBusy || displayChapters.length === 0}
            >
              <HStack
                spacing={10}
                padding={{ vertical: 4 }}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                contentShape="rect"
              >
                <Image systemName="arrow.down.circle.fill" font={16} foregroundStyle={ACCENT} />
                <Text foregroundStyle="label">{downloadBusy ? "下载中…" : "下载全部章节"}</Text>
                <Spacer />
              </HStack>
            </Button>
            <Menu
              label={
                <HStack spacing={10} padding={{ vertical: 4 }} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                  <Image systemName="arrow.down.to.line.compact" font={15} foregroundStyle={ACCENT} />
                  <Text foregroundStyle="label">后续未读</Text>
                  <Spacer />
                  <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="tertiaryLabel" />
                </HStack>
              }
            >
              {[1, 5, 10].map((n) => (
                <Button
                  key={String(n)}
                  title={`下载后续 ${n} 话未读`}
                  action={() => void handleDownloadNextUnread(n)}
                  disabled={downloadBusy || displayChapters.length === 0}
                />
              ))}
            </Menu>
            {downloadCount > 0 ? (
              <Button buttonStyle="plain" action={handleClearDownloads}>
                <HStack spacing={10} padding={{ vertical: 4 }} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                  <Image systemName="trash.fill" font={14} foregroundStyle="systemRed" />
                  <Text foregroundStyle="systemRed">清除本作下载</Text>
                  <Spacer />
                </HStack>
              </Button>
            ) : undefined}
            {downloadMessage ? (
              <Text font="caption" foregroundStyle="secondaryLabel">{downloadMessage}</Text>
            ) : undefined}
          </Section>

          <Section title="追踪">
            {trackerLogged.length === 0 ? (
              <NavigationLink destination={<TrackerView />}>
                <HStack
                  spacing={8}
                  padding={{ vertical: 4 }}
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                  contentShape="rect"
                >
                  <Text foregroundStyle="label">配置追踪服务</Text>
                  <Spacer />
                  <Text font="caption" foregroundStyle="secondaryLabel">未登录</Text>
                  <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
                </HStack>
              </NavigationLink>
            ) : (
              <>
                {trackerLogged.map((type) => {
                  const trackerName = type === TrackerType.AniList ? "AniList" : "MyAnimeList"
                  const entry = trackerEntries.find((e) => e.trackerType === type)
                  const searching = trackerSearchType === type
                  return (
                    <VStack
                      key={`tracker-${type}`}
                      alignment="leading"
                      spacing={6}
                      padding={{ vertical: 4 }}
                      frame={{ maxWidth: "infinity" }}
                    >
                      <HStack spacing={8} alignment="center">
                        <Text font="subheadline" fontWeight="semibold" foregroundStyle="label">
                          {trackerName}
                        </Text>
                        <Spacer />
                        {entry ? (
                          <Text font="caption" foregroundStyle={ACCENT}>
                            进度 {entry.progress}
                            {entry.totalChapters > 0 ? `/${entry.totalChapters}` : ""} ·{" "}
                            {trackStatusLabel(entry.status)}
                          </Text>
                        ) : (
                          <Text font="caption" foregroundStyle="secondaryLabel">未关联</Text>
                        )}
                      </HStack>

                      {entry ? (
                        <>
                          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                            {entry.title || displayTitle} · #{entry.trackerId}
                            {entry.totalVolumes ? ` · 卷 ${entry.volumes || 0}/${entry.totalVolumes}` : ""}
                            {entry.score > 0 ? ` · 评分 ${entry.score}` : ""}
                          </Text>
                          <HStack spacing={8} alignment="center">
                            <Button
                              title={trackBusy ? "处理中…" : "同步本地进度"}
                              buttonStyle="bordered"
                              action={() => void handleTrackSync(type)}
                              disabled={trackBusy}
                            />
                            <Button
                              title="−"
                              buttonStyle="bordered"
                              accessibilityLabel="进度减一"
                              action={() => void handleTrackProgressStep(type, -1)}
                              disabled={trackBusy}
                            />
                            <Text font="caption" monospacedDigit>{entry.progress}</Text>
                            <Button
                              title="+"
                              buttonStyle="bordered"
                              accessibilityLabel="进度加一"
                              action={() => void handleTrackProgressStep(type, 1)}
                              disabled={trackBusy}
                            />
                            <Spacer />
                            <Menu
                              label={
                                <Image
                                  systemName="ellipsis.circle"
                                  font={18}
                                  foregroundStyle="secondaryLabel"
                                />
                              }
                            >
                              <Menu title="状态" systemImage="flag">
                                {[
                                  TrackStatus.Reading,
                                  TrackStatus.Completed,
                                  TrackStatus.Planning,
                                  TrackStatus.OnHold,
                                  TrackStatus.Dropped,
                                  TrackStatus.ReReading,
                                ].map((st) => (
                                  <Button
                                    key={st}
                                    title={trackStatusLabel(st) + (entry.status === st ? " ✓" : "")}
                                    action={() => void handleTrackStatus(type, st)}
                                  />
                                ))}
                              </Menu>
                              <Button
                                title="从追踪器回读进度"
                                systemImage="arrow.down.to.line"
                                action={() => void handleTrackPull(type)}
                              />
                              <Button
                                title={trackEditType === type ? "收起详情编辑" : "编辑详情"}
                                systemImage="slider.horizontal.3"
                                action={() => setTrackEditType(trackEditType === type ? null : type)}
                              />
                              <Button
                                title="在网页查看"
                                systemImage="safari"
                                action={() => openTrackerSite(type)}
                              />
                              <Button
                                title="解除关联"
                                systemImage="xmark"
                                action={() => handleTrackUnlink(type)}
                              />
                            </Menu>
                          </HStack>
                          {trackEditType === type ? (
                            <VStack
                              alignment="leading"
                              spacing={8}
                              padding={{ vertical: 4 }}
                              frame={{ maxWidth: "infinity" }}
                            >
                              <HStack spacing={8} alignment="center">
                                <Text font="caption" foregroundStyle="secondaryLabel">评分</Text>
                                <Button
                                  title="−"
                                  buttonStyle="bordered"
                                  action={() => void handleTrackEdit(type, { score: Math.max(0, (entry.score || 0) - 1) })}
                                  disabled={trackBusy}
                                />
                                <Text font="caption" monospacedDigit>{String(entry.score || 0)}</Text>
                                <Button
                                  title="+"
                                  buttonStyle="bordered"
                                  action={() => void handleTrackEdit(type, { score: Math.min(type === TrackerType.AniList ? 100 : 10, (entry.score || 0) + 1) })}
                                  disabled={trackBusy}
                                />
                                <Text font="caption2" foregroundStyle="tertiaryLabel">
                                  {type === TrackerType.AniList ? "满分 100" : "满分 10"}
                                </Text>
                                <Spacer />
                                <Button title="10" buttonStyle="plain" action={() => void handleTrackEdit(type, { score: type === TrackerType.AniList ? 100 : 10 })} disabled={trackBusy} />
                              </HStack>
                              <HStack spacing={8} alignment="center">
                                <Text font="caption" foregroundStyle="secondaryLabel">已读卷</Text>
                                <Button
                                  title="−"
                                  buttonStyle="bordered"
                                  action={() => void handleTrackEdit(type, { volumes: Math.max(0, (entry.volumes || 0) - 1) })}
                                  disabled={trackBusy}
                                />
                                <Text font="caption" monospacedDigit>
                                  {String(entry.volumes || 0)}{entry.totalVolumes ? `/${entry.totalVolumes}` : ""}
                                </Text>
                                <Button
                                  title="+"
                                  buttonStyle="bordered"
                                  action={() => void handleTrackEdit(type, { volumes: (entry.volumes || 0) + 1 })}
                                  disabled={trackBusy}
                                />
                                <Spacer />
                              </HStack>
                              <HStack spacing={8} alignment="center">
                                <Text font="caption" foregroundStyle="secondaryLabel">章节偏移</Text>
                                <Button
                                  title="−"
                                  buttonStyle="bordered"
                                  action={() => void handleTrackOffset(type, (entry.chapterOffset || 0) - 1)}
                                  disabled={trackBusy}
                                />
                                <Text font="caption" monospacedDigit>
                                  {entry.chapterOffset ? `${entry.chapterOffset > 0 ? "+" : ""}${entry.chapterOffset}` : "0"}
                                </Text>
                                <Button
                                  title="+"
                                  buttonStyle="bordered"
                                  action={() => void handleTrackOffset(type, (entry.chapterOffset || 0) + 1)}
                                  disabled={trackBusy}
                                />
                                <Text font="caption2" foregroundStyle="tertiaryLabel">自动同步时章节号加偏移</Text>
                                <Spacer />
                              </HStack>
                              <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity" }}>
                                <Text font="caption" foregroundStyle="secondaryLabel">开始阅读日期</Text>
                                <HStack spacing={8} alignment="center">
                                  <DatePicker
                                    title=""
                                    value={entry.startReadDate || Date.now()}
                                    displayedComponents={["date"]}
                                    onChanged={(v) => void handleTrackEdit(type, { startReadDate: v })}
                                  />
                                  {entry.startReadDate ? (
                                    <Button title="清除" buttonStyle="plain" action={() => void handleTrackEdit(type, { startReadDate: null })} disabled={trackBusy} />
                                  ) : undefined}
                                  <Spacer />
                                </HStack>
                              </VStack>
                              <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity" }}>
                                <Text font="caption" foregroundStyle="secondaryLabel">完成日期</Text>
                                <HStack spacing={8} alignment="center">
                                  <DatePicker
                                    title=""
                                    value={entry.finishReadDate || Date.now()}
                                    displayedComponents={["date"]}
                                    onChanged={(v) => void handleTrackEdit(type, { finishReadDate: v })}
                                  />
                                  {entry.finishReadDate ? (
                                    <Button title="清除" buttonStyle="plain" action={() => void handleTrackEdit(type, { finishReadDate: null })} disabled={trackBusy} />
                                  ) : undefined}
                                  <Spacer />
                                </HStack>
                              </VStack>
                            </VStack>
                          ) : undefined}
                        </>
                      ) : searching ? (
                        <VStack alignment="leading" spacing={6}>
                          {trackerSearchLoading ? (
                            <LoadingState text={`正在搜索 ${trackerName}…`} />
                          ) : trackerSearchResults.length === 0 ? (
                            <Text font="caption" foregroundStyle="secondaryLabel">没有搜索结果</Text>
                          ) : (
                            trackerSearchResults.slice(0, 10).map((result) => (
                              <Button
                                key={`${type}-${result.id}`}
                                buttonStyle="plain"
                                action={() => void chooseTrackResult(type, result)}
                                disabled={trackBusy}
                              >
                                <HStack
                                  spacing={8}
                                  alignment="center"
                                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                                  contentShape="rect"
                                >
                                  <RemoteImage
                                    url={result.coverUrl}
                                    width={36}
                                    height={52}
                                    cornerRadius={6}
                                    fallbackText={result.title}
                                  />
                                  <VStack alignment="leading" spacing={2}>
                                    <Text font="subheadline" lineLimit={1}>{result.title}</Text>
                                    <Text font="caption2" foregroundStyle="secondaryLabel">
                                      #{result.id}
                                      {result.totalChapters ? ` · ${result.totalChapters} 话` : ""}
                                      {result.tracked ? " · 已追踪" : ""}
                                    </Text>
                                  </VStack>
                                  <Spacer />
                                  <Image systemName="plus.circle" font={16} foregroundStyle={ACCENT} />
                                </HStack>
                              </Button>
                            ))
                          )}
                          <Button title="取消搜索" buttonStyle="plain" action={cancelTrackSearch} />
                        </VStack>
                      ) : (
                        <Button
                          buttonStyle="plain"
                          action={() => void openTrackSearch(type)}
                          disabled={trackBusy}
                        >
                          <HStack
                            spacing={10}
                            padding={{ vertical: 4 }}
                            frame={{ maxWidth: "infinity", alignment: "leading" }}
                            contentShape="rect"
                          >
                            <Image systemName="magnifyingglass" font={14} foregroundStyle={ACCENT} />
                            <Text foregroundStyle="label">{`在 ${trackerName} 搜索并关联`}</Text>
                            <Spacer />
                            <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
                          </HStack>
                        </Button>
                      )}
                    </VStack>
                  )
                })}
                {trackMessage ? (
                  <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 2 }}>
                    {trackMessage}
                  </Text>
                ) : undefined}
                <NavigationLink destination={<TrackerView />}>
                  <HStack
                    spacing={8}
                    padding={{ vertical: 2 }}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}
                    contentShape="rect"
                  >
                    <Text font="caption" foregroundStyle={ACCENT}>管理追踪服务</Text>
                    <Spacer />
                    <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
                  </HStack>
                </NavigationLink>
              </>
            )}
          </Section>

          {alternateCovers.length > 0 ? (
            <Section title={`备用封面 (${alternateCovers.length})`}>
              <ScrollView axes="horizontal">
                <HStack spacing={10} padding={{ vertical: 4 }}>
                  {[displayCover || "", ...alternateCovers]
                    .filter((u, idx, arr) => !!u && arr.indexOf(u) === idx)
                    .map((url, idx) => {
                      const active = (selectedCover || displayCover) === url
                      return (
                        <Button key={`cover-${idx}`} buttonStyle="plain" action={() => chooseCover(url)}>
                          <VStack alignment="leading" spacing={3} contentShape="rect">
                            <RemoteImage
                              url={url}
                              sourceKey={sourceKey}
                              width={64}
                              height={90}
                              cornerRadius={8}
                              fallbackText={displayTitle}
                            />
                            <Text
                              font="caption2"
                              foregroundStyle={active ? ACCENT : "secondaryLabel"}
                              frame={{ width: 64, alignment: "center" }}
                            >
                              {active ? "当前" : idx === 0 ? "原封面" : `备用 ${idx}`}
                            </Text>
                          </VStack>
                        </Button>
                      )
                    })}
                </HStack>
              </ScrollView>
            </Section>
          ) : undefined}

          <Section
            header={
              <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
                <Text font="footnote" foregroundStyle="secondaryLabel">
                  {`目录 (${visibleChapters.length} 话)`}
                </Text>
                <Spacer />
                <Menu
                  label={
                    <HStack spacing={4} alignment="center">
                      <Image systemName="line.3.horizontal.decrease.circle" font={13} foregroundStyle={ACCENT} />
                      <Text font="footnote" fontWeight="medium" foregroundStyle={ACCENT}>
                        {chapterFilterLabel(chapterFilter)}
                      </Text>
                    </HStack>
                  }
                >
                  {([
                    { value: "all", label: "全部章节" },
                    { value: "unread", label: "仅未读" },
                    { value: "downloaded", label: "仅已下载" },
                    { value: "downloaded-unread", label: "已下载未读" },
                  ] as const).map((opt) => (
                    <Button
                      key={opt.value}
                      title={opt.label + (chapterFilter === opt.value ? " ✓" : "")}
                      action={() => setChapterFilter(opt.value)}
                    />
                  ))}
                  <Menu title="标题显示" systemImage="textformat">
                    {([
                      { value: "default", label: "默认" },
                      { value: "chapter", label: "按章节" },
                      { value: "volume", label: "按卷" },
                    ] as const).map((opt) => (
                      <Button
                        key={opt.value}
                        title={opt.label + (chapterTitleMode === opt.value ? " ✓" : "")}
                        action={() => chooseChapterTitleMode(opt.value)}
                      />
                    ))}
                  </Menu>
                </Menu>
                <Button
                  buttonStyle="plain"
                  action={() => {
                    const next = !selectionMode
                    setSelectionMode(next)
                    if (!next) setSelectedKeys({})
                  }}
                >
                  <Text font="footnote" fontWeight="medium" foregroundStyle={ACCENT}>
                    {selectionMode ? "完成" : "选择"}
                  </Text>
                </Button>
                {chapterSortMenu}
              </HStack>
            }
          >
            {selectionMode ? (
              <VStack
                alignment="leading"
                spacing={8}
                padding={{ vertical: 4 }}
                frame={{ maxWidth: "infinity" }}
              >
                <Text font="caption" foregroundStyle="secondaryLabel">
                  {`已选 ${selectedCount} / ${visibleChapters.length} 话`}
                </Text>
                <HStack spacing={8} alignment="center">
                  <Button
                    title="全选"
                    buttonStyle="bordered"
                    action={() => {
                      const next: Record<string, boolean> = {}
                      for (const ch of visibleChapters) next[ch.key] = true
                      setSelectedKeys(next)
                    }}
                  />
                  <Button
                    title="标已读"
                    buttonStyle="bordered"
                    action={() => void handleBatchMark(true)}
                    disabled={batchBusy || selectedCount === 0}
                  />
                  <Button
                    title="标未读"
                    buttonStyle="bordered"
                    action={() => void handleBatchMark(false)}
                    disabled={batchBusy || selectedCount === 0}
                  />
                  <Spacer />
                </HStack>
                <HStack spacing={8} alignment="center">
                  <Button
                    title={batchBusy ? "处理中…" : "下载所选"}
                    buttonStyle="bordered"
                    action={() => void handleBatchDownload()}
                    disabled={batchBusy || selectedCount === 0}
                  />
                  <Button
                    title="删除所选下载"
                    buttonStyle="bordered"
                    action={handleBatchDeleteDownloads}
                    disabled={batchBusy || selectedCount === 0}
                  />
                  <Spacer />
                </HStack>
              </VStack>
            ) : undefined}
            {chaptersLoading && displayChapters.length === 0 ? (
              <LoadingState text="正在加载章节…" />
            ) : loadError && displayChapters.length === 0 ? (
              <ErrorState message={loadError} onRetry={() => setReloadTick((t) => t + 1)} />
            ) : displayChapters.length === 0 ? (
              <EmptyState systemImage="list.bullet" title="暂无章节" />
            ) : visibleChapters.length === 0 ? (
              <EmptyState
                systemImage="line.3.horizontal.decrease.circle"
                title="没有符合条件的章节"
                subtitle="切换筛选或选择「全部章节」"
              />
            ) : (
              visibleChapters.map((chap) => (
                <ChapterRow
                  key={chap.key}
                  chapter={chap}
                  manga={manga as Manga}
                  allChapters={displayChapters}
                  progress={progressMap[chap.key]}
                  onProgressChange={() => setProgressTick((t) => t + 1)}
                  duplicate={readerSettings.markDuplicateChapters && duplicateChapterKeys.has(chap.key)}
                  downloaded={!!downloadedKeys[chap.key]}
                  downloadBusy={!!chapterDownloadBusy[chap.key]}
                  onDownload={() => void handleDownloadChapter(chap)}
                  onMarkRead={() => handleMarkChapterRead(chap, true)}
                  onMarkUnread={() => handleMarkChapterRead(chap, false)}
                  titleMode={chapterTitleMode}
                  selectable={selectionMode}
                  selected={!!selectedKeys[chap.key]}
                  onToggleSelect={() => toggleSelectChapter(chap.key)}
                />
              ))
            )}
          </Section>
        </>
      )}
    </List>
  )
}
