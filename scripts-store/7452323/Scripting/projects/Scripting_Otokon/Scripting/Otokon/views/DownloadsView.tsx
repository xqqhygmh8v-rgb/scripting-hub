// ============================================================
// DownloadsView — 下载管理（下载队列 / 已下载章节）
// 支持左滑继续/取消/删除、断点续传、封面展示
// ============================================================

import {
  Button,
  HStack,
  Image,
  Label,
  List,
  NavigationLink,
  Section,
  Spacer,
  Text,
  VStack,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import { DownloadEntry, DownloadStatus } from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import {
  cancelDownload,
  deleteAllDownloads,
  deleteDownloadById,
  resumeDownloadById,
} from "../utils/downloadManager"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { EmptyState } from "../components/UI"
import { RemoteImage } from "../utils/RemoteImage"
import { MangaDetailView } from "./MangaDetailView"

function statusText(d: DownloadEntry): string {
  switch (d.status) {
    case DownloadStatus.Finished:
      return `已完成 · ${d.totalPages} 页${d.archivePath ? " · 已压缩" : ""}`
    case DownloadStatus.Downloading:
      return `下载中 ${d.downloadedPages}/${d.totalPages || "?"}`
    case DownloadStatus.Failed:
      return `下载失败 · 已下载 ${d.downloadedPages || 0}/${d.totalPages || "?"} 页`
    default:
      return `等待中 · 已下载 ${d.downloadedPages || 0}/${d.totalPages || "?"} 页`
  }
}

export function DownloadsView() {
  const [downloads, setDownloads] = useState<DownloadEntry[]>(() => StorageManager.getDownloads())
  const [reloadTick, setReloadTick] = useState(0)
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({})
  const [message, setMessage] = useState("")

  useEffect(() => {
    setDownloads(StorageManager.getDownloads())
    const unsub = StorageManager.subscribe(() => {
      setDownloads(StorageManager.getDownloads())
    })
    return () => {
      unsub()
    }
  }, [reloadTick])

  const libraryCovers = useMemo(() => {
    const map: Record<string, string> = {}
    for (const m of StorageManager.getLibrary()) {
      if (m.coverUrl) map[`${m.sourceId}::${m.mangaId}`] = m.coverUrl
    }
    return map
  }, [downloads.length, reloadTick])

  function coverOf(d: DownloadEntry): string | undefined {
    return d.coverUrl || libraryCovers[`${d.sourceKey}::${d.mangaKey}`]
  }

  const queued = downloads.filter((d) => d.status !== DownloadStatus.Finished)
  const finished = downloads.filter((d) => d.status === DownloadStatus.Finished)

  async function handleResume(d: DownloadEntry) {
    if (busyIds[d.id]) return
    setBusyIds((prev) => ({ ...prev, [d.id]: true }))
    setMessage("")
    try {
      await resumeDownloadById(d)
      setMessage(`已下载：${d.mangaTitle || d.mangaKey} · ${d.chapterTitle || d.chapterKey}`)
    } catch (e: any) {
      setMessage(String(e?.message || e || "下载失败"))
    } finally {
      setBusyIds((prev) => ({ ...prev, [d.id]: false }))
      setReloadTick((t) => t + 1)
    }
  }

  function handleCancel(d: DownloadEntry) {
    cancelDownload(d.id)
    setMessage("已取消下载，可稍后继续")
  }

  function handleDelete(d: DownloadEntry) {
    deleteDownloadById(d.id)
    setReloadTick((t) => t + 1)
  }

  return (
    <List
      navigationTitle="下载管理"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      {message ? (
        <Section>
          <Text font="caption" foregroundStyle="secondaryLabel">{message}</Text>
        </Section>
      ) : undefined}

      {downloads.length === 0 ? (
        <Section>
          <EmptyState
            systemImage="arrow.down.circle"
            title="暂无下载"
            subtitle="在漫画详情页或阅读器菜单中下载章节后，可在此管理"
          />
        </Section>
      ) : (
        <>
          {queued.length > 0 ? (
            <Section title={`下载队列 (${queued.length})`}>
              {queued.map((d) => {
                const busy = !!busyIds[d.id]
                const downloading = d.status === DownloadStatus.Downloading
                return (
                  <HStack
                    key={d.id}
                    spacing={12}
                    alignment="center"
                    padding={{ vertical: 4 }}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}
                    contentShape="rect"
                    trailingSwipeActions={{
                      allowsFullSwipe: false,
                      actions: [
                        downloading ? (
                          <Button
                            key="cancel"
                            action={() => handleCancel(d)}
                            tint="systemOrange"
                          >
                            <Label title="取消" systemImage="xmark.circle" />
                          </Button>
                        ) : (
                          <Button
                            key="resume"
                            action={() => void handleResume(d)}
                            tint={ACCENT}
                          >
                            <Label
                              title={d.status === DownloadStatus.Failed ? "重试" : "继续"}
                              systemImage="arrow.down.circle"
                            />
                          </Button>
                        ),
                        <Button
                          key="delete"
                          action={() => handleDelete(d)}
                          tint="systemRed"
                        >
                          <Label title="删除" systemImage="trash" />
                        </Button>,
                      ],
                    }}
                  >
                    <RemoteImage
                      url={coverOf(d)}
                      sourceKey={d.sourceKey}
                      width={44}
                      height={64}
                      cornerRadius={6}
                      fallbackText={d.mangaTitle || d.mangaKey}
                    />
                    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font="body" fontWeight="medium" lineLimit={1}>
                        {d.mangaTitle || d.mangaKey}
                      </Text>
                      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                        {d.chapterTitle || d.chapterKey}
                      </Text>
                      <Text
                        font="caption2"
                        foregroundStyle={d.status === DownloadStatus.Failed ? "systemRed" : "tertiaryLabel"}
                        lineLimit={1}
                      >
                        {busy ? "处理中…" : statusText(d)}
                      </Text>
                    </VStack>
                  </HStack>
                )
              })}
            </Section>
          ) : undefined}

          {finished.length > 0 ? (
            <Section title={`已下载 (${finished.length})`}>
              {finished.map((d) => (
                <NavigationLink
                  key={d.id}
                  destination={
                    <MangaDetailView
                      sourceKey={d.sourceKey}
                      mangaKey={d.mangaKey}
                      preloadedTitle={d.mangaTitle}
                      preloadedCover={coverOf(d)}
                    />
                  }
                  trailingSwipeActions={{
                    allowsFullSwipe: false,
                    actions: [
                      <Button
                        key="delete"
                        action={() => handleDelete(d)}
                        tint="systemRed"
                      >
                        <Label title="删除" systemImage="trash" />
                      </Button>,
                    ],
                  }}
                >
                  <HStack spacing={12} alignment="center" padding={{ vertical: 4 }} contentShape="rect">
                    <RemoteImage
                      url={coverOf(d)}
                      sourceKey={d.sourceKey}
                      width={44}
                      height={64}
                      cornerRadius={6}
                      fallbackText={d.mangaTitle || d.mangaKey}
                    />
                    <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font="body" fontWeight="medium" lineLimit={1}>
                        {d.mangaTitle || d.mangaKey}
                      </Text>
                      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                        {d.chapterTitle || d.chapterKey}
                      </Text>
                      <Text font="caption2" foregroundStyle={ACCENT} lineLimit={1}>
                        {statusText(d)}
                      </Text>
                    </VStack>
                  </HStack>
                </NavigationLink>
              ))}
            </Section>
          ) : undefined}

          <Section>
            <Button
              buttonStyle="plain"
              action={() => {
                deleteAllDownloads()
                setReloadTick((t) => t + 1)
              }}
            >
              <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                <Image systemName="trash.fill" font={15} foregroundStyle="systemRed" />
                <Text foregroundStyle="systemRed">清除全部下载</Text>
                <Spacer />
              </HStack>
            </Button>
          </Section>
        </>
      )}
    </List>
  )
}
