// ============================================================
// Tracker Module — AniList / MyAnimeList
// 对齐官方：OAuth 登录、搜索关联、进度/状态更新
// ============================================================

import { fetch } from "scripting"
import {
  Chapter,
  TrackEntry,
  TrackStatus,
  TrackerType,
  TrackerAuth,
  TrackerState,
} from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { getStructuredTrackEntries, saveStructuredTrackEntries } from "../storage/database"
import {
  exchangeMyAnimeListCode,
  fetchAniListViewer,
  fetchMyAnimeListUser,
  parseAniListCallback,
  parseMyAnimeListCallbackCode,
  refreshMyAnimeListToken,
} from "./oauth"

const KEYS = {
  TRACKER_AUTH: "aidoku_tracker_auth",
  TRACK_ENTRIES: "aidoku_track_entries",
  RELOGIN: "aidoku_tracker_relogin",
}

export interface TrackSearchResult {
  id: string
  title: string
  coverUrl?: string
  description?: string
  status?: string
  totalChapters?: number
  totalVolumes?: number
  tracked?: boolean
}

export interface TrackRemoteState {
  progress?: number
  volumes?: number
  totalChapters?: number
  totalVolumes?: number
  score?: number
  status: TrackStatus
  startReadDate?: number
  finishReadDate?: number
}

export interface TrackUpdateInput {
  progress?: number
  volumes?: number
  status?: TrackStatus
  score?: number
  totalChapters?: number
  totalVolumes?: number
  startReadDate?: number | null
  finishReadDate?: number | null
  chapterOffset?: number
}

const listeners = new Set<() => void>()
let malRefreshPromise: Promise<string> | null = null

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn()
    } catch {
      // ignore listener failures
    }
  })
}

function mapAniListStatus(status?: string): TrackStatus {
  switch (status) {
    case "CURRENT":
      return TrackStatus.Reading
    case "PLANNING":
      return TrackStatus.Planning
    case "COMPLETED":
      return TrackStatus.Completed
    case "DROPPED":
      return TrackStatus.Dropped
    case "PAUSED":
      return TrackStatus.OnHold
    case "REPEATING":
      return TrackStatus.ReReading
    default:
      return TrackStatus.None
  }
}

function toAniListStatus(status: TrackStatus): string | undefined {
  switch (status) {
    case TrackStatus.Reading:
      return "CURRENT"
    case TrackStatus.Planning:
      return "PLANNING"
    case TrackStatus.Completed:
      return "COMPLETED"
    case TrackStatus.Dropped:
      return "DROPPED"
    case TrackStatus.OnHold:
      return "PAUSED"
    case TrackStatus.ReReading:
      return "REPEATING"
    default:
      return undefined
  }
}

function mapMALStatus(status?: string): TrackStatus {
  switch (status) {
    case "reading":
      return TrackStatus.Reading
    case "plan_to_read":
      return TrackStatus.Planning
    case "completed":
      return TrackStatus.Completed
    case "on_hold":
      return TrackStatus.OnHold
    case "dropped":
      return TrackStatus.Dropped
    default:
      return TrackStatus.None
  }
}

function toMALStatus(status: TrackStatus): string | undefined {
  switch (status) {
    case TrackStatus.Reading:
    case TrackStatus.ReReading:
      return "reading"
    case TrackStatus.Planning:
      return "plan_to_read"
    case TrackStatus.Completed:
      return "completed"
    case TrackStatus.OnHold:
      return "on_hold"
    case TrackStatus.Dropped:
      return "dropped"
    default:
      return undefined
  }
}

function fuzzyDateOf(ts?: number): { year: number; month: number; day: number } | undefined {
  if (!ts || !Number.isFinite(ts)) return undefined
  const d = new Date(ts)
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }
}

function timestampFromFuzzy(obj: any): number | undefined {
  if (!obj || !obj.year) return undefined
  const month = Math.max(1, Number(obj.month || 1))
  const day = Math.max(1, Number(obj.day || 1))
  const ts = new Date(Number(obj.year), month - 1, day).getTime()
  return Number.isFinite(ts) ? ts : undefined
}

function malDateString(ts?: number): string | undefined {
  if (!ts || !Number.isFinite(ts)) return undefined
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseDateValue(value: any): number | undefined {
  if (!value) return undefined
  const ts = new Date(String(value)).getTime()
  return Number.isFinite(ts) ? ts : undefined
}

export class TrackerManager {
  // ============ Change notifications ============

  static subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  // ============ Auth ============

  static getAuth(): TrackerState {
    const raw = Storage.get<string>(KEYS.TRACKER_AUTH)
    if (!raw) return {}
    try {
      return JSON.parse(raw)
    } catch {
      return {}
    }
  }

  static setAuth(type: TrackerType, auth: TrackerAuth): void {
    const state = this.getAuth()
    state[type] = auth
    Storage.set(KEYS.TRACKER_AUTH, JSON.stringify(state))
    notifyListeners()
  }

  static isLoggedIn(type: TrackerType): boolean {
    const auth = this.getAuth()[type]
    return !!auth?.accessToken
  }

  static getLoggedInType(): TrackerType | null {
    if (this.isLoggedIn(TrackerType.AniList)) return TrackerType.AniList
    if (this.isLoggedIn(TrackerType.MyAnimeList)) return TrackerType.MyAnimeList
    return null
  }

  // ============ Relogin state ============

  static getNeedsRelogin(): TrackerType[] {
    const raw = Storage.get<string>(KEYS.RELOGIN)
    if (!raw) return []
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as TrackerType[]) : []
    } catch {
      return []
    }
  }

  static markNeedsRelogin(type: TrackerType): void {
    const list = this.getNeedsRelogin()
    if (!list.includes(type)) {
      list.push(type)
      Storage.set(KEYS.RELOGIN, JSON.stringify(list))
      notifyListeners()
    }
  }

  static clearNeedsRelogin(type: TrackerType): void {
    const next = this.getNeedsRelogin().filter((t) => t !== type)
    Storage.set(KEYS.RELOGIN, JSON.stringify(next))
    notifyListeners()
  }

  static authHeader(auth: TrackerAuth): string {
    return `${auth.tokenType || "Bearer"} ${auth.accessToken}`
  }

  static async loginAniListFromCallback(url: string): Promise<TrackerAuth> {
    const tokens = parseAniListCallback(url)
    const viewer = await fetchAniListViewer(tokens.accessToken)
    const auth: TrackerAuth = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenType: tokens.tokenType || "Bearer",
      expiresAt: tokens.expiresAt,
      userId: viewer?.id || "",
      username: viewer?.name,
    }
    this.setAuth(TrackerType.AniList, auth)
    this.clearNeedsRelogin(TrackerType.AniList)
    return auth
  }

  static async loginMyAnimeListFromCallback(url: string, verifier: string): Promise<TrackerAuth> {
    const code = parseMyAnimeListCallbackCode(url)
    const tokens = await exchangeMyAnimeListCode(code, verifier)
    const user = await fetchMyAnimeListUser(tokens.accessToken)
    const auth: TrackerAuth = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenType: tokens.tokenType || "Bearer",
      expiresAt: tokens.expiresAt,
      userId: user?.id || "",
      username: user?.name,
    }
    this.setAuth(TrackerType.MyAnimeList, auth)
    this.clearNeedsRelogin(TrackerType.MyAnimeList)
    return auth
  }

  static async refreshMyAnimeListAuth(): Promise<string> {
    if (malRefreshPromise) return malRefreshPromise
    const task = (async () => {
      const auth = this.getAuth()[TrackerType.MyAnimeList]
      if (!auth?.refreshToken) throw new Error("MyAnimeList 登录已过期，请重新登录")
      const tokens = await refreshMyAnimeListToken(auth.refreshToken)
      const latest = this.getAuth()[TrackerType.MyAnimeList] || auth
      const next: TrackerAuth = {
        ...latest,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken || latest.refreshToken || auth.refreshToken,
        tokenType: tokens.tokenType || latest.tokenType || "Bearer",
        expiresAt: tokens.expiresAt,
      }
      this.setAuth(TrackerType.MyAnimeList, next)
      return next.accessToken
    })()
    malRefreshPromise = task
    task
      .finally(() => {
        if (malRefreshPromise === task) malRefreshPromise = null
      })
      .catch(() => {})
    return task
  }

  static logout(type: TrackerType): void {
    const state = this.getAuth()
    delete state[type]
    Storage.set(KEYS.TRACKER_AUTH, JSON.stringify(state))
    this.saveTrackEntries(this.getTrackEntries().filter((e) => e.trackerType !== type))
    this.clearNeedsRelogin(type)
    notifyListeners()
  }

  // ============ Entries ============

  static getTrackEntries(): TrackEntry[] {
    return getStructuredTrackEntries().slice()
  }

  static saveTrackEntries(entries: TrackEntry[]): void {
    saveStructuredTrackEntries(Array.isArray(entries) ? entries : [])
  }

  static getTrackEntry(mangaId: string, sourceId: string, type: TrackerType): TrackEntry | undefined {
    return this.getTrackEntries().find(
      (t) => t.mangaId === mangaId && t.sourceId === sourceId && t.trackerType === type,
    )
  }

  static getTrackEntriesForManga(sourceId: string, mangaId: string): TrackEntry[] {
    return this.getTrackEntries().filter((t) => t.mangaId === mangaId && t.sourceId === sourceId)
  }

  static saveTrackEntry(entry: TrackEntry): void {
    const entries = this.getTrackEntries()
    const idx = entries.findIndex(
      (t) =>
        t.mangaId === entry.mangaId &&
        t.sourceId === entry.sourceId &&
        t.trackerType === entry.trackerType,
    )
    if (idx >= 0) {
      entries[idx] = entry
    } else {
      entries.push(entry)
    }
    this.saveTrackEntries(entries)
  }

  static removeTrackEntry(mangaId: string, sourceId: string, type: TrackerType): void {
    const next = this.getTrackEntries().filter(
      (t) => !(t.mangaId === mangaId && t.sourceId === sourceId && t.trackerType === type),
    )
    this.saveTrackEntries(next)
    notifyListeners()
  }

  static clearTrackEntries(): void {
    this.saveTrackEntries([])
    notifyListeners()
  }

  static migrateTrackEntries(
    oldSourceId: string,
    oldMangaId: string,
    newSourceId: string,
    newMangaId: string,
  ): number {
    const entries = this.getTrackEntries()
    let count = 0
    const next = entries.map((e) => {
      if (e.sourceId !== oldSourceId || e.mangaId !== oldMangaId) return e
      count += 1
      return { ...e, sourceId: newSourceId, mangaId: newMangaId }
    })
    if (count > 0) {
      this.saveTrackEntries(next)
      notifyListeners()
    }
    return count
  }

  static getTrackUrl(entry: TrackEntry): string {
    if (entry.trackerType === TrackerType.AniList) {
      return `https://anilist.co/manga/${entry.trackerId}`
    }
    return `https://myanimelist.net/manga/${entry.trackerId}`
  }

  // ============ AniList API ============

  static async aniListGraphQL(query: string, variables: Record<string, any> = {}): Promise<any> {
    const auth = this.getAuth()[TrackerType.AniList]
    if (!auth?.accessToken) throw new Error("Not logged into AniList")
    const resp = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.authHeader(auth),
      },
      body: JSON.stringify({ query, variables }),
    })
    let json: any = null
    try {
      json = await (resp as any).json()
    } catch {
      json = null
    }
    if (json?.errors && Array.isArray(json.errors) && json.errors.length > 0) {
      const first = json.errors[0]
      const status = Number(first?.status || 0)
      const message = String(first?.message || "AniList 请求失败")
      const authError =
        status === 401 ||
        status === 403 ||
        /invalid token|unauthorized|expired token|token.*(invalid|expired)/i.test(message)
      if (authError) {
        this.markNeedsRelogin(TrackerType.AniList)
        throw new Error("AniList 登录已失效，请重新登录")
      }
      throw new Error(message)
    }
    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        this.markNeedsRelogin(TrackerType.AniList)
        throw new Error("AniList 登录已失效，请重新登录")
      }
      throw new Error(`AniList HTTP ${resp.status}`)
    }
    return json
  }

  static async searchAniListManga(title: string, includeNsfw: boolean = true): Promise<TrackSearchResult[]> {
    return this.searchTracker(TrackerType.AniList, title, includeNsfw)
  }

  static async searchTracker(
    type: TrackerType,
    title: string,
    includeNsfw: boolean = true,
  ): Promise<TrackSearchResult[]> {
    if (type === TrackerType.AniList) {
      const query = includeNsfw
        ? `query ($search: String) {
            Page(perPage: 20) {
              media(search: $search, type: MANGA) {
                id
                title { userPreferred romaji english native }
                description(asHtml: false)
                status
                format
                coverImage { medium large }
                chapters
                volumes
                mediaListEntry { id }
              }
            }
          }`
        : `query ($search: String) {
            Page(perPage: 20) {
              media(search: $search, type: MANGA, isAdult: false) {
                id
                title { userPreferred romaji english native }
                description(asHtml: false)
                status
                format
                coverImage { medium large }
                chapters
                volumes
                mediaListEntry { id }
              }
            }
          }`
      const data = await this.aniListGraphQL(query, { search: title })
      const media: any[] = data?.data?.Page?.media || []
      return media.map((m) => ({
        id: String(m.id),
        title:
          m.title?.userPreferred ||
          m.title?.english ||
          m.title?.romaji ||
          m.title?.native ||
          "",
        coverUrl: m.coverImage?.medium || m.coverImage?.large || undefined,
        description: m.description || undefined,
        status: m.status || undefined,
        totalChapters: m.chapters || undefined,
        totalVolumes: m.volumes || undefined,
        tracked: !!m.mediaListEntry,
      }))
    }
    const query = String(title || "").slice(0, 64)
    const url = `/manga?q=${encodeURIComponent(query)}&nsfw=${includeNsfw ? "true" : "false"}`
    const resp = await this.malRequest(url)
    let json: any = null
    try {
      json = await (resp as any).json()
    } catch {
      json = null
    }
    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        throw new Error("MyAnimeList 登录已过期，请重新登录")
      }
      throw new Error(String(json?.error || `MyAnimeList HTTP ${resp.status}`))
    }
    const list: any[] = Array.isArray(json?.data) ? json.data.slice(0, 8) : []
    const out: TrackSearchResult[] = []
    for (const row of list) {
      const node = row?.node || row || {}
      const id = String(node.id ?? "")
      if (!id) continue
      let details: any = null
      try {
        const detailResp = await this.malRequest(
          `/manga/${encodeURIComponent(id)}?fields=id,title,synopsis,num_chapters,main_picture,status,media_type,start_date,my_list_status`,
        )
        if (detailResp.ok) details = await (detailResp as any).json()
      } catch {
        details = null
      }
      const m = details || node
      out.push({
        id,
        title: String(m.title || node.title || ""),
        coverUrl:
          m.main_picture?.medium || m.main_picture?.large || node.main_picture?.medium || undefined,
        description: m.synopsis || undefined,
        status: m.status || undefined,
        totalChapters: m.num_chapters || undefined,
        totalVolumes: m.num_volumes || undefined,
        tracked: !!m.my_list_status,
      })
    }
    return out
  }

  static async searchMALManga(title: string): Promise<any[]> {
    return this.searchTracker(TrackerType.MyAnimeList, title, true)
  }

  static async getRemoteState(entry: TrackEntry): Promise<TrackRemoteState | null> {
    if (entry.trackerType === TrackerType.AniList) {
      const data = await this.aniListGraphQL(
        `query ($id: Int) {
          Media(id: $id, type: MANGA) {
            chapters
            volumes
            mediaListEntry {
              status
              score(format: POINT_100)
              progress
              progressVolumes
              startedAt { year month day }
              completedAt { year month day }
            }
          }
        }`,
        { id: Number(entry.trackerId) },
      )
      const media = data?.data?.Media
      if (!media) return null
      const list = media.mediaListEntry
      return {
        progress: list?.progress != null ? Number(list.progress) : undefined,
        volumes: list?.progressVolumes != null ? Number(list.progressVolumes) : undefined,
        totalChapters: media.chapters != null ? Number(media.chapters) : undefined,
        totalVolumes: media.volumes != null ? Number(media.volumes) : undefined,
        score: list?.score != null ? Number(list.score) : undefined,
        status: mapAniListStatus(list?.status),
        startReadDate: timestampFromFuzzy(list?.startedAt),
        finishReadDate: timestampFromFuzzy(list?.completedAt),
      }
    }
    const malId = encodeURIComponent(entry.trackerId)
    const malFields = encodeURIComponent(
      "id,num_chapters,num_volumes,my_list_status{status,score,num_chapters_read,num_volumes_read,start_date,finish_date}",
    )
    let resp = await this.malRequest(`/manga/${malId}?fields=${malFields}`)
    if (!resp.ok) {
      resp = await this.malRequest(`/manga/${malId}?fields=id,num_chapters,num_volumes,my_list_status`)
    }
    let json: any = null
    try {
      json = await (resp as any).json()
    } catch {
      json = null
    }
    if (!resp.ok || !json) return null
    const list = json.my_list_status
    return {
      progress: list?.num_chapters_read != null ? Number(list.num_chapters_read) : undefined,
      volumes: list?.num_volumes_read != null ? Number(list.num_volumes_read) : undefined,
      totalChapters: json.num_chapters || undefined,
      totalVolumes: json.num_volumes || undefined,
      score: list?.score != null ? Number(list.score) : undefined,
      status: mapMALStatus(list?.status),
      startReadDate: parseDateValue(list?.start_date),
      finishReadDate: parseDateValue(list?.finish_date),
    }
  }

  static async pushEntryState(entry: TrackEntry): Promise<void> {
    if (entry.trackerType === TrackerType.AniList) {
      const status = toAniListStatus(entry.status)
      const variables: Record<string, any> = {
        id: Number(entry.trackerId),
        progress: Math.max(0, Math.round(entry.progress || 0)),
      }
      if (status) variables.status = status
      if (entry.score > 0) variables.score = Math.round(entry.score)
      if (entry.volumes != null && entry.volumes > 0) variables.volumeProgress = Math.round(entry.volumes)
      const startedAt = fuzzyDateOf(entry.startReadDate)
      if (startedAt) variables.startedAt = startedAt
      const completedAt = fuzzyDateOf(entry.finishReadDate)
      if (completedAt) variables.completedAt = completedAt
      await this.aniListGraphQL(
        `mutation ($id: Int, $status: MediaListStatus, $progress: Int, $volumeProgress: Int, $score: Int, $startedAt: FuzzyDateInput, $completedAt: FuzzyDateInput) {
          SaveMediaListEntry(
            mediaId: $id,
            status: $status,
            progress: $progress,
            progressVolumes: $volumeProgress,
            scoreRaw: $score,
            startedAt: $startedAt,
            completedAt: $completedAt
          ) { id }
        }`,
        variables,
      )
      return
    }
    const parts: string[] = []
    const status = toMALStatus(entry.status)
    if (status) parts.push(`status=${status}`)
    parts.push(`num_chapters_read=${Math.max(0, Math.round(entry.progress || 0))}`)
    if (entry.volumes != null && entry.volumes > 0) {
      parts.push(`num_volumes_read=${Math.max(0, Math.round(entry.volumes))}`)
    }
    if (entry.score > 0) parts.push(`score=${Math.max(0, Math.min(10, Math.round(entry.score)))}`)
    const startDate = malDateString(entry.startReadDate)
    if (startDate) parts.push(`start_date=${startDate}`)
    const finishDate = malDateString(entry.finishReadDate)
    if (finishDate) parts.push(`finish_date=${finishDate}`)
    const resp = await this.malRequest(
      `/manga/${encodeURIComponent(entry.trackerId)}/my_list_status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: parts.join("&"),
      },
    )
    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        throw new Error("MyAnimeList 登录已过期，请重新登录")
      }
      let errText = `MyAnimeList HTTP ${resp.status}`
      try {
        const json: any = await (resp as any).json()
        if (json?.error) errText = String(json.error)
      } catch {
        // ignore
      }
      throw new Error(errText)
    }
  }

  static async registerTrack(
    type: TrackerType,
    manga: { sourceKey: string; key: string; title: string },
    result: TrackSearchResult,
    progress: number = 0,
  ): Promise<TrackEntry> {
    const rounded = Math.max(0, Math.round(progress))
    const total = result.totalChapters || 0
    const entry: TrackEntry = {
      trackerType: type,
      trackerId: result.id,
      mangaId: manga.key,
      sourceId: manga.sourceKey,
      title: result.title || manga.title,
      status:
        total > 0 && rounded >= total
          ? TrackStatus.Completed
          : rounded > 0
            ? TrackStatus.Reading
            : TrackStatus.Planning,
      progress: rounded,
      totalChapters: total,
      totalVolumes: result.totalVolumes || 0,
      score: 0,
      chapterOffset: 0,
    }
    await this.pushEntryState(entry)
    this.saveTrackEntry(entry)
    notifyListeners()
    return entry
  }

  static async updateEntryState(entry: TrackEntry, patch: TrackUpdateInput): Promise<TrackEntry> {
    const next: TrackEntry = { ...entry }
    if (patch.totalChapters != null) next.totalChapters = patch.totalChapters
    if (patch.totalVolumes != null) next.totalVolumes = patch.totalVolumes
    if (patch.score != null) next.score = patch.score
    if (patch.volumes != null) next.volumes = Math.max(0, Math.round(patch.volumes))
    if (patch.startReadDate !== undefined) {
      next.startReadDate = patch.startReadDate == null ? undefined : patch.startReadDate
    }
    if (patch.finishReadDate !== undefined) {
      next.finishReadDate = patch.finishReadDate == null ? undefined : patch.finishReadDate
    }
    if (patch.chapterOffset != null) next.chapterOffset = Math.round(patch.chapterOffset)
    if (patch.status != null) {
      next.status = patch.status
      if (patch.status === TrackStatus.Reading && !next.startReadDate) next.startReadDate = Date.now()
      if (patch.status === TrackStatus.Completed && !next.finishReadDate) next.finishReadDate = Date.now()
    }
    if (patch.progress != null) {
      next.progress = Math.max(0, Math.round(patch.progress))
      if (patch.status == null) {
        const total = next.totalChapters || 0
        if (total > 0 && next.progress >= total) {
          next.status = TrackStatus.Completed
          if (!next.finishReadDate) next.finishReadDate = Date.now()
        } else if (next.status === TrackStatus.None || next.status === TrackStatus.Planning) {
          next.status = TrackStatus.Reading
        }
        if (next.status === TrackStatus.Reading && !next.startReadDate) next.startReadDate = Date.now()
      }
    }
    await this.pushEntryState(next)
    this.saveTrackEntry(next)
    notifyListeners()
    return next
  }

  static async updateAniListProgress(entry: TrackEntry): Promise<void> {
    await this.pushEntryState({ ...entry, trackerType: TrackerType.AniList })
  }

  static async updateMALProgress(entry: TrackEntry): Promise<void> {
    await this.pushEntryState({ ...entry, trackerType: TrackerType.MyAnimeList })
  }

  static async ensureLinkedAndSync(
    manga: { sourceKey: string; key: string; title: string },
    progress: number,
    totalChapters?: number,
  ): Promise<TrackEntry> {
    const type = this.getLoggedInType()
    if (!type) throw new Error("尚未登录追踪服务")
    let entry = this.getTrackEntry(manga.key, manga.sourceKey, type)
    if (!entry) {
      const results = await this.searchTracker(type, manga.title, true)
      const first = results[0]
      if (!first) throw new Error(type === TrackerType.AniList ? "AniList 未找到该漫画" : "MyAnimeList 未找到该漫画")
      entry = await this.registerTrack(type, manga, first, progress)
      if (totalChapters != null && totalChapters !== entry.totalChapters) {
        entry = { ...entry, totalChapters }
        this.saveTrackEntry(entry)
      }
      return entry
    }
    return this.updateEntryState(entry, {
      progress: Math.max(entry.progress || 0, progress),
      totalChapters: totalChapters != null ? totalChapters : entry.totalChapters,
    })
  }

  static applyChapterOffset(chapter: number, offset: number, maxChapters?: number): number {
    let adjusted = chapter + (offset || 0)
    adjusted = Math.max(0, adjusted)
    if (maxChapters && maxChapters > 0) adjusted = Math.min(adjusted, maxChapters)
    return adjusted
  }

  static async setChapterOffset(entry: TrackEntry, chapterOffset: number): Promise<TrackEntry> {
    const next: TrackEntry = { ...entry, chapterOffset: Math.round(chapterOffset) }
    this.saveTrackEntry(next)
    notifyListeners()
    return next
  }

  /** 从已关联的追踪器回读进度并标记本地章节为已读（对齐官方 getChaptersToSyncProgressFromTracker） */
  static async syncProgressFromTracker(
    manga: { sourceKey: string; key: string; title: string },
    chapters: Chapter[],
  ): Promise<number> {
    if (!Array.isArray(chapters) || chapters.length === 0) return 0
    const entries = this.getTrackEntriesForManga(manga.sourceKey, manga.key).filter((e) =>
      this.isLoggedIn(e.trackerType),
    )
    if (entries.length === 0) return 0
    const progressMap = StorageManager.getProgressMap(manga.sourceKey, manga.key)
    let marked = 0
    for (const entry of entries) {
      let state: TrackRemoteState | null = null
      try {
        state = await this.getRemoteState(entry)
      } catch {
        state = null
      }
      if (!state) continue
      const offset = entry.chapterOffset || 0
      const remoteChapterRaw = state.progress != null ? state.progress : entry.progress || 0
      const remoteChapter = Math.max(0, remoteChapterRaw - offset)
      let highestRead = 0
      let highestVolume = 0
      for (const ch of chapters) {
        const prog = progressMap.get(ch.key)
        if (!prog?.completed) continue
        if (ch.chapterNumber != null) highestRead = Math.max(highestRead, ch.chapterNumber)
        if (ch.volumeNumber != null) highestVolume = Math.max(highestVolume, ch.volumeNumber)
      }
      let toMark: Chapter[] = []
      if (remoteChapter > 0 && remoteChapter > highestRead) {
        toMark = chapters.filter(
          (ch) => ch.chapterNumber != null && Math.floor(ch.chapterNumber) <= remoteChapter,
        )
      }
      const remoteVolume =
        state.volumes != null ? state.volumes : entry.volumes || 0
      if (toMark.length === 0 && remoteVolume > 0 && remoteVolume > highestVolume) {
        toMark = chapters.filter((ch) => ch.volumeNumber != null && ch.volumeNumber <= remoteVolume)
      }
      for (const ch of toMark) {
        if (progressMap.get(ch.key)?.completed) continue
        StorageManager.setProgress(
          { sourceKey: manga.sourceKey, mangaKey: manga.key, chapterKey: ch.key },
          0,
          0,
          true,
        )
        StorageManager.addHistory({
          sourceId: manga.sourceKey,
          mangaId: manga.key,
          chapterId: ch.key,
          progress: 0,
          totalPages: 0,
          completed: true,
          dateRead: Date.now(),
          mangaTitle: manga.title,
          chapterTitle: ch.title,
        })
        marked += 1
      }
    }
    if (marked > 0) {
      try {
        const lib = StorageManager.getLibraryManga(manga.sourceKey, manga.key)
        if (lib) {
          const mapNow = StorageManager.getProgressMap(manga.sourceKey, manga.key)
          const remaining = chapters.filter((ch) => !mapNow.get(ch.key)?.completed).length
          StorageManager.updateLibraryManga(manga.sourceKey, manga.key, { unread: remaining })
        }
      } catch {
        // ignore library update failures
      }
      notifyListeners()
    }
    return marked
  }

  /** 章节读完时同步到已关联的追踪器（对齐官方 setCompleted） */
  static async updateAfterReading(
    manga: { sourceKey: string; key: string; title: string },
    chapterNumber: number | null | undefined,
    chapterListLength?: number,
    volumeNumber?: number | null,
  ): Promise<void> {
    if (chapterNumber == null || !Number.isFinite(chapterNumber) || chapterNumber <= 0) return
    try {
      const settings = StorageManager.getGeneralSettings()
      if (settings.trackerUpdateAfterReading === false) return
    } catch {
      // 读取设置失败时继续同步
    }
    const entries = this.getTrackEntriesForManga(manga.sourceKey, manga.key)
    if (entries.length === 0) return
    let changed = false
    for (const entry of entries) {
      if (!this.isLoggedIn(entry.trackerType)) continue
      const current = entry.progress || 0
      const offset = entry.chapterOffset || 0
      const total = entry.totalChapters > 0 ? entry.totalChapters : chapterListLength || 0
      const adjusted = this.applyChapterOffset(chapterNumber, offset, total > 0 ? total : undefined)
      const nextProgress = Math.max(0, Math.floor(adjusted))
      const progressChanged = nextProgress > current
      const volumeChanged =
        volumeNumber != null &&
        Number.isFinite(volumeNumber) &&
        volumeNumber > (entry.volumes || 0)
      if (!progressChanged && !volumeChanged) continue
      const next: TrackEntry = {
        ...entry,
        progress: progressChanged ? nextProgress : entry.progress,
        volumes: volumeChanged ? Math.floor(volumeNumber as number) : entry.volumes,
        status:
          total > 0 && Math.max(nextProgress, current) >= total
            ? TrackStatus.Completed
            : entry.status === TrackStatus.Completed
              ? TrackStatus.ReReading
              : TrackStatus.Reading,
      }
      if (next.status === TrackStatus.Completed && !next.finishReadDate) next.finishReadDate = Date.now()
      if (next.status === TrackStatus.Reading && !next.startReadDate) next.startReadDate = Date.now()
      try {
        await this.pushEntryState(next)
        this.saveTrackEntry(next)
        changed = true
      } catch {
        // 单个追踪器失败不影响其它追踪器
      }
    }
    if (changed) notifyListeners()
  }

  // ============ MyAnimeList API ============

  private static async malRequest(pathOrUrl: string, init?: any): Promise<any> {
    const readAuth = () => this.getAuth()[TrackerType.MyAnimeList]
    const auth = readAuth()
    if (!auth?.accessToken) throw new Error("尚未登录 MyAnimeList")
    const url = pathOrUrl.startsWith("http")
      ? pathOrUrl
      : `https://api.myanimelist.net/v2${pathOrUrl}`
    const doFetch = async (token: string) => {
      const raw = await fetch(url, {
        ...(init || {}),
        headers: {
          ...(init?.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      })
      let json: any = null
      let text = ""
      try {
        text = String(await (raw as any).text())
      } catch {
        text = ""
      }
      if (text) {
        try {
          json = JSON.parse(text)
        } catch {
          json = null
        }
      }
      return {
        status: raw.status,
        ok: raw.ok,
        statusText: raw.statusText || "",
        __json: json,
        __text: text,
        json: async () => json,
        text: async () => (json != null ? JSON.stringify(json) : text),
      }
    }
    const isAuthFailure = (r: any): boolean => {
      if (r.status === 401 || r.status === 403) return true
      if (r.status !== 400) return false
      const body = `${JSON.stringify(r.__json || "")} ${r.__text || ""}`
      return /invalid_token|invalid token|token.*(expired|invalid)|unauthorized/i.test(body)
    }
    let token = auth.accessToken
    const expired = auth.expiresAt != null && auth.expiresAt > 0 && Date.now() >= auth.expiresAt - 60000
    if (expired && auth.refreshToken) {
      try {
        token = await this.refreshMyAnimeListAuth()
      } catch {
        // 预先刷新失败时先用旧 token 请求
      }
    }
    let resp = await doFetch(token)
    if (isAuthFailure(resp)) {
      const latest = readAuth()
      if (latest?.accessToken && latest.accessToken !== token) {
        token = latest.accessToken
        resp = await doFetch(token)
      }
      if (isAuthFailure(resp) && latest?.refreshToken) {
        try {
          token = await this.refreshMyAnimeListAuth()
          resp = await doFetch(token)
        } catch {
          // 刷新失败时保留原响应，让调用方给出提示
        }
      }
    }
    if (isAuthFailure(resp)) this.markNeedsRelogin(TrackerType.MyAnimeList)
    return resp
  }
}
