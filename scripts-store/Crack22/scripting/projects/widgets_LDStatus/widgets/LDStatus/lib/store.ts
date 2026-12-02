declare const Storage: any

import { DEFAULT_PREFS, overallPct, metCount } from "./model"
import type { HistoryPoint, Prefs, Snapshot, SiteId } from "./model"

const SNAP_KEY = (site: SiteId) => `snapshot:${site}`
const HIST_KEY = (site: SiteId) => `history:${site}`
const PREFS_KEY = "prefs"

function hasStorage(): boolean {
  return typeof Storage !== "undefined" && !!Storage
}

export function loadSnapshot(site: SiteId): Snapshot | null {
  if (!hasStorage()) return null
  return Storage.get(SNAP_KEY(site)) as Snapshot | null
}

export function saveSnapshot(site: SiteId, snap: Snapshot): void {
  if (!hasStorage()) return
  Storage.set(SNAP_KEY(site), snap)
  pushHistory(site, snap)
}

export function loadPrefs(): Prefs {
  const p = hasStorage() ? (Storage.get(PREFS_KEY) as Partial<Prefs> | null) : null
  if (!p) return { ...DEFAULT_PREFS }
  return {
    site: p.site === "idcflare.com" ? "idcflare.com" : "linux.do",
    mediumMetrics: Array.isArray(p.mediumMetrics) ? p.mediumMetrics : [],
    showTrend: p.showTrend !== false,
  }
}

export function savePrefs(prefs: Prefs): void {
  if (!hasStorage()) return
  Storage.set(PREFS_KEY, prefs)
}

export function loadHistory(site: SiteId): HistoryPoint[] {
  if (!hasStorage()) return []
  const list = Storage.get(HIST_KEY(site)) as HistoryPoint[] | null
  return Array.isArray(list) ? list : []
}

function dayKey(d = new Date()): string {
  const m = `${d.getMonth() + 1}`.padStart(2, "0")
  const day = `${d.getDate()}`.padStart(2, "0")
  return `${d.getFullYear()}-${m}-${day}`
}

export function pushHistory(site: SiteId, snap: Snapshot): void {
  const list = loadHistory(site)
  const key = dayKey()
  const point: HistoryPoint = {
    d: key,
    pct: overallPct(snap.reqs),
    met: metCount(snap.reqs),
    level: snap.level,
  }
  const idx = list.findIndex(p => p.d === key)
  if (idx >= 0) list[idx] = point
  else list.push(point)
  const trimmed = list.slice(-90)
  if (hasStorage()) Storage.set(HIST_KEY(site), trimmed)
}

export function clearSite(site: SiteId): void {
  if (!hasStorage()) return
  Storage.remove(SNAP_KEY(site))
  Storage.remove(HIST_KEY(site))
}

export function todayKey(): string {
  return dayKey()
}
