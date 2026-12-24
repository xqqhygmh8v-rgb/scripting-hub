import {
  Button,
  HStack,
  LabeledContent,
  List,
  Navigation,
  NavigationStack,
  Script,
  Section,
  SecureField,
  Spacer,
  Text,
  Toggle,
  VStack,
  Widget,
  useEffect,
  useRef,
  useState,
} from "scripting"
import type { Color } from "scripting"
import {
  DeepSeekError,
  refreshDeepSeekSummary,
  saveAndTestApiKey,
  saveAndTestWebToken,
} from "./src/deepseek"
import { acquireUserTokenViaWebView } from "./src/webLogin"
import {
  formatCurrencyAmount,
  formatDateTime,
  formatIntGrouped,
  formatRunwayShort,
  formatTokenSmart,
  formatTokensCompact,
  maskSecret,
  runwayBasisLabel,
  type DeepSeekSummary,
} from "./src/model"
import {
  BG_THEME_OPTIONS,
  clearAllData,
  getApiKey,
  getWebToken,
  loadPrefs,
  loadSnapshot,
  loadState,
  savePrefs,
  type WidgetPrefs,
} from "./src/store"
import { DeepSeekWidgetView, WhaleArt, describeBgTheme } from "./src/widgetView"

const BRAND: Color = "#4D6BFE"

async function showAlert(title: string, message: string): Promise<void> {
  const d = typeof Dialog !== "undefined" ? Dialog : null
  if (d && typeof d.alert === "function") {
    await d.alert({ title, message })
  }
}

async function askConfirm(title: string, message: string, confirmLabel = "确认清除"): Promise<boolean> {
  const d = typeof Dialog !== "undefined" ? Dialog : null
  if (d && typeof d.confirm === "function") {
    const r = await d.confirm({
      title,
      message,
      cancelLabel: "取消",
      confirmLabel,
    })
    return r === true
  }
  return false
}

function reloadWidgetsQuietly() {
  try {
    Widget.reloadAll()
  } catch {
    // 非扩展环境异常忽略
  }
}

function errorMessage(err: unknown): string {
  if (err instanceof DeepSeekError) return err.message
  if (err instanceof Error && err.message) return err.message
  return "操作未完成，请稍后重试"
}

export function DeepSeekSettingsPage() {
  const dismiss = Navigation.useDismiss()
  const initialPrefs = loadPrefs()

  const [summary, setSummary] = useState<DeepSeekSummary | null>(loadSnapshot())
  const [prefs, setPrefs] = useState<WidgetPrefs>(initialPrefs)
  const [webTokenInput, setWebTokenInput] = useState("")
  const [apiKeyInput, setApiKeyInput] = useState("")
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState("")
  const [previewFamily, setPreviewFamily] = useState<"systemSmall" | "systemMedium" | "systemLarge">("systemMedium")
  const autoTriggered = useRef(false)

  const anyBusy = busyAction !== null
  const hasWebToken = !!getWebToken()
  const hasApiKey = !!getApiKey()
  const st = loadState()

  const applyPrefs = (patch: Partial<WidgetPrefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    savePrefs(next)
    reloadWidgetsQuietly()
  }

  async function handleRefresh() {
    if (anyBusy) return
    setBusyAction("refresh")
    try {
      const out = await refreshDeepSeekSummary({ budgetMs: 15000 })
      setSummary(out.summary)
      setStatusNote(out.error ? out.error : `已更新最新数据（${formatDateTime(out.summary?.updatedAt)}）并同步到小组件`)
    } catch (err) {
      setStatusNote(errorMessage(err))
    } finally {
      reloadWidgetsQuietly()
      setBusyAction(null)
    }
  }

  async function handleSaveWebToken() {
    if (anyBusy) return
    if (!webTokenInput.trim()) {
      setStatusNote("请先粘贴 userToken 的值再点保存")
      return
    }
    setBusyAction("saveToken")
    try {
      const s = await saveAndTestWebToken(webTokenInput)
      setSummary(s)
      setWebTokenInput("")
      setStatusNote("网页令牌在线验证通过，已存入本机钥匙串并更新余额与已用量")
    } catch (err) {
      setStatusNote(errorMessage(err))
    } finally {
      reloadWidgetsQuietly()
      setBusyAction(null)
    }
  }

  async function handleSaveApiKey() {
    if (anyBusy) return
    if (!apiKeyInput.trim()) {
      setStatusNote("请先输入 sk- 开头的 API Key")
      return
    }
    setBusyAction("saveKey")
    try {
      await saveAndTestApiKey(apiKeyInput)
      const out = await refreshDeepSeekSummary({ budgetMs: 15000 })
      setSummary(out.summary)
      setApiKeyInput("")
      const hasWt = !!getWebToken()
      setStatusNote(
        hasWt
          ? "API Key 验证通过并已保存，后续网页令牌过期时会自动用它兜底更新余额"
          : "API Key 验证通过并已保存：当前展示账户余额；绑定网页令牌后即可展示今日/本月已用量",
      )
    } catch (err) {
      setStatusNote(errorMessage(err))
    } finally {
      reloadWidgetsQuietly()
      setBusyAction(null)
    }
  }

  async function handleWebLogin() {
    if (anyBusy) return
    setBusyAction("webLogin")
    setStatusNote("已打开 DeepSeek 官方登录页，登录成功后会自动关闭窗口并保存凭证")
    try {
      const token = await acquireUserTokenViaWebView({
        maxWaitMs: 5 * 60 * 1000,
        onStatus: msg => setStatusNote(msg),
      })
      const s = await saveAndTestWebToken(token)
      setSummary(s)
      setStatusNote("网页登录获取令牌成功，已写入钥匙串并同步全部余额与用量")
      await showAlert("绑定成功", "DeepSeek 余额与已用量已就绪，回到桌面添加小组件并选择「DeepSeek用量」即可。")
    } catch (err) {
      if (err instanceof DeepSeekError && (err.code === "LOGIN_CANCELLED" || err.code === "LOGIN_TIMEOUT")) {
        setStatusNote(err.message)
      } else {
        setStatusNote(errorMessage(err))
      }
    } finally {
      reloadWidgetsQuietly()
      setBusyAction(null)
    }
  }

  async function handleClearAll() {
    if (anyBusy) return
    const ok = await askConfirm(
      "清除本机凭证与缓存？",
      "将从本机钥匙串移除已保存的网页令牌与 API Key，并清除本地缓存快照。不会影响你的 DeepSeek 账户本身。",
    )
    if (!ok) {
      setStatusNote("已取消清除")
      return
    }
    setBusyAction("clear")
    try {
      clearAllData()
      setSummary(null)
      setWebTokenInput("")
      setApiKeyInput("")
      setPrefs(loadPrefs())
      setStatusNote("已清除本机保存的全部凭证与缓存快照")
      reloadWidgetsQuietly()
    } finally {
      setBusyAction(null)
    }
  }

  // 外部深链 Script.createRunSingleURLScheme(..., { action: "refresh" }) 进入时自动触发一次刷新
  useEffect(() => {
    if (autoTriggered.current) return
    autoTriggered.current = true
    try {
      const qp: Record<string, unknown> = (typeof Script !== "undefined" && Script.queryParameters) || {}
      if (qp.action === "refresh") {
        void handleRefresh()
      }
    } catch {
      // 非 URL 触发忽略
    }
  }, [])

  const webStatusText = hasWebToken
    ? maskSecret(getWebToken())
    : "未配置"
  const apiKeyStatusText = hasApiKey ? maskSecret(getApiKey()) : "未配置"

  return (
    <NavigationStack>
      <List
        navigationTitle="DeepSeek 用量"
        navigationBarTitleDisplayMode="inline"
        listStyle="insetGroup"
        toolbar={{
          cancellationAction: <Button title="关闭" action={dismiss} />,
        }}
      >
        <Section
          header={<Text>女仆鲸鱼小站 · 实时预览</Text>}
          footer={<Text>大号含立绘气泡、Token 主卡、余额续航卡与模型 Token 排行；中号左看余额续航、右看 Token；小号聚焦今日/本月 Token 与续航。</Text>}
        >
          <HStack spacing={10} alignment="center" padding={{ vertical: 4 }}>
            <WhaleArt variant="avatar" size={42} />
            <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font={14} bold>DeepSeek 女仆鲸鱼小站</Text>
              <Text font={11} foregroundStyle="secondaryLabel">小鲸鱼陪你盯住 Token 与大白饭</Text>
            </VStack>
          </HStack>
          <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
            {([
              { label: "小号预览", key: "systemSmall" },
              { label: "中号预览", key: "systemMedium" },
              { label: "大号预览", key: "systemLarge" },
            ] as const).map(opt => (
              <Button
                key={opt.key}
                title={opt.label}
                buttonStyle={previewFamily === opt.key ? "borderedProminent" : "bordered"}
                action={() => setPreviewFamily(opt.key)}
              />
            ))}
          </HStack>
          <HStack frame={{ maxWidth: "infinity", alignment: "center" }} padding={{ vertical: 6 }}>
            <DeepSeekWidgetView
              family={previewFamily}
              summary={summary}
              fromCache={st.lastError ? true : false}
              showTopModels={prefs.showTopModels}
              showWalletBar={prefs.showWalletBar}
              bgTheme={prefs.bgTheme}
              width={previewFamily === "systemSmall" ? 158 : previewFamily === "systemMedium" ? 312 : 312}
              height={previewFamily === "systemSmall" ? 158 : previewFamily === "systemMedium" ? 152 : 334}
              openUrl={Script.createRunSingleURLScheme(Script.name, { action: "open" })}
              interactive={false}
            />
          </HStack>
          <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
            <Button
              title={busyAction === "refresh" ? "刷新中…" : "立即刷新"}
              systemImage="arrow.clockwise"
              buttonStyle="borderedProminent"
              disabled={anyBusy}
              action={() => {
                void handleRefresh()
              }}
            />
            <Button
              title="添加到桌面方法"
              buttonStyle="bordered"
              action={() => {
                void showAlert(
                  "添加桌面小组件",
                  "1. 长按桌面空白处，点左上角「+」。\n2. 搜索 Scripting 并选择小 / 中 / 大号。\n3. 长按添加好的组件点「编辑小组件」，脚本选择「DeepSeek用量」。",
                )
              }}
            />
            <Spacer />
          </HStack>
          {statusNote ? (
            <Text font={12} foregroundStyle={statusNote.includes("成功") || statusNote.includes("已更新") || statusNote.includes("验证通过") ? BRAND : "#B54708"}>
              {statusNote}
            </Text>
          ) : null}
        </Section>

        <Section
          header={<Text>方式一：网页登录自动获取（推荐，可看全部已用量）</Text>}
          footer={<Text>在弹出的 DeepSeek 官方页面中登录（支持手机号验证码），检测到有效令牌后会自动关闭窗口并完成绑定。无需电脑操作，令牌只发往 platform.deepseek.com。</Text>}
        >
          <LabeledContent title="当前网页令牌" value={webStatusText} />
          {st.webTokenStatus === "expired" ? (
            <Text font={12} foregroundStyle="#B54708">上次刷新提示网页令牌已过期，重新登录一次即可恢复完整用量数据。</Text>
          ) : null}
          <Button
            title={busyAction === "webLogin" ? "等待网页登录中…" : hasWebToken ? "重新网页登录 / 更新令牌" : "打开 DeepSeek 官方页一键登录获取"}
            systemImage="person.crop.circle.badge.checkmark"
            disabled={anyBusy}
            action={() => {
              void handleWebLogin()
            }}
          />
        </Section>

        <Section
          header={<Text>方式二：手动粘贴 userToken</Text>}
          footer={<Text>适合已在电脑登录网页版的场景：浏览器打开 platform.deepseek.com 并按 F12 → 应用/Application → Local Storage → 复制 userToken 的值粘贴到下方。支持直接粘贴带引号或 JSON 格式的值。</Text>}
        >
          <SecureField
            title="粘贴 userToken"
            prompt="在此粘贴完整 userToken"
            value={webTokenInput}
            onChanged={setWebTokenInput}
            disabled={anyBusy}
          />
          <Button
            title={busyAction === "saveToken" ? "在线验证中…" : "验证令牌并保存（先看全量数据）"}
            disabled={anyBusy}
            action={() => {
              void handleSaveWebToken()
            }}
          />
        </Section>

        <Section
          header={<Text>可选：API Key（sk-...，用于纯查余额或令牌过期兜底）</Text>}
          footer={<Text>官方公开 /user/balance 接口只返回余额，不返回已用量。只配 API Key 时组件展示总余额、充值与赠金，已用量显示「--」；同时配置网页令牌后，若网页令牌过期会自动用 API Key 刷新余额。</Text>}
        >
          <LabeledContent title="当前 API Key" value={apiKeyStatusText} />
          <SecureField
            title="输入 sk- 开头的 API Key"
            prompt="sk-..."
            value={apiKeyInput}
            onChanged={setApiKeyInput}
            disabled={anyBusy}
          />
          <Button
            title={busyAction === "saveKey" ? "验证中…" : "验证并保存 API Key"}
            disabled={anyBusy}
            action={() => {
              void handleSaveApiKey()
            }}
          />
        </Section>

        {summary ? (
          <Section
            header={<Text>当前已保存明细（北京时间口径）</Text>}
            footer={<Text>「还能用多久」优先按近 7 个完整自然日（昨天起往前推 7 天，不含今天未过完部分）的平均每日消费估算，避免早上查看时低估日均消耗；近 7 日无消耗或区间不完整时参考本月日均；近期无消耗则显示 -- 不夸大。估算仅为历史速率参考。</Text>}
          >
            <LabeledContent title="预计余额还能用" value={formatRunwayShort(summary.runwayDays ?? null)} />
            <LabeledContent title="续航估算依据" value={runwayBasisLabel(summary.runwayBasis)} />
            <LabeledContent title="估算日均消费" value={summary.dailyCostBurn != null ? formatCurrencyAmount(summary.dailyCostBurn, summary.currency) : "--"} />
            <LabeledContent title="估算日均 Token" value={summary.dailyTokensBurn != null ? `${formatIntGrouped(Math.round(summary.dailyTokensBurn))} tok/天` : "--"} />
            <LabeledContent title="可用总余额" value={formatCurrencyAmount(summary.totalBalance, summary.currency)} />
            <LabeledContent title="充值 / 赠送余额" value={`${formatCurrencyAmount(summary.toppedUpBalance, summary.currency)} / ${formatCurrencyAmount(summary.grantedBalance, summary.currency)}`} />
            <LabeledContent title="累计消费金额" value={formatCurrencyAmount(summary.totalCost ?? null, summary.currency)} />
            <LabeledContent
              title="今日 Token（精确）"
              value={summary.todayTokens == null ? "--" : `${formatIntGrouped(summary.todayTokens)} tok · ${formatCurrencyAmount(summary.todayCost ?? null, summary.currency)}`}
            />
            <LabeledContent
              title="本月 Token（精确）"
              value={summary.monthTokens == null ? "--" : `${formatIntGrouped(summary.monthTokens)} tok · ${formatCurrencyAmount(summary.monthCost ?? null, summary.currency)}`}
            />
            <LabeledContent
              title="缓存命中率（今日 / 本月）"
              value={`${summary.todayCacheHitRate != null ? (summary.todayCacheHitRate * 100).toFixed(1) + "%" : "--"} / ${summary.monthCacheHitRate != null ? (summary.monthCacheHitRate * 100).toFixed(1) + "%" : "--"}`}
            />
            {summary.estimatedTokens != null ? (
              <LabeledContent title="官方预估可用 Token" value={`约 ${formatTokensCompact(summary.estimatedTokens)}（按官网价格估算）`} />
            ) : null}
            {((summary.topTokenModels && summary.topTokenModels.length ? summary.topTokenModels : summary.topModels) || []).length > 0
              ? (summary.topTokenModels && summary.topTokenModels.length ? summary.topTokenModels : summary.topModels).map((m, i) => (
                  <LabeledContent
                    key={m.model}
                    title={`Token Top${i + 1}：${m.model}`}
                    value={`${formatTokenSmart(m.tokens)}（精确 ${formatIntGrouped(m.tokens)}）`}
                  />
                ))
              : null}
            {summary.extraCurrencyNote ? <Text font={11} foregroundStyle="secondaryLabel">{summary.extraCurrencyNote}</Text> : null}
            {summary.authHint ? <Text font={11} foregroundStyle="secondaryLabel">{summary.authHint}</Text> : null}
            <Text font={11} foregroundStyle="secondaryLabel">最后更新：{formatDateTime(summary.updatedAt)}</Text>
          </Section>
        ) : null}

        <Section header={<Text>小组件偏好</Text>} footer={<Text>背景风格立即作用于上方预览与桌面小组件。若当前添加的是系统「透明背景 / 模糊背景」小组件或开启了「用图片模拟透明背景」，会自动在外层透明的同时加一层半透明磨砂托底，避免壁纸杂色干扰文字。刷新间隔为向系统申请的时间线间隔，实际后台触发频率由 iOS 系统统一调度。</Text>}>
          <Text font={12} foregroundStyle="secondaryLabel">小组件背景风格</Text>
          <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
            {BG_THEME_OPTIONS.slice(0, 3).map(opt => (
              <Button
                key={opt.value}
                title={opt.label}
                buttonStyle={prefs.bgTheme === opt.value ? "borderedProminent" : "bordered"}
                disabled={anyBusy}
                action={() => applyPrefs({ bgTheme: opt.value })}
              />
            ))}
          </HStack>
          <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
            {BG_THEME_OPTIONS.slice(3).map(opt => (
              <Button
                key={opt.value}
                title={opt.label}
                buttonStyle={prefs.bgTheme === opt.value ? "borderedProminent" : "bordered"}
                disabled={anyBusy}
                action={() => applyPrefs({ bgTheme: opt.value })}
              />
            ))}
            <Spacer />
          </HStack>
          <Text font={11} foregroundStyle="secondaryLabel">{describeBgTheme(prefs.bgTheme)}</Text>
          <Text font={12} foregroundStyle="secondaryLabel">请求系统刷新间隔</Text>
          <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
            {[
              { label: "30 分钟", value: 30 },
              { label: "1 小时", value: 60 },
              { label: "2 小时", value: 120 },
            ].map(opt => (
              <Button
                key={opt.value}
                title={opt.label}
                buttonStyle={prefs.refreshMinutes === opt.value ? "borderedProminent" : "bordered"}
                disabled={anyBusy}
                action={() => applyPrefs({ refreshMinutes: opt.value })}
              />
            ))}
          </HStack>
          <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
            <Button
              title="3 小时"
              buttonStyle={prefs.refreshMinutes === 180 ? "borderedProminent" : "bordered"}
              disabled={anyBusy}
              action={() => applyPrefs({ refreshMinutes: 180 })}
            />
            <Spacer />
          </HStack>
          <Toggle
            title="大号组件展示本月模型排行"
            value={prefs.showTopModels}
            onChanged={v => applyPrefs({ showTopModels: v })}
          />
          <Toggle
            title="展示充值/赠金比例条"
            value={prefs.showWalletBar}
            onChanged={v => applyPrefs({ showWalletBar: v })}
          />
        </Section>

        <Section header={<Text>隐私与重置</Text>} footer={<Text>网页令牌与 API Key 仅存于本机 iOS 钥匙串（关闭 iCloud 同步），快照与偏好存于脚本私有存储。所有请求均直连 DeepSeek 官方域名。</Text>}>
          <Button
            title="清除本机保存的凭证与缓存"
            role="destructive"
            systemImage="trash"
            disabled={anyBusy}
            action={() => {
              void handleClearAll()
            }}
          />
        </Section>
      </List>
    </NavigationStack>
  )
}

async function run() {
  try {
    await Navigation.present({ element: <DeepSeekSettingsPage /> })
  } finally {
    Script.exit()
  }
}

run().catch(err => {
  console.error("DeepSeek 设置页退出", errorMessage(err))
  try {
    Script.exit()
  } catch {
    // 已退出忽略
  }
})
