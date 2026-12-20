// ============================================================
// MigrateView — 换源迁移
// 把书架漫画从当前源迁移到另一个已添加的源：
// 匹配目标源章节、迁移阅读进度/历史/追踪条目/书架条目
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
  useMemo,
  useState,
} from "scripting"
import {
  Chapter,
  ContentRating,
  Manga,
  MangaInfo,
  MangaStatus,
  Viewer,
} from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { ensureWasmSource } from "../sources/wasmSource"
import { getCachedDetail, saveCachedDetail } from "../utils/detailCache"
import { TrackerManager } from "../tracking/tracker"
import { EmptyState, LoadingState } from "../components/UI"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"

type Step = "pickManga" | "pickSource" | "pickTarget"

export function MigrateView() {
  const [library, setLibrary] = useState<MangaInfo[]>(() => StorageManager.getLibrary())
  const [step, setStep] = useState<Step>("pickManga")
  const [oldInfo, setOldInfo] = useState<MangaInfo | null>(null)
  const [destId, setDestId] = useState("")
  const [query, setQuery] = useState("")
  const [searchResults, setSearchResults] = useState<Manga[]>([])
  const [searching, setSearching] = useState(false)
  const [migrating, setMigrating] = useState(false)
  const [message, setMessage] = useState("")

  const availableSources = useMemo(() => {
    return StorageManager.getExternalSources().filter((s) => s.id !== oldInfo?.sourceId)
  }, [oldInfo])

  const destName = useMemo(() => {
    const found = StorageManager.getExternalSources().find((s) => s.id === destId)
    return found?.name || destId
  }, [destId])

  async function doSearch(sourceId: string, q: string) {
    if (searching || migrating) return
    const text = q.trim()
    if (!text) {
      setMessage("请输入搜索关键词")
      return
    }
    setSearching(true)
    setMessage("")
    try {
      const src = await ensureWasmSource(sourceId)
      const res = await src.searchManga(text, 1)
      const list = Array.isArray(res?.manga) ? res.manga : []
      setSearchResults(list)
      if (list.length === 0) setMessage("没有搜索结果，可调整关键词后重试")
    } catch (e: any) {
      setMessage(String(e?.message || e || "搜索失败"))
    } finally {
      setSearching(false)
    }
  }

  async function handleMigrate(target: Manga) {
    if (!oldInfo || !destId || migrating) return
    setMigrating(true)
    setMessage("正在迁移…")
    try {
      const oldSourceId = oldInfo.sourceId
      const oldMangaId = oldInfo.mangaId
      let oldChapters: Chapter[] = getCachedDetail(oldSourceId, oldMangaId)?.chapters || []
      if (oldChapters.length === 0) {
        try {
          const oldSrc = await ensureWasmSource(oldSourceId)
          oldChapters = await oldSrc.getChapterList({
            sourceKey: oldSourceId,
            key: oldMangaId,
            title: oldInfo.title || oldMangaId,
            cover: oldInfo.coverUrl,
            status: MangaStatus.Unknown,
            contentRating: ContentRating.Safe,
            viewer: Viewer.Default,
          })
        } catch {
          oldChapters = []
        }
      }
      const destSrc = await ensureWasmSource(destId)
      const destChapters = await destSrc.getChapterList(target)
      try {
        saveCachedDetail(destId, target.key, target, destChapters)
      } catch {
        // ignore cache errors
      }

      const byNumber = new Map<string, Chapter>()
      const byTitle = new Map<string, Chapter>()
      for (const ch of destChapters) {
        if (ch.chapterNumber != null) {
          byNumber.set(`${ch.volumeNumber ?? ""}:${ch.chapterNumber}`, ch)
        }
        if (ch.title) byTitle.set(ch.title.trim(), ch)
      }

      const oldMap = StorageManager.getProgressMap(oldSourceId, oldMangaId)
      const oldHistory = StorageManager
        .getHistory()
        .filter((h) => h.sourceId === oldSourceId && h.mangaId === oldMangaId)
      let migratedProgress = 0
      let migratedHistory = 0

      for (const oldCh of oldChapters) {
        const titleKey = (oldCh.title || "").trim()
        const newCh =
          oldCh.chapterNumber != null
            ? byNumber.get(`${oldCh.volumeNumber ?? ""}:${oldCh.chapterNumber}`) || byTitle.get(titleKey)
            : byTitle.get(titleKey)
        if (!newCh) continue
        const prog = oldMap.get(oldCh.key)
        if (prog) {
          StorageManager.setProgress(
            { sourceKey: destId, mangaKey: target.key, chapterKey: newCh.key },
            prog.progress,
            prog.totalPages,
            prog.completed,
            prog.scrollPosition,
          )
          migratedProgress += 1
        }
        const h = oldHistory.find((x) => x.chapterId === oldCh.key)
        if (h) {
          StorageManager.addHistory({
            ...h,
            sourceId: destId,
            mangaId: target.key,
            chapterId: newCh.key,
            chapterTitle: newCh.title || h.chapterTitle,
            mangaTitle: target.title || h.mangaTitle,
            coverUrl: target.cover || h.coverUrl,
          })
          StorageManager.removeHistory(oldSourceId, oldMangaId, oldCh.key)
          migratedHistory += 1
        }
      }

      const migratedTracks = TrackerManager.migrateTrackEntries(
        oldSourceId,
        oldMangaId,
        destId,
        target.key,
      )

      const wasInLibrary = StorageManager.hasManga(oldSourceId, oldMangaId)
      const existingDest = StorageManager.getLibraryManga(destId, target.key)
      if (wasInLibrary) {
        const oldLib = StorageManager.getLibraryManga(oldSourceId, oldMangaId) || oldInfo
        StorageManager.removeFromLibrary(oldSourceId, oldMangaId)
        StorageManager.addToLibrary({
          mangaId: target.key,
          sourceId: destId,
          title: target.title || oldLib.title,
          coverUrl: target.cover || oldLib.coverUrl,
          unread: oldLib.unread,
          downloads: existingDest?.downloads || 0,
          category: oldLib.category,
          dateAdded: oldLib.dateAdded,
          lastOpened: oldLib.lastOpened,
          lastRead: oldLib.lastRead,
          lastUpdated: oldLib.lastUpdated,
          chapterCount: destChapters.length || oldLib.chapterCount,
          lastReadChapter: oldLib.lastReadChapter,
        })
      }

      setMessage(
        `迁移完成：目标章节 ${destChapters.length} 话 · 进度 ${migratedProgress} 条 · 历史 ${migratedHistory} 条 · 追踪 ${migratedTracks} 条`,
      )
      setLibrary(StorageManager.getLibrary())
      setOldInfo(null)
      setStep("pickManga")
      setSearchResults([])
      setDestId("")
      StorageManager.broadcast()
    } catch (e: any) {
      setMessage(`迁移失败：${String(e?.message || e || "未知错误")}`)
    } finally {
      setMigrating(false)
    }
  }

  return (
    <List
      navigationTitle="换源迁移"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      {message ? (
        <Section>
          <Text font="caption" foregroundStyle={message.startsWith("迁移失败") ? "systemRed" : "secondaryLabel"}>
            {message}
          </Text>
        </Section>
      ) : undefined}

      {step === "pickManga" ? (
        <Section title={`选择要迁移的漫画 (${library.length})`}>
          {library.length === 0 ? (
            <EmptyState
              systemImage="arrow.left.arrow.right"
              title="书架为空"
              subtitle="先将漫画加入书架后再进行换源迁移"
            />
          ) : (
            library.map((m) => (
              <Button
                key={`${m.sourceId}:${m.mangaId}`}
                buttonStyle="plain"
                action={() => {
                  setOldInfo(m)
                  setStep("pickSource")
                  setMessage("")
                  setDestId("")
                  setSearchResults([])
                }}
              >
                <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                  <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text font="body" lineLimit={1}>{m.title || m.mangaId}</Text>
                    <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                      {`${m.sourceId} · 未读 ${m.unread || 0}${m.category ? ` · 分类 ${m.category}` : ""}`}
                    </Text>
                  </VStack>
                  <Spacer />
                  <Image systemName="chevron.right" font={13} foregroundStyle="tertiaryLabel" />
                </HStack>
              </Button>
            ))
          )}
        </Section>
      ) : undefined}

      {step === "pickSource" && oldInfo ? (
        <>
          <Section title="当前漫画">
            <Text font="body" lineLimit={2}>{oldInfo.title || oldInfo.mangaId}</Text>
            <Text font="caption" foregroundStyle="secondaryLabel">{oldInfo.sourceId}</Text>
          </Section>
          <Section title={`选择目标源 (${availableSources.length})`}>
            {availableSources.length === 0 ? (
              <Text font="caption" foregroundStyle="secondaryLabel">
                没有其他已添加的源；请先在源管理中添加目标 `.aix` 图源。
              </Text>
            ) : (
              availableSources.map((src) => (
                <Button
                  key={src.id}
                  buttonStyle="plain"
                  action={() => {
                    setDestId(src.id)
                    setStep("pickTarget")
                    const q = oldInfo.title || oldInfo.mangaId
                    setQuery(q)
                    setSearchResults([])
                    void doSearch(src.id, q)
                  }}
                >
                  <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font="body" lineLimit={1}>{src.name || src.id}</Text>
                      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{src.id}</Text>
                    </VStack>
                    <Spacer />
                    <Image systemName="chevron.right" font={13} foregroundStyle="tertiaryLabel" />
                  </HStack>
                </Button>
              ))
            )}
          </Section>
          <Section>
            <Button title="返回重选漫画" buttonStyle="plain" action={() => setStep("pickManga")} />
          </Section>
        </>
      ) : undefined}

      {step === "pickTarget" && oldInfo ? (
        <>
          <Section title="迁移目标">
            <Text font="body" lineLimit={1}>{`${oldInfo.title || oldInfo.mangaId}`}</Text>
            <Text font="caption" foregroundStyle="secondaryLabel">
              {`${oldInfo.sourceId}  →  ${destName}`}
            </Text>
          </Section>
          <Section title="搜索目标漫画">
            <HStack spacing={8} alignment="center" padding={{ vertical: 4 }}>
              <TextField
                title="目标漫画"
                value={query}
                onChanged={setQuery}
                prompt="输入目标漫画标题"
              />
              <Button
                title={searching ? "搜索中…" : "搜索"}
                buttonStyle="bordered"
                action={() => void doSearch(destId, query)}
                disabled={searching || migrating}
              />
            </HStack>
          </Section>
          <Section title={`搜索结果 (${searchResults.length})`}>
            {searching ? (
              <LoadingState text="正在搜索目标源…" />
            ) : searchResults.length === 0 ? (
              <Text font="caption" foregroundStyle="secondaryLabel">没有搜索结果</Text>
            ) : (
              searchResults.map((m) => (
                <Button
                  key={`${m.sourceKey}:${m.key}`}
                  buttonStyle="plain"
                  action={() => void handleMigrate(m)}
                  disabled={migrating}
                >
                  <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font="body" lineLimit={1}>{m.title || m.key}</Text>
                      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                        {m.authors && m.authors.length > 0 ? m.authors.join(" · ") : `#${m.key}`}
                      </Text>
                    </VStack>
                    <Spacer />
                    {migrating ? undefined : (
                      <Image systemName="arrow.right.circle.fill" font={18} foregroundStyle={ACCENT} />
                    )}
                  </HStack>
                </Button>
              ))
            )}
          </Section>
          <Section>
            <Button
              title="重新选择目标源"
              buttonStyle="plain"
              action={() => {
                setStep("pickSource")
                setSearchResults([])
              }}
              disabled={migrating}
            />
            <Button
              title="返回选择漫画"
              buttonStyle="plain"
              action={() => {
                setStep("pickManga")
                setOldInfo(null)
              }}
              disabled={migrating}
            />
          </Section>
        </>
      ) : undefined}
    </List>
  )
}
