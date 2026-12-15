import { DEFAULT_PREFS } from "./model"
import type { Prefs, Snapshot } from "./model"

// Storage / Keychain 是 Scripting 提供的全局对象（和 LDStatus 一样，不需要 import）。
declare const Storage: any
declare const Keychain: any

const SNAP_KEY = "github-pulse.snapshot.v1"
const PREFS_KEY = "github-pulse.prefs.v1"
const TOKEN_KEY = "github-pulse.token.v1"
const CHECK_KEY = "github-pulse.check.v1"

export type Check = { at: number; ok: boolean; code?: string; notes?: string[]; token?: boolean }

function hasStorage(): boolean {
  return typeof Storage !== "undefined" && !!Storage
}

export function loadSnapshot(): Snapshot | null {
  if (!hasStorage()) return null
  const s = Storage.get(SNAP_KEY) as Snapshot | null
  return s && s.v === 1 && Array.isArray(s.days) && s.days.length ? s : null
}

export function saveSnapshot(snap: Snapshot): void {
  if (hasStorage()) Storage.set(SNAP_KEY, snap)
}

export function clearSnapshot(): void {
  if (!hasStorage()) return
  Storage.remove(SNAP_KEY)
  Storage.remove(CHECK_KEY)
}

export function loadPrefs(): Prefs {
  if (!hasStorage()) return { ...DEFAULT_PREFS }
  const p = Storage.get(PREFS_KEY) as Partial<Prefs> | null
  if (!p) return { ...DEFAULT_PREFS }
  return {
    login: typeof p.login === "string" ? p.login : "",
    accent: Number.isInteger(p.accent) && Number(p.accent) >= 0 && Number(p.accent) <= 2 ? Number(p.accent) : 0,
    showRepos: p.showRepos !== false,
    autoRefresh: p.autoRefresh !== false,
    mediumStyle: p.mediumStyle === "compact" ? "compact" : "full",
    avatarMode: p.avatarMode === "icon" ? "icon" : "github",
  }
}

export function savePrefs(prefs: Prefs): void {
  if (hasStorage()) Storage.set(PREFS_KEY, prefs)
}

export function loadCheck(): Check | null {
  if (!hasStorage()) return null
  return (Storage.get(CHECK_KEY) as Check | null) || null
}

export function saveCheck(check: Check): void {
  if (hasStorage()) Storage.set(CHECK_KEY, check)
}

// PAT 存 Keychain；没有 Keychain 的环境退化为 Storage（仍不进配置文件）。
function keychainOk(): boolean {
  return typeof Keychain !== "undefined" && !!Keychain && typeof Keychain.get === "function"
}

export function loadToken(): string {
  try {
    if (keychainOk()) {
      const v = Keychain.get(TOKEN_KEY)
      if (typeof v === "string") return v
    }
    if (hasStorage()) {
      const v = Storage.get(TOKEN_KEY)
      if (typeof v === "string") return v
    }
  } catch {}
  return ""
}

export function saveToken(token: string): void {
  const t = token.trim()
  try {
    if (keychainOk()) {
      if (typeof Keychain.set === "function") Keychain.set(TOKEN_KEY, t)
    } else if (hasStorage()) {
      Storage.set(TOKEN_KEY, t)
    }
  } catch {}
}

export function clearToken(): void {
  try {
    if (keychainOk() && typeof Keychain.remove === "function") Keychain.remove(TOKEN_KEY)
  } catch {}
  try {
    if (hasStorage()) Storage.remove(TOKEN_KEY)
  } catch {}
  saveToken("")
}
