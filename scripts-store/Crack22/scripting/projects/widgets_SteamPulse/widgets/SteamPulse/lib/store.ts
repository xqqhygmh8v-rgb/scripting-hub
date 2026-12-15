// 本地持久化：快照 / 偏好 / key / 价格缓存。
// Storage 与 Keychain 是 Scripting 的全局对象，不要从 "scripting" import。

import { DEFAULT_PREFS, CC_OPTIONS } from "./model"
import type { Prefs, Snapshot } from "./model"
import type { PriceCache } from "./api"

declare const Storage: any
declare const Keychain: any

const SNAP_KEY = "steam-pulse.snapshot.v1"
const PREFS_KEY = "steam-pulse.prefs.v1"
const KEY_KEY = "steam-pulse.key.v1"
const CACHE_KEY = "steam-pulse.prices.v1"
const CHECK_KEY = "steam-pulse.check.v1"

export type Check = { at: number; ok: boolean; code?: string; partial?: boolean }

function hasStorage(): boolean {
  return typeof Storage !== "undefined" && !!Storage
}

export function loadSnapshot(): Snapshot | null {
  if (!hasStorage()) return null
  const s = Storage.get(SNAP_KEY) as Snapshot | null
  return s && s.v === 1 && s.profile && s.profile.id ? s : null
}

export function saveSnapshot(snap: Snapshot): void {
  if (hasStorage()) Storage.set(SNAP_KEY, snap)
}

export function loadPrefs(): Prefs {
  if (!hasStorage()) return { ...DEFAULT_PREFS }
  const p = (Storage.get(PREFS_KEY) as Partial<Prefs>) || {}
  const cc = typeof p.cc === "string" && CC_OPTIONS.some(o => o.code === p.cc) ? p.cc : DEFAULT_PREFS.cc
  const count = Number(p.checkCount)
  return {
    steamId: typeof p.steamId === "string" ? p.steamId : "",
    cc,
    autoRefresh: p.autoRefresh !== false,
    notifyDeals: p.notifyDeals === true,
    checkCount: Number.isFinite(count) ? Math.max(4, Math.min(60, count)) : DEFAULT_PREFS.checkCount,
    language: Number.isInteger(p.language) && Number(p.language) >= 0 && Number(p.language) <= 3 ? Number(p.language) : 0,
    theme: Number.isInteger(p.theme) && Number(p.theme) >= 0 && Number(p.theme) <= 2 ? Number(p.theme) : 0,
    showWishlist: p.showWishlist !== false,
  }
}

export function savePrefs(prefs: Prefs): void {
  if (hasStorage()) Storage.set(PREFS_KEY, prefs)
}

export function loadCache(): PriceCache | null {
  if (!hasStorage()) return null
  const c = Storage.get(CACHE_KEY) as PriceCache | null
  return c && typeof c === "object" ? c : null
}

export function saveCache(cache: PriceCache): void {
  if (hasStorage()) Storage.set(CACHE_KEY, cache)
}

export function loadCheck(): Check | null {
  if (!hasStorage()) return null
  return (Storage.get(CHECK_KEY) as Check | null) || null
}

export function saveCheck(check: Check): void {
  if (hasStorage()) Storage.set(CHECK_KEY, check)
}

// API key 存 Keychain；没有 Keychain 时退化为 Storage（仍然不进源码/配置）。
function keychainOk(): boolean {
  return typeof Keychain !== "undefined" && !!Keychain && typeof Keychain.get === "function"
}

export function loadKey(): string {
  try {
    if (keychainOk()) {
      const v = Keychain.get(KEY_KEY)
      if (typeof v === "string") return v
    }
    if (hasStorage()) {
      const v = Storage.get(KEY_KEY)
      if (typeof v === "string") return v
    }
  } catch {}
  return ""
}

export function saveKey(key: string): void {
  const k = key.trim()
  try {
    if (keychainOk()) {
      const ok = Keychain.set(KEY_KEY, k)
      if (ok !== false) return
    }
  } catch {}
  if (hasStorage()) Storage.set(KEY_KEY, k)
}

export function clearKey(): void {
  try {
    if (keychainOk() && typeof Keychain.remove === "function") Keychain.remove(KEY_KEY)
  } catch {}
  try {
    if (hasStorage()) Storage.remove(KEY_KEY)
  } catch {}
}

export function clearAll(): void {
  if (!hasStorage()) return
  for (const k of [SNAP_KEY, PREFS_KEY, CACHE_KEY, CHECK_KEY]) {
    try {
      Storage.remove(k)
    } catch {}
  }
  clearKey()
}
