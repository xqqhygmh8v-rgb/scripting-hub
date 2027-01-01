// Surge Radar v2.5.0 app_intents.tsx — 小组件按钮动作
// 注册方式照 zinhan666/LoonRadar v8.3.6 原包；perform 调 ./data 对应刷新后 Widget.reloadAll()
// 密钥从 data.loadKey() 取（本机已存），测速组读应用内设置页保存的组名
import { AppIntentManager, AppIntentProtocol, Widget } from 'scripting'
import * as Data from './data'

const { loadSurge, loadIp, loadPlatforms, loadSettings, saveSettings, loadKey, trafficRange, speedTest } = Data as any

const GROUP_STORE_KEY = 'surge-radar-group-v2'
const ALL_SITES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const MEDIA_SITES = [0, 1, 2, 3, 4, 5]
const AI_SITES = [6, 7, 8, 9, 10, 11]

function group(): string {
  try {
    const g = (globalThis as any).Storage?.get(GROUP_STORE_KEY)
    if (typeof g === 'string' && g) return g
  } catch {}
  return 'Global'
}
function range(): number {
  try {
    const r = Number(loadSettings?.()?.range)
    return [0, 1, 2].includes(r) ? r : 0
  } catch { return 0 }
}
async function tap(name: string, work: () => Promise<any>) {
  const note = (phase: string) => { try { (globalThis as any).Storage?.set('surge-radar-last-tap', `${name} · ${phase} · ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`) } catch {} }
  note('收到点击')
  try { await work(); note('执行结束') } catch { note('执行异常') }
  try { await Widget.reloadAll() } catch {}
}
async function refreshBase() {
  const key = loadKey?.()
  const [s] = await Promise.all([
    key ? loadSurge(key, group()).catch(() => null) : Promise.resolve(null),
    loadIp().catch(() => null),
  ])
  try { await trafficRange(range(), s?.ok ? s : undefined) } catch {}
}
async function refreshBoard(scope: number) {
  const key = loadKey?.()
  const s = key ? await loadSurge(key, group()).catch(() => null) : null
  try { await trafficRange(scope, s?.ok ? s : undefined) } catch {}
}

export const RefreshIntent = AppIntentManager.register({
  name: 'SurgeRadarRefreshIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('刷新', refreshBase),
})
export const LatencyIntent = AppIntentManager.register({
  name: 'SurgeRadarLatencyIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('重测延迟', async () => {
    const key = loadKey?.()
    if (key) await loadSurge(key, group(), true)
  }),
})
export const DownloadIntent = AppIntentManager.register({
  name: 'SurgeRadarDownloadIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('轻测', () => speedTest(4, 4)),
})
export const IPIntent = AppIntentManager.register({
  name: 'SurgeRadarIPIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('IP检测', () => loadIp(true)),
})
export const MediaIntent = AppIntentManager.register({
  name: 'SurgeRadarMediaIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('流媒体检测', () => loadPlatforms(MEDIA_SITES, true)),
})
export const AIIntent = AppIntentManager.register({
  name: 'SurgeRadarAIIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('AI检测', () => loadPlatforms(AI_SITES, true)),
})
export const RangeIntent = AppIntentManager.register({
  name: 'SurgeRadarRangeIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('切换范围', async () => {
    const next = (range() + 1) % 3
    try { saveSettings({ ...(loadSettings?.() || {}), range: next }) } catch {}
    await refreshBoard(next)
  }),
})
export const BoardIntent = AppIntentManager.register({
  name: 'SurgeRadarBoardIntentV231', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => tap('节点排行', () => refreshBoard(range())),
})
