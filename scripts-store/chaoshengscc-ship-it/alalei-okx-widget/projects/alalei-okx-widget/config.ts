import { Script } from 'scripting'
import type { Ticker } from './api'

export type OkxConfig = {
  /** 主币 instId，可在设置页切换 BTC / ETH */
  primary: string
}

export const defaultConfig: OkxConfig = { primary: 'BTC-USDT' }

export const SUPPORTED = ['BTC-USDT', 'ETH-USDT']

// App Group Documents —— widget 环境也能读取
export const okxDir = FileManager.appGroupDocumentsDirectory + '/okx'
export const configPath = okxDir + '/config.json'
export const cachePath = okxDir + '/cache.json'
export const bgPath = Script.directory + '/bg.jpg'

function ensureDir() {
  if (!FileManager.existsSync(okxDir)) {
    FileManager.createDirectorySync(okxDir, true)
  }
}

export function loadConfig(): OkxConfig {
  try {
    const raw = FileManager.readAsStringSync(configPath)
    const parsed = JSON.parse(raw)
    const cfg: OkxConfig = { ...defaultConfig, ...parsed }
    if (!SUPPORTED.includes(cfg.primary)) cfg.primary = defaultConfig.primary
    return cfg
  } catch {
    return defaultConfig
  }
}

export function saveConfig(config: OkxConfig) {
  ensureDir()
  FileManager.writeAsStringSync(configPath, JSON.stringify(config, null, 2))
}

export type OkxCache = {
  tickers: Record<string, Ticker>
  closes: Record<string, number[]>
  updatedAt: number
}

export function loadCache(): OkxCache | null {
  try {
    const raw = FileManager.readAsStringSync(cachePath)
    const parsed = JSON.parse(raw)
    if (!parsed?.tickers) return null
    return parsed as OkxCache
  } catch {
    return null
  }
}

export function saveCache(cache: OkxCache) {
  ensureDir()
  FileManager.writeAsStringSync(cachePath, JSON.stringify(cache))
}

/** 价格显示：>=1000 千分位无小数；>=1 两位小数；更小四位 */
export function formatPrice(n: number): string {
  if (!n || n <= 0) return '--'
  if (n >= 1000)
    return n.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (n >= 1)
    return n.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  })
}

/** 涨跌幅显示：+0.17% / -1.23% */
export function formatPct(p: number): string {
  const sign = p > 0 ? '+' : ''
  return `${sign}${p.toFixed(2)}%`
}

/** HH:mm（本地时间） */
export function formatTime(ts: number): string {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/** 24h 成交额（USDT）：661434951 -> $6.61亿 */
export function formatVolCcy(n: number): string {
  if (!n || n <= 0) return '--'
  if (n >= 1e8) return `$${(n / 1e8).toFixed(2)}亿`
  if (n >= 1e4) return `$${(n / 1e4).toFixed(1)}万`
  return `$${n.toFixed(0)}`
}

/** 币种符号：BTC-USDT -> BTC */
export function symbolOf(instId: string): string {
  return instId.split('-')[0]
}
