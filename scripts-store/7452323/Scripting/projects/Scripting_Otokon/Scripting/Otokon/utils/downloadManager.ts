// ============================================================
// downloadManager — 章节下载到本机与本地页读取
// 目录：App Group/aidoku_downloads/<source>/<manga>/<chapter>/
// ============================================================

import {
  Chapter,
  ContentRating,
  DownloadEntry,
  DownloadStatus,
  Manga,
  MangaStatus,
  Page,
  Viewer,
} from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { sessionFetchBytes } from "./httpSession"
import { Source } from "../sources/Source"
import { ensureWasmSource } from "../sources/wasmSource"

const DOWNLOADS_ROOT = FileManager.appGroupDocumentsDirectory + "/aidoku_downloads"

function hashStr(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, "0")
}

function safeSegment(value: string): string {
  const raw = String(value || "x")
  const cleaned = raw.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 48)
  return `${cleaned || "x"}_${hashStr(raw)}`
}

export function downloadIdFor(sourceKey: string, mangaKey: string, chapterKey: string): string {
  return `${sourceKey}::${mangaKey}::${chapterKey}`
}

export function chapterDownloadDir(sourceKey: string, mangaKey: string, chapterKey: string): string {
  return `${DOWNLOADS_ROOT}/${safeSegment(sourceKey)}/${safeSegment(mangaKey)}/${safeSegment(chapterKey)}`
}

function ensureDownloadsDir(): boolean {
  try {
    if (!FileManager.existsSync(DOWNLOADS_ROOT)) {
      FileManager.createDirectorySync(DOWNLOADS_ROOT, true)
    }
    return true
  } catch {
    return false
  }
}

function pageFilePath(dir: string, index: number): string {
  return `${dir}/p${String(index).padStart(3, "0")}.img`
}

export function getDownloadedPages(
  sourceKey: string,
  mangaKey: string,
  chapterKey: string,
): Page[] | null {
  try {
    const entry = StorageManager.getDownload({ sourceKey, mangaKey, chapterKey })
    if (!entry || entry.status !== DownloadStatus.Finished) return null
    if (!Array.isArray(entry.pages) || entry.pages.length === 0) return null
    const dir = chapterDownloadDir(sourceKey, mangaKey, chapterKey)
    if (entry.archivePath && entry.archivePath.startsWith("/") && FileManager.existsSync(entry.archivePath)) {
      if (!FileManager.existsSync(dir)) {
        try {
          FileManager.unzipSync(entry.archivePath, dir)
        } catch {
          return null
        }
      }
      // 解压完成后删除压缩包，保持目录内文件与 pages 路径一致
      try {
        FileManager.removeSync(entry.archivePath)
      } catch {
        // ignore
      }
      try {
        StorageManager.updateDownload(entry.id, { archivePath: undefined })
      } catch {
        // ignore
      }
    }
    const hasFiles = entry.pages.every(
      (p) => !p.imageURL || !p.imageURL.startsWith("/") || FileManager.existsSync(p.imageURL),
    )
    return hasFiles ? entry.pages : null
  } catch {
    return null
  }
}

export function getDownloadCountForManga(sourceKey: string, mangaKey: string): number {
  return StorageManager.getDownloads().filter(
    (d) => d.sourceKey === sourceKey && d.mangaKey === mangaKey && d.status === DownloadStatus.Finished,
  ).length
}

function syncLibraryDownloadCount(sourceKey: string, mangaKey: string): void {
  try {
    if (!StorageManager.hasManga(sourceKey, mangaKey)) return
    const count = getDownloadCountForManga(sourceKey, mangaKey)
    const lib = StorageManager.getLibraryManga(sourceKey, mangaKey)
    if (lib && lib.downloads !== count) {
      StorageManager.updateLibraryManga(sourceKey, mangaKey, { downloads: count })
    }
  } catch {
    // ignore
  }
}

export function deleteDownloadById(id: string): void {
  const entry = StorageManager.getDownloads().find((d) => d.id === id)
  if (!entry) return
  try {
    const dir = chapterDownloadDir(entry.sourceKey, entry.mangaKey, entry.chapterKey)
    if (FileManager.existsSync(dir)) FileManager.removeSync(dir)
    if (entry.archivePath && FileManager.existsSync(entry.archivePath)) {
      FileManager.removeSync(entry.archivePath)
    }
    if (FileManager.existsSync(`${dir}.zip`)) FileManager.removeSync(`${dir}.zip`)
  } catch {
    // ignore file removal errors
  }
  StorageManager.removeDownload(id)
  syncLibraryDownloadCount(entry.sourceKey, entry.mangaKey)
}

export function deleteAllDownloadsForManga(sourceKey: string, mangaKey: string): void {
  const entries = StorageManager.getDownloads().filter(
    (d) => d.sourceKey === sourceKey && d.mangaKey === mangaKey,
  )
  for (const entry of entries) {
    try {
      const dir = chapterDownloadDir(sourceKey, mangaKey, entry.chapterKey)
      if (FileManager.existsSync(dir)) FileManager.removeSync(dir)
    } catch {
      // ignore
    }
    StorageManager.removeDownload(entry.id)
  }
  syncLibraryDownloadCount(sourceKey, mangaKey)
}

export function deleteAllDownloads(): void {
  const entries = StorageManager.getDownloads()
  for (const entry of entries) {
    try {
      const dir = chapterDownloadDir(entry.sourceKey, entry.mangaKey, entry.chapterKey)
      if (FileManager.existsSync(dir)) FileManager.removeSync(dir)
    } catch {
      // ignore
    }
  }
  try {
    if (FileManager.existsSync(DOWNLOADS_ROOT)) FileManager.removeSync(DOWNLOADS_ROOT)
  } catch {
    // ignore
  }
  StorageManager.saveDownloads([])
  try {
    for (const item of StorageManager.getLibrary()) {
      if (item.downloads) {
        StorageManager.updateLibraryManga(item.sourceId, item.mangaId, { downloads: 0 })
      }
    }
  } catch {
    // ignore
  }
}

const inFlight = new Map<string, Promise<DownloadEntry>>()
const cancelledIds = new Set<string>()

export function cancelDownload(id: string): void {
  cancelledIds.add(id)
}

async function ensureWifiAllowed(): Promise<void> {
  try {
    if (StorageManager.getGeneralSettings().downloadOnlyOnWifi === false) return
    const state: any = await (Device as any).getNetworkState()
    const ifaces: string[] = Array.isArray(state?.interfaces) ? state.interfaces : []
    if (state?.status && state.status !== "satisfied") throw new Error("当前网络不可用")
    if (ifaces.length > 0 && !ifaces.includes("wifi")) {
      throw new Error("仅 Wi-Fi 下载：请连接 Wi-Fi 后重试")
    }
  } catch (e: any) {
    const msg = String(e?.message || "")
    if (msg.includes("仅 Wi-Fi") || msg.includes("网络不可用")) throw e
    // 无法检测网络类型时不阻止下载
  }
}

export async function resumeDownloadById(entry: DownloadEntry): Promise<DownloadEntry> {
  const source = await ensureWasmSource(entry.sourceKey)
  const manga: Manga = {
    sourceKey: entry.sourceKey,
    key: entry.mangaKey,
    title: entry.mangaTitle || entry.mangaKey,
    cover: entry.coverUrl,
    status: MangaStatus.Unknown,
    contentRating: ContentRating.Safe,
    viewer: Viewer.Default,
  }
  const chapter: Chapter = { key: entry.chapterKey, title: entry.chapterTitle }
  return downloadChapter(source, manga, chapter)
}

export interface DownloadProgressInfo {
  id: string
  downloadedPages: number
  totalPages: number
  status: DownloadStatus
  error?: string
}

export function downloadChapter(
  source: Source,
  manga: Manga,
  chapter: Chapter,
  onProgress?: (info: DownloadProgressInfo) => void,
): Promise<DownloadEntry> {
  const id = downloadIdFor(source.id, manga.key, chapter.key)
  const existingPromise = inFlight.get(id)
  if (existingPromise) return existingPromise

  const task = (async () => {
    const sourceKey = source.id
    const mangaKey = manga.key
    const chapterKey = chapter.key
    const existing = StorageManager.getDownload({ sourceKey, mangaKey, chapterKey })
    if (existing && existing.status === DownloadStatus.Finished) {
      const pagesOk =
        existing.pages.length > 0 &&
        existing.pages.every(
          (p) => !p.imageURL || !p.imageURL.startsWith("/") || FileManager.existsSync(p.imageURL),
        )
      if (pagesOk) return existing
    }
    await ensureWifiAllowed()
    if (!ensureDownloadsDir()) throw new Error("无法创建下载目录")
    const dir = chapterDownloadDir(sourceKey, mangaKey, chapterKey)
    if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true)

    const remotePages = await source.getPageList(chapter, manga)
    const total = remotePages.length
    const previous = StorageManager.getDownload({ sourceKey, mangaKey, chapterKey })
    const reusable: (Page | undefined)[] = new Array(remotePages.length)
    if (
      previous &&
      (previous.status === DownloadStatus.Downloading ||
        previous.status === DownloadStatus.Failed ||
        previous.status === DownloadStatus.Pending) &&
      Array.isArray(previous.pages)
    ) {
      for (let i = 0; i < Math.min(previous.pages.length, remotePages.length); i++) {
        const oldPage = previous.pages[i]
        const remotePage = remotePages[i]
        if (!oldPage || oldPage.key !== remotePage.key) break
        if (!remotePage.imageURL) {
          reusable[i] = { ...remotePage, ...oldPage }
          continue
        }
        const oldPath = typeof oldPage.imageURL === "string" ? oldPage.imageURL : ""
        const idxPath = pageFilePath(dir, i)
        const existingPath =
          oldPath.startsWith("/") && FileManager.existsSync(oldPath)
            ? oldPath
            : FileManager.existsSync(idxPath)
              ? idxPath
              : ""
        if (!existingPath) break
        reusable[i] = { ...remotePage, ...oldPage, imageURL: existingPath }
      }
    }
    const reusedCount = reusable.reduce((n, p) => n + (p ? 1 : 0), 0)

    let entry: DownloadEntry = {
      id,
      sourceKey,
      mangaKey,
      chapterKey,
      mangaTitle: manga.title || mangaKey,
      chapterTitle: chapter.title,
      coverUrl: manga.cover,
      status: DownloadStatus.Downloading,
      progress: total > 0 ? reusedCount / total : 0,
      totalPages: total,
      downloadedPages: reusedCount,
      pages: [],
    }
    StorageManager.addDownload(entry)
    onProgress?.({
      id,
      downloadedPages: reusedCount,
      totalPages: total,
      status: DownloadStatus.Downloading,
    })

    const baseHeaders = source.getImageHeaders ? source.getImageHeaders() : {}
    const localPages: Page[] = []
    let done = reusedCount
    try {
      for (let i = 0; i < remotePages.length; i++) {
        if (cancelledIds.has(id)) throw new Error("已取消")
        if (reusable[i]) {
          localPages.push(reusable[i] as Page)
          continue
        }
        const page = remotePages[i]
        if (!page.imageURL) {
          localPages.push({ ...page })
          done += 1
          continue
        }
        const isRemote = /^https?:\/\//i.test(page.imageURL)
        if (!isRemote) {
          localPages.push({ ...page })
          done += 1
          continue
        }
        const req = page.imageRequest
        const headers: Record<string, string> = {
          ...baseHeaders,
          ...(page.headers || {}),
          ...(req?.headers || {}),
        }
        const init: any = { headers, timeout: 30 }
        const method = (req?.method || "GET").toUpperCase()
        if (method !== "GET") init.method = method
        if (req?.bodyBase64) {
          const body = Data.fromBase64String(req.bodyBase64)
          if (body) init.body = body
        }
        const resp = await sessionFetchBytes(page.imageURL, init, { cloudflare: false })
        if (resp.status < 200 || resp.status >= 300) throw new Error(`HTTP ${resp.status}`)
        let bytes: Uint8Array = resp.bytes
        if (!bytes || bytes.length === 0) throw new Error("空响应")
        try {
          const processed = await source.processPageImage(page, bytes, headers)
          if (processed && processed.length > 0) bytes = processed
        } catch {
          // 源侧处理失败保留原图
        }
        const path = pageFilePath(dir, i)
        await FileManager.writeAsBytes(path, bytes)
        localPages.push({
          ...page,
          imageURL: path,
          imageRequest: undefined,
          headers: undefined,
          context: undefined,
        })
        done += 1
        entry = {
          ...entry,
          status: DownloadStatus.Downloading,
          downloadedPages: done,
          totalPages: total,
          progress: total > 0 ? done / total : 1,
          pages: localPages.slice(),
        }
        StorageManager.updateDownload(id, {
          status: entry.status,
          downloadedPages: done,
          progress: entry.progress,
          pages: entry.pages,
        })
        onProgress?.({
          id,
          downloadedPages: done,
          totalPages: total,
          status: DownloadStatus.Downloading,
        })
      }
      let finished: DownloadEntry = {
        ...entry,
        status: DownloadStatus.Finished,
        progress: 1,
        downloadedPages: done,
        totalPages: total,
        pages: localPages,
      }
      try {
        const compressEnabled = StorageManager.getGeneralSettings().downloadCompress !== false
        if (compressEnabled && total > 0) {
          const zipPath = `${dir}.zip`
          try {
            if (FileManager.existsSync(zipPath)) FileManager.removeSync(zipPath)
          } catch {
            // ignore stale archive
          }
          await FileManager.zip(dir, zipPath, false)
          if (FileManager.existsSync(zipPath)) {
            try {
              FileManager.removeSync(dir)
            } catch {
              // 目录删除失败时保留未压缩文件
            }
            if (!FileManager.existsSync(dir)) {
              finished = { ...finished, archivePath: zipPath }
            }
          }
        }
      } catch {
        // 压缩失败时保留未压缩文件
      }
      StorageManager.updateDownload(id, {
        status: DownloadStatus.Finished,
        progress: 1,
        downloadedPages: done,
        totalPages: total,
        pages: localPages,
        archivePath: finished.archivePath,
      })
      syncLibraryDownloadCount(sourceKey, mangaKey)
      onProgress?.({ id, downloadedPages: done, totalPages: total, status: DownloadStatus.Finished })
      return finished
    } catch (e: any) {
      const cancelled = cancelledIds.has(id)
      const failStatus = cancelled ? DownloadStatus.Pending : DownloadStatus.Failed
      StorageManager.updateDownload(id, {
        status: failStatus,
        pages: localPages.slice(),
        downloadedPages: done,
        progress: total > 0 ? done / total : 0,
      })
      onProgress?.({
        id,
        downloadedPages: done,
        totalPages: total,
        status: failStatus,
        error: cancelled ? "已取消" : String(e?.message || e || "下载失败"),
      })
      throw e
    } finally {
      cancelledIds.delete(id)
    }
  })()

  inFlight.set(id, task)
  task.finally(() => {
    inFlight.delete(id)
  }).catch(() => {})
  return task
}

export async function downloadChapters(
  source: Source,
  manga: Manga,
  chapters: Chapter[],
  onProgress?: (index: number, total: number, info: DownloadProgressInfo) => void,
): Promise<{ ok: number; failed: number }> {
  if (chapters.length === 0) return { ok: 0, failed: 0 }
  const parallel = StorageManager.getGeneralSettings().downloadParallel !== false
  const concurrency = parallel ? Math.min(2, chapters.length) : 1
  let next = 0
  let ok = 0
  let failed = 0
  const worker = async () => {
    while (true) {
      const i = next
      next += 1
      if (i >= chapters.length) return
      try {
        await downloadChapter(source, manga, chapters[i], (info) => {
          onProgress?.(i, chapters.length, info)
        })
        ok += 1
      } catch {
        failed += 1
      }
      await new Promise<void>((resolve) => setTimeout(() => resolve(), 0))
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()))
  return { ok, failed }
}
