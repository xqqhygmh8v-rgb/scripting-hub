// widget.tsx — 中国电信桌面与锁屏小组件入口（支持多账号参数、8s 超时保护与异常 15 分钟自愈重试）

import { Widget } from "scripting"
import {
  loadChinaTelecomSettings,
  loadTelecomAccounts,
  pickUiSettings,
  resolveAccountForWidget,
  resolveRefreshInterval,
} from "./settings"
import { errToString } from "./storage"
import { loadAccountCarrierData, readFallbackCachedData, type LoadCarrierResult } from "./telecomApi"
import { WidgetRoot, WidgetStatusCard } from "./widgets/root"

const WIDGET_LOAD_BUDGET_MS = 8000
const RETRY_ON_TRANSIENT_ERROR_MINUTES = 15

async function render() {
  const settings = loadChinaTelecomSettings()
  const ui = pickUiSettings(settings)
  const refreshMinutes = resolveRefreshInterval(settings.refreshInterval, 180)
  const isCacheOnly = settings.cache?.enabled !== false && settings.cache?.mode === "cache_only"

  const buildReloadPolicy = (minutes = refreshMinutes) => ({
    policy: "after" as const,
    date: new Date(Date.now() + minutes * 60 * 1000),
  })

  try {
    const accounts = loadTelecomAccounts()
    const rawParam = String(Widget.parameter ?? "")
    const resolved = resolveAccountForWidget(accounts, rawParam)

    if (resolved.reason === "empty" || !resolved.account) {
      const isEmpty = resolved.reason === "empty"
      Widget.present(
        <WidgetStatusCard
          title={isEmpty ? "尚未配置账号" : "未匹配到对应账号"}
          message={
            isEmpty
              ? "请打开脚本添加中国电信手机号与服务密码"
              : resolved.reason === "ambiguous"
                ? "匹配到多个账号，请改用完整手机号码或唯一备注名"
                : `请检查小组件参数（可填序号 1～${accounts.length}、手机号或备注名）`
          }
          isError={!isEmpty}
        />,
        { reloadPolicy: buildReloadPolicy() },
      )
      return
    }

    const account = resolved.account
    let timer: ReturnType<typeof setTimeout> | undefined
    let result: LoadCarrierResult | null = null
    let timedOut = false

    try {
      const deadline = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), WIDGET_LOAD_BUDGET_MS)
      })
      result = await Promise.race([
        loadAccountCarrierData(account, { budgetMs: WIDGET_LOAD_BUDGET_MS - 400 }),
        deadline,
      ])
      if (result == null) timedOut = true
    } finally {
      if (timer !== undefined) clearTimeout(timer)
    }

    if (timedOut || !result) {
      result = readFallbackCachedData(account)
    }

    // 非「仅缓存」模式下，若命中过期兜底缓存或网络请求失败，将下次唤醒缩短至 15 分钟以便网络恢复后自愈
    const shouldQuickRetry =
      !isCacheOnly && result.retryable !== false && (result.stale || (!result.data && !result.unconfigured))
    let nextMinutes = shouldQuickRetry ? RETRY_ON_TRANSIENT_ERROR_MINUTES : refreshMinutes
    if (!isCacheOnly && !result.stale && result.data?.updatedAt && settings.cache.ttlPolicy === "auto") {
      const age = Math.max(0, Date.now() - result.data.updatedAt)
      nextMinutes = Math.max(1, refreshMinutes - age / 60000)
    }

    if (result.data) {
      Widget.present(<WidgetRoot data={result.data} ui={ui} />, {
        reloadPolicy: buildReloadPolicy(nextMinutes),
      })
      return
    }

    Widget.present(
      <WidgetStatusCard
        title={result.unconfigured ? "尚未配置账号" : "数据暂不可用"}
        message={result.error || "请打开脚本检查中国电信账号配置后刷新"}
        isError={!result.unconfigured}
      />,
      { reloadPolicy: buildReloadPolicy(nextMinutes) },
    )
  } catch (e) {
    Widget.present(
      <WidgetStatusCard title="渲染异常" message={errToString(e)} isError />,
      { reloadPolicy: buildReloadPolicy() },
    )
  }
}

render()
