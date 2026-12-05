// 统一配置与缓存：四家供应商各自独立配置、独立缓存文件。
// 一家失败只影响自己那行——缓存按供应商分文件存，互不覆盖。
// 注意：Script 不是全局变量，必须显式 import（与 GPT 组件基线 config.ts 同写法）；
// FileManager 是运行时全局（基线同样未 import），不在此处引入。
import { Script } from 'scripting'

export type ProviderId = 'gpt' | 'deepseek' | 'elevenlabs' | 'antigravity'

export const PROVIDER_ORDER: ProviderId[] = ['gpt', 'deepseek', 'elevenlabs', 'antigravity']

export const PROVIDER_NAMES: Record<ProviderId, string> = {
  gpt: 'ChatGPT',
  deepseek: 'DeepSeek',
  elevenlabs: 'ElevenLabs',
  antigravity: 'Antigravity',
}

/** 统一行数据：供应商模块只产出这一形状，主组件只负责排版 */
export type ProviderData = {
  /** 主指标文案，如 "5h 剩 91% · 周 剩 36%" / "¥128.40" */
  primaryLabel: string
  /**
   * 剩余百分比（画进度条用）。供应商模块按真实语义产出：余额类（DeepSeek）
   * 没有百分比概念、产出 null；widget 构建行数据时按 barRef 换算出一个纯
   * 显示用的比例填进来（仅呈现层，不回写缓存），语义见 DeepseekCfg.barRef。
   */
  percentRemaining: number | null
  /** 重置文案，如 "3 小时后重置" / "12/12 12:19 重置"，无则空串 */
  resetLabel: string
  /** 次要信息，如 "完全重置 ×2 · 额度 10"，无则空串 */
  detailLabel: string
}

export type ProviderCache = {
  data: ProviderData
  updatedAt: number
}

export type GptCfg = {
  enabled: boolean
  /** ChatGPT 登录 access token（JWT），用户在设置页粘贴，只存本机 */
  accessToken: string
  /** 账号 ID，可空——为空时从 token 自动解出 */
  accountId: string
}

export type DeepseekCfg = {
  enabled: boolean
  /** DeepSeek API Key（sk- 开头），只存本机 */
  apiKey: string
  /**
   * 进度条满格参考（¥）：余额本身没有百分比概念，进度条只是相对这个
   * 参考值的示意长度（填充 = 余额 / barRef，封顶 100%），不是剩余率。
   * 只影响呈现，在 widget 构建行数据时换算，不写进缓存。
   */
  barRef: number
}

export type ElevenlabsCfg = {
  enabled: boolean
  /** ElevenLabs API Key，只存本机 */
  apiKey: string
}

export type AntigravityCfg = {
  enabled: boolean
  /** Google refresh token（长效凭证），用户在设置页粘贴，只存本机 */
  refreshToken: string
}

/** 小号组件样式：grid=四宫格（v1.2 起默认，GPT 基线定版） / rotate=轮换大数字（单家英雄版，备选） */
export type SmallStyle = 'rotate' | 'grid'

export type UiCfg = {
  smallStyle: SmallStyle
  /** 轮换序号：小号轮换样式每次渲染推进一位，只存序号不存数据 */
  rotateIndex: number
}

export type AllConfig = {
  gpt: GptCfg
  deepseek: DeepseekCfg
  elevenlabs: ElevenlabsCfg
  antigravity: AntigravityCfg
  ui: UiCfg
}

export const defaultConfig: AllConfig = {
  gpt: { enabled: true, accessToken: '', accountId: '' },
  deepseek: { enabled: true, apiKey: '', barRef: 100 },
  elevenlabs: { enabled: true, apiKey: '' },
  antigravity: { enabled: true, refreshToken: '' },
  ui: { smallStyle: 'grid', rotateIndex: 0 },
}

/** 背景图（随脚本包分发，按组件尺寸四张，源自同一母版渐变） */
export const bgSmallPath = Script.directory + '/bg-small.jpg'
export const bgMediumPath = Script.directory + '/bg-medium.jpg'
export const bgLargePath = Script.directory + '/bg-large.jpg'
export const bgXLargePath = Script.directory + '/bg-xlarge.jpg'

export const aiDir = FileManager.appGroupDocumentsDirectory + '/aiusage'
export const configPath = aiDir + '/config.json'

function cachePath(id: ProviderId): string {
  return `${aiDir}/cache-${id}.json`
}

function ensureDir() {
  if (!FileManager.existsSync(aiDir)) {
    FileManager.createDirectorySync(aiDir, true)
  }
}

export function loadConfig(): AllConfig {
  try {
    const raw = FileManager.readAsStringSync(configPath)
    const parsed = JSON.parse(raw)
    return {
      gpt: { ...defaultConfig.gpt, ...(parsed?.gpt ?? {}) },
      deepseek: { ...defaultConfig.deepseek, ...(parsed?.deepseek ?? {}) },
      elevenlabs: { ...defaultConfig.elevenlabs, ...(parsed?.elevenlabs ?? {}) },
      antigravity: { ...defaultConfig.antigravity, ...(parsed?.antigravity ?? {}) },
      ui: { ...defaultConfig.ui, ...(parsed?.ui ?? {}) },
    }
  } catch {
    return defaultConfig
  }
}

export function saveConfig(config: AllConfig) {
  ensureDir()
  FileManager.writeAsStringSync(configPath, JSON.stringify(config, null, 2))
}

export function loadProviderCache(id: ProviderId): ProviderCache | null {
  try {
    const parsed = JSON.parse(FileManager.readAsStringSync(cachePath(id)))
    if (!parsed?.data || typeof parsed?.updatedAt !== 'number') return null
    return parsed as ProviderCache
  } catch {
    return null
  }
}

export function saveProviderCache(id: ProviderId, data: ProviderData) {
  ensureDir()
  const cache: ProviderCache = { data, updatedAt: Date.now() }
  FileManager.writeAsStringSync(cachePath(id), JSON.stringify(cache))
}

/** 取某家的凭证串（用于判断是否已设置）；GPT 附带 accountId 单独读 config */
export function credentialOf(config: AllConfig, id: ProviderId): string {
  switch (id) {
    case 'gpt':
      return config.gpt.accessToken.trim()
    case 'deepseek':
      return config.deepseek.apiKey.trim()
    case 'elevenlabs':
      return config.elevenlabs.apiKey.trim()
    case 'antigravity':
      return config.antigravity.refreshToken.trim()
  }
}
