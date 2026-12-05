import { Script } from 'scripting'
import type { ClassifiedWindows } from './util'

export type GptConfig = {
  /** ChatGPT 登录 access token（JWT），用户在设置页粘贴，只存本机 */
  accessToken: string
  /** 账号 ID，可空——为空时从 token 自动解出 */
  accountId: string
}

export const defaultConfig: GptConfig = { accessToken: '', accountId: '' }

export const gptDir = FileManager.appGroupDocumentsDirectory + '/gptusage'
export const configPath = gptDir + '/config.json'
export const cachePath = gptDir + '/cache.json'
export const bgPath = Script.directory + '/bg.jpg'

function ensureDir() {
  if (!FileManager.existsSync(gptDir)) {
    FileManager.createDirectorySync(gptDir, true)
  }
}

export function loadConfig(): GptConfig {
  try {
    const raw = FileManager.readAsStringSync(configPath)
    return { ...defaultConfig, ...JSON.parse(raw) }
  } catch {
    return defaultConfig
  }
}

export function saveConfig(config: GptConfig) {
  ensureDir()
  FileManager.writeAsStringSync(configPath, JSON.stringify(config, null, 2))
}

export type ResetCredit = { title: string; expiresLabel: string }

export type UsageCache = {
  planType: string
  windows: ClassifiedWindows
  creditsBalance: string | null
  resets: ResetCredit[]
  updatedAt: number
}

export function loadCache(): UsageCache | null {
  try {
    const parsed = JSON.parse(FileManager.readAsStringSync(cachePath))
    if (!parsed?.windows) return null
    return parsed as UsageCache
  } catch {
    return null
  }
}

export function saveCache(cache: UsageCache) {
  ensureDir()
  FileManager.writeAsStringSync(cachePath, JSON.stringify(cache))
}
