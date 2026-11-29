import type { SntpSettings, SntpSnapshot } from './types'

const AppStorage = Storage as unknown as {
  get<T = unknown>(key: string): T | null
  set(key: string, value: unknown): void
  remove(key: string): void
}

const ENTRY_URL_KEY = 'sntp_panel.entry_url'
const INFO_URL_KEY = 'sntp_panel.info_url'
const SETTINGS_KEY = 'sntp_panel.settings.v1'
const SNAPSHOT_KEY = 'sntp_panel.snapshot.v1'

export const DEFAULT_ICON = 'chart.pie.fill'
export const DEFAULT_COLOR = '#5b6af0'
export const DEFAULT_TITLE = 'SNTP 订阅信息'
export const DEFAULT_REFRESH_MINUTES = 30

export const DEFAULT_SETTINGS: SntpSettings = {
  title: '',
  icon: '',
  color: '',
  refreshMinutes: DEFAULT_REFRESH_MINUTES,
  followRemoteFields: true,
  progressMode: 'remaining',
}

export function sanitizeText(value: unknown, fallback: string, maxLength = 100): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > maxLength) return fallback
  if (/[\x00-\x1f\x7f\u2028\u2029]/.test(trimmed)) return fallback
  return trimmed
}

export function validateIcon(value: unknown, fallback = DEFAULT_ICON): string {
  const s = sanitizeText(value, '', 100)
  return s && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(s) ? s : fallback
}

export function validateHexColor(value: unknown, fallback = DEFAULT_COLOR): string {
  const s = sanitizeText(value, '', 16)
  return s && /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback
}

function readJSON<T>(key: string): T | null {
  try {
    const raw = AppStorage.get<unknown>(key)
    if (raw === null || raw === undefined) return null
    return typeof raw === 'string' ? (JSON.parse(raw) as T) : (raw as T)
  } catch {
    return null
  }
}

export function normalizeEntryUrl(raw: string): string {
  if (typeof raw !== 'string') return ''
  let text = raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
  if (!text) return ''

  // 去掉首尾成对引号，还原 HTML 实体 &amp;
  text = text.replace(/^["'`]+|["'`]+$/g, '').replace(/&amp;/gi, '&').trim()

  // 兼容 Surge 一键安装模块链接：surge:///install-module?url=...
  const schemeMatch = text.match(/surge:\/{2,3}install-module\?([^\s"'<>]+)/i)
  if (schemeMatch) {
    const query = schemeMatch[1]
    const urlParam = query.match(/(?:^|&)url=([^&]+)/i)
    if (urlParam) {
      try {
        text = decodeURIComponent(urlParam[1]).replace(/&amp;/gi, '&').trim()
      } catch {
        text = urlParam[1].trim()
      }
    }
  }

  // 若前后夹带了说明文字，提取第一条完整 http(s) 链接
  const httpMatch = text.match(/https?:\/\/[^\s"'<>]+/i)
  return httpMatch ? httpMatch[0].trim() : text
}

export function entryUrlKind(url = getEntryUrl()): string {
  if (!/^https?:\/\//i.test(url)) return '未配置'
  if (/([?&])flag=surge_panel_info(&|$)/i.test(url)) return '只读信息接口'
  if (/([?&])flag=surge_panel_script(&|$)/i.test(url)) return '面板脚本链接'
  if (/([?&])flag=surge_panel(&|$)/i.test(url)) return 'Surge 面板模块'
  return '通用订阅链接'
}

export function getEntryUrl(): string {
  return (Keychain.get(ENTRY_URL_KEY) ?? '').trim()
}

export function hasEntryUrl(): boolean {
  return /^https?:\/\//i.test(getEntryUrl())
}

export function setEntryUrl(url: string): void {
  const clean = normalizeEntryUrl(url)
  if (!/^https?:\/\/\S+$/i.test(clean)) {
    throw new Error('面板链接必须以 http:// 或 https:// 开头')
  }
  if (!Keychain.set(ENTRY_URL_KEY, clean)) {
    throw new Error('写入钥匙串失败')
  }
  // 更换入口链接时清除旧签名 JSON 接口缓存，防止串用
  clearInfoUrl()
}

export function getInfoUrl(): string {
  return (Keychain.get(INFO_URL_KEY) ?? '').trim()
}

export function setInfoUrl(url: string): void {
  const clean = typeof url === 'string' ? url.trim() : ''
  if (!/^https?:\/\/\S+$/i.test(clean)) return
  Keychain.set(INFO_URL_KEY, clean)
}

export function clearInfoUrl(): void {
  Keychain.remove(INFO_URL_KEY)
}

export function clearCredentials(): void {
  Keychain.remove(ENTRY_URL_KEY)
  Keychain.remove(INFO_URL_KEY)
  clearSnapshot()
}

export function getSettings(): SntpSettings {
  const raw = readJSON<Partial<SntpSettings>>(SETTINGS_KEY) ?? {}
  const mins = Number(raw.refreshMinutes)
  const refreshMinutes = Number.isFinite(mins)
    ? Math.max(10, Math.min(720, Math.floor(mins)))
    : DEFAULT_REFRESH_MINUTES
  return {
    title: sanitizeText(raw.title, '', 64),
    icon: validateIcon(raw.icon, ''),
    color: validateHexColor(raw.color, ''),
    refreshMinutes,
    followRemoteFields: raw.followRemoteFields !== false,
    progressMode: raw.progressMode === 'used' ? 'used' : 'remaining',
  }
}

export function saveSettings(patch: Partial<SntpSettings>): SntpSettings {
  const merged = { ...getSettings(), ...patch }
  const mins = Number(merged.refreshMinutes)
  const next: SntpSettings = {
    title: sanitizeText(merged.title, '', 64),
    icon: validateIcon(merged.icon, ''),
    color: validateHexColor(merged.color, ''),
    refreshMinutes: Number.isFinite(mins)
      ? Math.max(10, Math.min(720, Math.floor(mins)))
      : DEFAULT_REFRESH_MINUTES,
    followRemoteFields: merged.followRemoteFields !== false,
    progressMode: merged.progressMode === 'used' ? 'used' : 'remaining',
  }
  try {
    AppStorage.set(SETTINGS_KEY, JSON.stringify(next))
  } catch {
    // 忽略存储写入异常
  }
  return next
}

export function getSnapshot(): SntpSnapshot | null {
  const raw = readJSON<SntpSnapshot>(SNAPSHOT_KEY)
  if (!raw || typeof raw.fetchedAt !== 'number') return null
  return {
    data: raw.data,
    fetchedAt: raw.fetchedAt,
    error: typeof raw.error === 'string' ? raw.error : undefined,
    stale: raw.stale === true,
  }
}

export function saveSnapshot(snapshot: SntpSnapshot): void {
  try {
    AppStorage.set(SNAPSHOT_KEY, JSON.stringify(snapshot))
  } catch {
    // 忽略存储写入异常
  }
}

export function clearSnapshot(): void {
  try {
    AppStorage.remove(SNAPSHOT_KEY)
  } catch {
    // 忽略删除异常
  }
}

export function isSnapshotFresh(snapshot: SntpSnapshot | null, minutes: number): boolean {
  if (!snapshot || !snapshot.data || snapshot.stale) return false
  const now = Date.now()
  return now >= snapshot.fetchedAt && now - snapshot.fetchedAt < minutes * 60_000
}
