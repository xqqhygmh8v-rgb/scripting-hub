// NetECG · 本地存储（Storage 是 Scripting 全局对象）

import {
  DEFAULT_PREFS, K_LOON, K_PREFS, K_SNAPSHOT, MAX_SAMPLES,
  normalizePrefs, type LoonInfo, type Prefs, type Snapshot,
} from "./types"

function st(): any {
  try {
    const g: any = typeof Storage !== "undefined" ? Storage : (globalThis as any).Storage
    return g || null
  } catch {
    return null
  }
}

export function loadPrefs(): Prefs {
  try {
    const s = st()
    return normalizePrefs(s ? s.get(K_PREFS) : null)
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export function savePrefs(p: Prefs): void {
  try {
    const s = st()
    if (s) s.set(K_PREFS, p)
  } catch {}
}

function cleanSample(x: any): { t: number; d: number; u: number } | null {
  if (!x || typeof x !== "object") return null
  const t = Number(x.t), d = Number(x.d), u = Number(x.u)
  if (!Number.isFinite(t) || !Number.isFinite(d) || !Number.isFinite(u)) return null
  return { t, d: Math.max(0, d), u: Math.max(0, u) }
}

/** 校验并规整快照（兼容旧字段） */
export function sanitizeSnapshot(raw: any): Snapshot | null {
  if (!raw || typeof raw !== "object") return null
  const now = Date.now()
  const samples = Array.isArray(raw.samples)
    ? raw.samples.map(cleanSample).filter(Boolean).slice(-MAX_SAMPLES)
    : []
  const num = (v: any, d = 0): number => (Number.isFinite(Number(v)) ? Number(v) : d)
  const link = ["wifi", "cellular", "other", "none"].includes(raw.link) ? raw.link : "none"
  const source = raw.source === "demo" ? "demo" : "live"
  const ifaceLabel = typeof raw.ifaceLabel === "string" ? raw.ifaceLabel : ""
  const snap: Snapshot = {
    v: 1,
    updatedAt: num(raw.updatedAt, now),
    startedAt: num(raw.startedAt, num(raw.updatedAt, now)),
    running: !!raw.running,
    source,
    iface: typeof raw.iface === "string" ? raw.iface : "auto",
    ifaceLabel,
    link,
    down: Math.max(0, num(raw.down)),
    up: Math.max(0, num(raw.up)),
    downPeak: Math.max(0, num(raw.downPeak)),
    upPeak: Math.max(0, num(raw.upPeak)),
    totalDown: Math.max(0, num(raw.totalDown)),
    totalUp: Math.max(0, num(raw.totalUp)),
    intervalMs: num(raw.intervalMs, 1000) || 1000,
    samples: samples as any,
    loon: raw.loon && typeof raw.loon === "object" ? raw.loon : null,
  }
  if (typeof raw.error === "string" && raw.error) snap.error = raw.error
  return snap
}

export function loadSnapshot(): Snapshot | null {
  try {
    const s = st()
    return s ? sanitizeSnapshot(s.get(K_SNAPSHOT)) : null
  } catch {
    return null
  }
}

export function saveSnapshot(snap: Snapshot | null): void {
  try {
    const s = st()
    if (s && snap) s.set(K_SNAPSHOT, snap)
  } catch {}
}

export function loadLoon(): LoonInfo | null {
  try {
    const s = st()
    const v = s ? s.get(K_LOON) : null
    if (v && typeof v === "object") return v as LoonInfo
  } catch {}
  return null
}

export function saveLoon(info: LoonInfo | null): void {
  try {
    const s = st()
    if (s && info) s.set(K_LOON, info)
  } catch {}
}

/** 把 loon 信息合并进快照（保持其他字段不变） */
export function withLoon(snap: Snapshot | null, loon: LoonInfo | null): Snapshot | null {
  if (!snap) return null
  return { ...snap, loon }
}
