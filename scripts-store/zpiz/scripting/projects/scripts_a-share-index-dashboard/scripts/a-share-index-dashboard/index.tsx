// index.tsx — 点按桌面小组件后进入的 App 内详情页（v2.9 参考 sanwang 原生分组风格，可交互）
// 支持：切换主指数 / 切换周期 / 立即刷新 / 30 秒自动刷新 / 预览小中大号小组件。
import {
  Button, Capsule, HStack, Image, Navigation, NavigationStack, Picker, Rectangle,
  RoundedRectangle, ScrollView, Spacer, Text, VStack,
  Widget, Script, fetch, useEffect, useState, useCallback,
} from "scripting"
import {
  SYMBOLS, PERIODS, loadModel, loadPrefs, savePrefs, chartSeries, seriesReturn,
  fmtPrice, fmtSigned, fmtPct, fmtAmount, toneOf, amplitude, clockText,
} from "./data"
import { TONE, Sparkline, StatusPill } from "./ui"

// ---------------------------------------------------------------- GitHub 更新
// Scripting 原生支持远程更新源：在 App 的脚本设置里给本脚本添加远程来源
// （GitHub 仓库 / 分支 / 子目录 URL，或可直接下载的 ZIP），并设置自动更新间隔
// （最小 1800 秒），App 就会定时检查、标记待更新，开启全局“自动更新”后自动替换。
// 官方文档：https://scriptingapp.github.io/TestFlight/zh/guide/Script/Script （“远程脚本来源与更新”）
// 注意：不要把不完整的 remoteResource 写进 script.json，hash 由 App 维护。
//
// 下面是页内兜底检查（没配原生远程源时也能发现新版）：
// 已内置 GitHub 更新源：zpiz/scripting 仓库的 scripts/a-share-index-dashboard 子目录。
// 页内检查拉取该目录的 script.json 比对版本；点击更新走 Scripting 导入流程。
const UPDATE_CONFIG = {
  githubRepoUrl: "https://github.com/zpiz/scripting/tree/main/scripts/a-share-index-dashboard",
  checkIntervalMs: 6 * 60 * 60 * 1000, // 页内检查节流：6 小时一次（手动点“检查更新”不受限）
}
const LOCAL_VERSION = "2.9.5"
const UPDATE_CHECK_KEY = "big_a_scripting_update_check_v1"

function currentVersion(): string {
  try {
    const v = Script && Script.metadata && Script.metadata.version
    if (typeof v === "string" && v) return v
  } catch { /* 用本地常量兜底 */ }
  return LOCAL_VERSION
}
function nativeRemoteUrl(): string {
  try {
    const r = Script && Script.metadata && Script.metadata.remoteResource
    if (r && typeof r.url === "string" && r.url) return r.url
  } catch { /* 忽略 */ }
  return ""
}
function compareVersion(a: string, b: string): number {
  const pa = String(a).replace(/^v/i, "").split(".").map((x: string) => parseInt(x, 10) || 0)
  const pb = String(b).replace(/^v/i, "").split(".").map((x: string) => parseInt(x, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d
  }
  return 0
}
// GitHub 仓库 URL -> raw script.json 地址；不支持的格式返回 ""
function rawManifestUrl(repoUrl: string): string {
  const m = String(repoUrl || "").trim().match(/^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?(?:\/tree\/([^/]+)(\/(.+?))?)?\/?$/)
  if (!m) return ""
  const branch = m[3] || "main"
  const sub = m[5] ? "/" + m[5].split("/").map(encodeURIComponent).join("/") : ""
  return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${branch}${sub}/script.json`
}
async function checkForUpdate(force: boolean): Promise<{ state: string; remoteVersion?: string; message: string }> {
  const repoUrl = UPDATE_CONFIG.githubRepoUrl.trim()
  if (!repoUrl) {
    return nativeRemoteUrl()
      ? { state: "native", message: "已配置 Scripting 原生远程更新源，App 会自动检查更新。" }
      : { state: "unconfigured", message: "未配置 GitHub 更新源：在 index.tsx 顶部 UPDATE_CONFIG 填仓库地址，或在 Scripting 脚本设置里添加远程来源。" }
  }
  const manifestUrl = rawManifestUrl(repoUrl)
  if (!manifestUrl) return { state: "error", message: "UPDATE_CONFIG.githubRepoUrl 格式不对，应为 https://github.com/用户名/仓库名" }
  if (!force) {
    try {
      const last = Number(Storage.get(UPDATE_CHECK_KEY)) || 0
      if (Date.now() - last < UPDATE_CONFIG.checkIntervalMs) return { state: "throttled", message: "" }
    } catch { /* Storage 不可用时直接检查 */ }
  }
  try {
    const response = await fetch(manifestUrl, { timeout: 8 })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const remote = JSON.parse(await response.text())
    try { Storage.set(UPDATE_CHECK_KEY, String(Date.now())) } catch { /* 忽略 */ }
    const remoteVersion = typeof remote.version === "string" ? remote.version : ""
    if (remoteVersion && compareVersion(remoteVersion, currentVersion()) > 0) {
      return { state: "available", remoteVersion, message: `发现新版本 ${remoteVersion}（当前 ${currentVersion()}）` }
    }
    return { state: "latest", remoteVersion, message: `已是最新版本 ${currentVersion()}` }
  } catch (e) {
    return { state: "error", message: "检查更新失败：" + String(e) }
  }
}
// Safari / Pasteboard 是全局命名空间，不能从 "scripting" 导入
// （导入会得到 undefined 并遮蔽全局，真机报 Safari.openURL undefined；
//  官方 Safari 示例与 sanwang 都是 declare const 全局写法）
declare const Safari: { openURL(url: string): Promise<boolean> }
declare const Pasteboard: { setString: (text: string) => Promise<void> }
// v2.9.3 修复点击更新失败：旧版在 App 内用 Safari.openURL 打开自家
// scripting://import_scripts scheme，真机返回失败/抛错（该 scheme 本是给
// 外部 App 触发用的，见官方 Script 文档“URL Scheme 可用于从外部应用触发”）。
// 改走官方仓库同款的 https 导入链接 scripting.fun/import_scripts?urls=[...]，
// 并逐级兜底、检查 Safari.openURL 的 boolean 返回值，失败带具体原因。
async function openUpdateImport(): Promise<string> {
  const repoUrl = UPDATE_CONFIG.githubRepoUrl.trim()
  if (!repoUrl) throw new Error("未配置更新地址")
  const importPage = "https://scripting.fun/import_scripts?urls=" + encodeURIComponent(JSON.stringify([repoUrl]))
  const attempts: Array<{ label: string; url: string }> = [
    { label: "官方导入链接", url: importPage },
  ]
  try {
    const scheme = Script.createImportScriptsURLScheme([repoUrl])
    if (typeof scheme === "string" && scheme) attempts.push({ label: "导入 URL Scheme", url: scheme })
  } catch (e) { /* 生成 scheme 失败不影响 https 导入链接 */ }
  attempts.push({ label: "GitHub 目录页", url: repoUrl })
  let copied = false
  try { await Pasteboard.setString(importPage); copied = true } catch { /* 复制失败不影响打开链接 */ }
  const errors: string[] = []
  for (const attempt of attempts) {
    try {
      if (typeof Safari === "undefined" || typeof Safari.openURL !== "function") {
        throw new Error("Safari.openURL 不可用")
      }
      const ok = await Safari.openURL(attempt.url)
      if (ok) return attempt.label === "GitHub 目录页"
        ? `已打开 GitHub 目录页，请手动导入更新${copied ? "；更新地址已复制到剪贴板" : ""}。`
        : "已打开导入流程，请确认更新。"
      errors.push(`${attempt.label}返回 false`)
    } catch (e) {
      errors.push(`${attempt.label}：${e instanceof Error ? e.message : String(e)}`)
    }
  }
  throw new Error(`打开更新链接失败（${errors.join("；")}）。${copied ? "更新地址已复制到剪贴板，可粘贴到浏览器打开" : "请复制更新地址到浏览器打开"}：${importPage}`)
}


// ---------------------------------------------------------------- 预览页设计（v2.9）
// 参考 MaYIHEI/patch 的 scripting/sanwang（kit.tsx 的 Page/Card/Group/Row 写法，
// 该文件注明复制自 loon-panel/kit.tsx）：不用蓝渐变+磨砂玻璃，改走 iOS 原生分组风格——
// systemGroupedBackground 系统底色 + secondarySystemGroupedBackground 分组卡片、
// 大标题导航栏 + toolbar 关闭按钮、13pt 灰色分区标题、行高 48+分隔线、
// 原生 segmented Picker、颜色只留给涨跌状态。深浅色全部由系统语义色自动适配。
// 只改本页：ui.tsx / widget.tsx / data.ts / app_intents.tsx 零改动，小组件不受影响。

declare const Device: { systemVersion?: string }
const HAS_GLASS = Number((Device.systemVersion || "0").split(".")[0]) >= 26
const RADIUS = HAS_GLASS ? 26 : 12 // 与系统 List 卡片一致（sanwang kit 同款判断）
const MARGIN = HAS_GLASS ? 20 : 16
const CARD_FILL = "secondarySystemGroupedBackground"

/** 分组卡片（sanwang kit Card） */
function Card({ inner, children }: any) {
  return <VStack
    alignment="leading"
    spacing={0}
    padding={inner ?? 0}
    frame={{ maxWidth: "infinity", alignment: "topLeading" }}
    background={<RoundedRectangle cornerRadius={RADIUS} style="continuous" fill={CARD_FILL} />}
  >{children}</VStack>
}

/** 分区：13pt 灰标题 + 卡片 + 12pt 说明，行间自动分隔线（sanwang kit Group） */
function Group({ title, note, inset, children }: any) {
  const rows = (Array.isArray(children) ? children : [children]).flat().filter(Boolean)
  return <VStack alignment="leading" spacing={8}>
    {title ? <Text font={13} foregroundStyle="secondaryLabel" padding={{ leading: MARGIN }}>{title}</Text> : null}
    <Card>
      {rows.flatMap((row: any, i: number) => (i
        ? [<Rectangle fill="separator" frame={{ height: 0.5 }} padding={{ leading: inset ?? 14 }} />, row]
        : [row]))}
    </Card>
    {note ? <Text font={12} foregroundStyle="secondaryLabel" padding={{ horizontal: MARGIN }}>{note}</Text> : null}
  </VStack>
}

/** 行首图标（sanwang kit Chip：默认系统蓝，状态才换色） */
function Chip({ icon, color }: any) {
  return <Image systemName={icon} font={17} foregroundStyle={color ?? "systemBlue"} frame={{ width: 28, height: 28 }} />
}

/** 操作行（sanwang kit ActionRow）：图标 + 16pt 标题 + 右侧灰字值 */
function ActionRow({ icon, title, value, action, disabled, color }: any) {
  return <Button action={action} buttonStyle="plain" disabled={!!disabled}>
    <HStack spacing={14} padding={{ horizontal: 14, vertical: 11 }} frame={{ maxWidth: "infinity", minHeight: 48 }}>
      <Chip icon={icon} color={color} />
      <Text font={16} foregroundStyle={disabled ? "secondaryLabel" : "label"} lineLimit={1}>{title}</Text>
      <Spacer minLength={8} />
      {value ? <Text font={15} foregroundStyle="secondaryLabel" lineLimit={1}>{value}</Text> : null}
    </HStack>
  </Button>
}

/** 主卡内统计格：系统分组底色小卡（sanwang ui Cell/Stat 的素净版） */
function StatCell({ label, value, color }: any) {
  return <VStack
    alignment="leading"
    spacing={2}
    padding={{ horizontal: 10, vertical: 8 }}
    frame={{ maxWidth: "infinity", alignment: "leading" }}
    background={<RoundedRectangle cornerRadius={12} style="continuous" fill="systemGroupedBackground" />}
  >
    <Text font={11} lineLimit={1} foregroundStyle="secondaryLabel">{label}</Text>
    <Text font={15} fontWeight="semibold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.65} foregroundStyle={color || "label"}>{value}</Text>
  </VStack>
}

/** 全部指数行：名称/代码 + 迷你走势 + 价格/涨跌，选中行打勾 */
function AppRow({ row, period, active, onPick }: any) {
  const quote = row.quote
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const pct = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  const chg = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "--"
  return <Button action={() => onPick(row.index)} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
    <HStack spacing={8} padding={{ horizontal: 14, vertical: 10 }} frame={{ maxWidth: "infinity", minHeight: 56 }}>
      <VStack alignment="leading" spacing={2} frame={{ width: 82, alignment: "leading" }}>
        <Text font={16} fontWeight={active ? "semibold" : "regular"} lineLimit={1} minScaleFactor={0.85} foregroundStyle="label">{row.name}</Text>
        <Text font={12} monospacedDigit lineLimit={1} minScaleFactor={0.8} foregroundStyle="secondaryLabel">{`${row.symbol.toUpperCase()}${quote && quote.isPreviousClose ? " · 昨收" : ""}`}</Text>
      </VStack>
      {/* v2.9.2：迷你折线不传 width（Sparkline 自适应父容器），吃满名称与价格之间的
          剩余空白并居中展开（原固定 58×26 偏左、右侧留大片空白）；高度 26→32。
          左右两列定宽，折线只占弹性空间，窄屏自动收缩、不挤压文字。 */}
      <Sparkline values={series} tone={tone} height={32} lineWidth={1.8} dot={false} area={false} />
      <VStack alignment="trailing" spacing={2} frame={{ width: 100, alignment: "trailing" }}>
        <Text font={16} fontWeight="semibold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.8} foregroundStyle="label">{quote ? fmtPrice(quote.price) : "--"}</Text>
        <Text font={12} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.8} foregroundStyle={TONE[tone].text}>{`${chg}  ${pct}`}</Text>
      </VStack>
      <Image systemName="checkmark" font={14} fontWeight="semibold" foregroundStyle="systemBlue" frame={{ width: 18 }} opacity={active ? 1 : 0} />
    </HStack>
  </Button>
}

function DetailPage() {
  const [model, setModel] = useState<any>(null)
  const [hero, setHero] = useState(0)
  const [period, setPeriod] = useState(30)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const [msg, setMsg] = useState("")
  const [update, setUpdate] = useState<any>(null)
  const dismiss = Navigation.useDismiss()

  useEffect(() => {
    let alive = true
    loadPrefs().then((p: any) => {
      if (!alive) return
      setHero(p.hero)
      setPeriod(p.period)
    }).catch(() => {})
    loadModel().then((m: any) => {
      if (alive) setModel(m)
    }).catch((e: any) => {
      if (alive) setMsg("加载失败：" + String(e))
    })
    return () => { alive = false }
  }, [])

  // 启动时节流检查 GitHub 更新（失败/未配置都不影响行情）
  useEffect(() => {
    let alive = true
    checkForUpdate(false).then((r: any) => { if (alive && r.state !== "throttled") setUpdate(r) }).catch(() => {})
    return () => { alive = false }
  }, [])

  // 页面停留时每 30 秒自动刷新（数据层自带 20 秒去重）
  useEffect(() => {
    const id = setTimeout(() => {
      loadModel().then((m: any) => {
        setModel(m)
        setTick((t: number) => t + 1)
      }).catch(() => setTick((t: number) => t + 1))
    }, 30000)
    return () => clearTimeout(id)
  }, [tick])

  const chooseHero = useCallback((index: number) => {
    setHero(index)
    savePrefs({ hero: index, period, updatedAt: Date.now() }).catch(() => {})
    try { Widget.reloadAll() } catch { /* 忽略 */ }
  }, [period])

  const choosePeriod = useCallback((p: number) => {
    setPeriod(p)
    savePrefs({ hero, period: p, updatedAt: Date.now() }).catch(() => {})
    try { Widget.reloadAll() } catch { /* 忽略 */ }
  }, [hero])

  const manualRefresh = useCallback(async () => {
    if (busy) return
    setBusy(true)
    setMsg("")
    try {
      await loadModel({ force: true })
      const m: any = await loadModel()
      setModel(m)
      try { Widget.reloadAll() } catch { /* 忽略 */ }
      setMsg("已刷新行情并同步桌面小组件。")
    } catch (e) {
      setMsg("刷新失败：" + String(e))
    }
    setBusy(false)
  }, [busy])

  const reloadWidgets = useCallback(() => {
    try {
      Widget.reloadAll()
      setMsg("已请求刷新桌面小组件。")
    } catch {
      setMsg("当前环境无法刷新小组件。")
    }
  }, [])

  const manualCheckUpdate = useCallback(async () => {
    const r: any = await checkForUpdate(true)
    setUpdate(r)
    setMsg(r.message || "")
  }, [])

  const preview = useCallback(async (family: string) => {
    try {
      await Widget.preview({ family })
    } catch (e) {
      setMsg("预览失败：" + String(e))
    }
  }, [])

  const rows: any[] = model ? model.rows : []
  const heroRow = rows[hero] || rows[0] || null
  const quote = heroRow ? heroRow.quote : null
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const ret = seriesReturn(series)
  const retTone = ret === null ? "flat" : ret > 0 ? "up" : ret < 0 ? "down" : "flat"
  const changeText = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "--"
  const pctText = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  let lowP = 0
  let highP = 0
  for (const v of series) {
    if (!lowP || v < lowP) lowP = v
    if (v > highP) highP = v
  }
  const fromHigh = quote && highP > 0 ? (quote.price / highP - 1) * 100 : null
  const fromLow = quote && lowP > 0 ? (quote.price / lowP - 1) * 100 : null
  const amp = amplitude(quote)
  const hasUpdate = !!(update && update.state === "available")

  // v2.9 页面结构（sanwang kit Page）：NavigationStack + 大标题导航栏，
  // 左上角 toolbar 系统「关闭」按钮（iOS 26/27 自动 Liquid Glass 工具栏，
  // 不再自绘按钮，避免 v2.7 消失、v2.8 风格不统一的问题）；
  // 背景是系统分组底色整幅 ignoresSafeArea，底部不会露白（系统色本身即底色），
  // 再关掉 ScrollView 默认滚动背景。内容边距 20、分区距 22，与系统 List 一致。
  return <NavigationStack>
    <ScrollView
      navigationTitle="A股指数看板"
      navigationBarTitleDisplayMode="large"
      toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}
      scrollContentBackground="hidden"
      background={<Rectangle fill="systemGroupedBackground" ignoresSafeArea />}
    >
      <VStack alignment="leading" spacing={22} padding={{ horizontal: MARGIN, top: 8, bottom: 36 }} frame={{ maxWidth: "infinity" }}>

        {/* GitHub 新版本横幅（仅发现新版时出现） */}
        {hasUpdate
          ? <Card inner={14}>
              <HStack spacing={12}>
                <Chip icon="arrow.down.circle.fill" />
                <VStack alignment="leading" spacing={2}>
                  <Text font={15} fontWeight="semibold" foregroundStyle="label">{update.message}</Text>
                  <Text font={12} foregroundStyle="secondaryLabel">点右侧按钮打开导入流程更新</Text>
                </VStack>
                <Spacer />
                <Button title="更新" buttonStyle={HAS_GLASS ? "glass" : "bordered"} controlSize="small"
                  action={() => { openUpdateImport().then(m => setMsg(m)).catch(e => setMsg(e instanceof Error ? e.message : String(e))) }} />
              </HStack>
            </Card>
          : null}

        {/* 主指数切换：素净胶囊，选中反色（sanwang ui Tabs 手法），无阴影无描边 */}
        <VStack alignment="leading" spacing={10}>
          <ScrollView axes="horizontal" scrollIndicator="hidden">
            <HStack spacing={8}>
              {SYMBOLS.map((item: any, i: number) => {
                const active = i === hero
                return <Button action={() => chooseHero(i)} buttonStyle="plain">
                  <Text
                    font={14}
                    fontWeight={active ? "semibold" : "regular"}
                    lineLimit={1}
                    foregroundStyle={active ? "systemBackground" : "label"}
                    padding={{ horizontal: 14, vertical: 7 }}
                    background={<Capsule fill={active ? "label" : CARD_FILL} />}
                  >{item.short}</Text>
                </Button>
              })}
            </HStack>
          </ScrollView>

          {/* 主卡片 */}
          <Card inner={16}>
            <VStack alignment="leading" spacing={12} frame={{ maxWidth: "infinity" }}>
              <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
                <Text font={17} fontWeight="semibold" lineLimit={1} foregroundStyle="label">{heroRow ? heroRow.name : "--"}</Text>
                <Text font={12} monospacedDigit lineLimit={1} foregroundStyle="secondaryLabel">{heroRow ? heroRow.symbol.toUpperCase() : ""}</Text>
                <Spacer minLength={2} />
                {model ? <StatusPill model={model} /> : null}
              </HStack>

              <VStack alignment="leading" spacing={4}>
                <Text font={40} fontWeight="semibold" fontDesign="rounded" monospacedDigit lineLimit={1} minScaleFactor={0.55} foregroundStyle="label">{quote ? fmtPrice(quote.price) : "--"}</Text>
                <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font={15} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{`${changeText}  ${pctText}`}</Text>
                  {ret !== null
                    ? <Text font={13} monospacedDigit lineLimit={1} foregroundStyle={TONE[retTone as "up" | "down" | "flat"].text}>{`近${period}日 ${fmtPct(ret)}`}</Text>
                    : null}
                  <Spacer minLength={2} />
                  <Text font={12} monospacedDigit lineLimit={1} foregroundStyle="secondaryLabel">
                    {model ? `更新 ${clockText(model.updatedAt)}${quote && quote.tradeTime ? ` · 行情 ${quote.tradeTime}` : ""}` : "加载中…"}
                  </Text>
                </HStack>
              </VStack>

              {/* 周期切换：原生 segmented Picker（sanwang 同款） */}
              <Picker title="周期" value={period} onChanged={(v: any) => choosePeriod(Number(v))} pickerStyle="segmented">
                {PERIODS.map((p: number) => <Text tag={p}>{`${p}日`}</Text>)}
              </Picker>

              <Sparkline values={series} tone={tone} height={118} lineWidth={2.4} baseline dot />

              <VStack spacing={8}>
                <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                  <StatCell label="今开" value={quote ? fmtPrice(quote.open) : "--"} />
                  <StatCell label="昨收" value={quote ? fmtPrice(quote.prevClose) : "--"} />
                  <StatCell label="最高" value={quote ? fmtPrice(quote.high) : "--"} color={TONE.up.text} />
                </HStack>
                <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                  <StatCell label="最低" value={quote ? fmtPrice(quote.low) : "--"} color={TONE.down.text} />
                  <StatCell label="振幅" value={amp !== null ? `${amp.toFixed(2)}%` : "--"} />
                  <StatCell label="成交额" value={quote ? fmtAmount(quote.amount) : "--"} />
                </HStack>
              </VStack>

              {series.length >= 2
                ? <Text font={12} lineLimit={2} foregroundStyle="secondaryLabel">
                  {`近${period}日区间 ${fmtPrice(lowP)} – ${fmtPrice(highP)}`
                    + (fromHigh !== null ? ` · 距高点 ${fmtPct(fromHigh)}` : "")
                    + (fromLow !== null ? ` · 距低点 ${fmtPct(fromLow)}` : "")}
                </Text>
                : null}
            </VStack>
          </Card>
        </VStack>

        {/* 全部指数：分组列表，点行切换主指数 */}
        <Group title="全部指数" inset={14}>
          {rows.map((row: any) => <AppRow row={row} period={period} active={row.index === hero} onPick={chooseHero} />)}
        </Group>

        {/* 操作区：设置页式分组行 */}
        <Group
          title="操作"
          note={msg || (update && update.message) || "桌面小组件可直接点按：↻ 立即刷新 · 周期胶囊切换走势 · 双向箭头或列表行切换主指数；点按小组件空白处回到本页。"}
        >
          <ActionRow icon="arrow.clockwise" title={busy ? "刷新中…" : "立即刷新"} action={manualRefresh} disabled={busy} />
          <ActionRow icon="arrow.triangle.2.circlepath" title="刷新桌面小组件" action={reloadWidgets} />
          <ActionRow icon="arrow.down.circle" title="检查更新" value={hasUpdate ? `新版本 ${update.remoteVersion}` : `当前 ${currentVersion()}`} action={manualCheckUpdate} />
          {hasUpdate
            ? <ActionRow icon="square.and.arrow.down" title={`更新到 ${update.remoteVersion}`} action={() => { openUpdateImport().then(m => setMsg(m)).catch(e => setMsg(e instanceof Error ? e.message : String(e))) }} />
            : null}
        </Group>

        <Group title="小组件预览">
          <ActionRow icon="square" title="小号预览" action={() => preview("systemSmall")} />
          <ActionRow icon="rectangle" title="中号预览" action={() => preview("systemMedium")} />
          <ActionRow icon="rectangle.portrait" title="大号预览" action={() => preview("systemLarge")} />
        </Group>

      </VStack>
    </ScrollView>
  </NavigationStack>
}

async function main() {
  try {
    // 全屏呈现，页内用系统导航栏左上角「关闭」返回（sanwang 同款）
    await Navigation.present({ element: <DetailPage />, modalPresentationStyle: "fullScreen", swipeBackBehavior: "dismiss" })
  } finally {
    Script.exit()
  }
}

void main()
