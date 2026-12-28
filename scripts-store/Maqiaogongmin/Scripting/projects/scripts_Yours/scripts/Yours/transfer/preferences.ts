// Preferences & Keychain token rules mirroring Flutter Yours backup_preferences_store.dart.
// Tokens are NEVER included in backup ZIPs or app_settings.json.

import type { VolumeRange } from "../data/models"
import { generateUuid } from "../data/models"
import type { LocaleSetting } from "../l10n/index"

export type ThemeModeSetting = "system" | "light" | "dark"

export interface HomeCalendarConfig {
  showCalendar: boolean
  expanded: boolean
}

export interface ServerSyncConfig {
  serverUrl: string
  enabled: boolean
  protocolVersion: number
  lastCursor: number
  lastSyncAt: string | null
  lastBackupAt: string | null
}

export interface AppSettingsSnapshot {
  schemaVersion: 1
  themeMode: ThemeModeSetting
  locale: LocaleSetting
  reduceMotionOverride: boolean
  volumeRange: VolumeRange
  homeCalendar: HomeCalendarConfig
  lastBackupAt: string | null
  lastBackupDateKey: string | null
  vaultBookmarkId: string | null
  deviceId: string
  extra: Record<string, unknown>
}

export const PREF_KEYS = {
  themeMode: "yours.themeMode",
  locale: "yours.locale",
  reduceMotion: "yours.reduceMotion",
  volumeRange: "profile.volumeRange",
  homeShowCalendar: "home.showCalendar",
  homeCalendarExpanded: "home.calendarExpanded",
  lastBackupAt: "backup.lastBackupAt",
  lastBackupDateKey: "backup.lastBackupDateKey",
  lastICloudExportedAt: "backup.lastICloudExportedAt",
  dailyBackupEnabled: "backup.dailyEnabled",
  vaultBookmarkId: "vault.bookmarkId",
  vaultDisplayName: "vault.displayName",
  lastVaultExportedAt: "vault.lastExportedAt",
  skillsLinkCopied: "skills.linkCopied",
  deviceId: "sync.deviceId",
  serverUrl: "sync.serverUrl",
  serverEnabled: "sync.enabled",
  serverLastCursor: "sync.lastCursor",
  serverLastSyncAt: "sync.lastSyncAt",
  serverLastBackupAt: "sync.lastBackupAt",
  keychainToken: "yours.serverSync.token",
} as const

/** Exact filter rule: secrets, tokens, auth headers, and transient UI caches are never backed up. */
export function shouldBackupPreference(key: string): boolean {
  const lower = key.toLowerCase()
  if (
    lower.includes("token") ||
    lower.includes("secret") ||
    lower.includes("password") ||
    lower.includes("authorization") ||
    lower.includes("keychain") ||
    lower.includes("bearer")
  ) {
    return false
  }
  return key.startsWith("yours.") || key.startsWith("profile.") || key.startsWith("home.") || key.startsWith("backup.")
}

export interface KeyValueStore {
  get<T = unknown>(key: string): T | null | undefined
  set<T = unknown>(key: string, value: T): void
  remove(key: string): void
  keys?(): string[]
}

export function createMemoryStore(initial: Record<string, unknown> = {}): KeyValueStore {
  const map = new Map<string, unknown>(Object.entries(initial))
  return {
    get<T>(key: string) {
      return map.has(key) ? (map.get(key) as T) : null
    },
    set: (key, value) => {
      map.set(key, value)
    },
    remove: (key) => {
      map.delete(key)
    },
    keys: () => [...map.keys()],
  }
}

export function getOrCreateDeviceId(store: KeyValueStore): string {
  const existing = store.get<string>(PREF_KEYS.deviceId)
  if (existing && existing.trim()) return existing.trim()
  const id = `scripting-${generateUuid()}`
  store.set(PREF_KEYS.deviceId, id)
  return id
}

export function readAppSettingsForBackup(store: KeyValueStore): AppSettingsSnapshot {
  const extra: Record<string, unknown> = {}
  const keys = store.keys?.() ?? []
  for (const k of keys) {
    if (shouldBackupPreference(k)) {
      const v = store.get(k)
      if (v !== undefined) extra[k] = v
    }
  }
  return {
    schemaVersion: 1,
    themeMode: (store.get<ThemeModeSetting>(PREF_KEYS.themeMode) ?? "system"),
    locale: (store.get<LocaleSetting>(PREF_KEYS.locale) ?? "system"),
    reduceMotionOverride: Boolean(store.get<boolean>(PREF_KEYS.reduceMotion) ?? false),
    volumeRange: (store.get<VolumeRange>(PREF_KEYS.volumeRange) ?? "week"),
    homeCalendar: {
      showCalendar: store.get<boolean>(PREF_KEYS.homeShowCalendar) ?? true,
      expanded: store.get<boolean>(PREF_KEYS.homeCalendarExpanded) ?? false,
    },
    lastBackupAt: store.get<string>(PREF_KEYS.lastBackupAt) ?? null,
    lastBackupDateKey: store.get<string>(PREF_KEYS.lastBackupDateKey) ?? null,
    vaultBookmarkId: store.get<string>(PREF_KEYS.vaultBookmarkId) ?? null,
    deviceId: getOrCreateDeviceId(store),
    extra,
  }
}

export function readSyncSettingsForBackup(
  store: KeyValueStore,
  createdAtIso: string,
  protocolVersion = 2
): Record<string, unknown> {
  return {
    schemaVersion: 2,
    protocolVersion,
    exportedAt: createdAtIso,
    deviceId: getOrCreateDeviceId(store),
    serverUrl: store.get<string>(PREF_KEYS.serverUrl) ?? "",
    enabled: Boolean(store.get<boolean>(PREF_KEYS.serverEnabled) ?? false),
    lastCursor: Number(store.get<number>(PREF_KEYS.serverLastCursor) ?? 0),
    lastSyncAt: store.get<string>(PREF_KEYS.serverLastSyncAt) ?? null,
    // Token deliberately excluded — stored in Keychain only
  }
}

export function shouldRunDailyBackup(
  store: KeyValueStore,
  todayDateKey: string,
  hasPendingChanges: boolean
): boolean {
  const enabled = store.get<boolean>(PREF_KEYS.dailyBackupEnabled) ?? true
  if (!enabled) return false
  const lastDate = store.get<string>(PREF_KEYS.lastBackupDateKey)
  if (lastDate !== todayDateKey) return true
  return hasPendingChanges
}
