// Surge Radar 小组件（Scripting App）v2.5.0
// 布局复刻 zinhan666/LoonRadar v8.3.6；数据层 data.ts，组件 radar.tsx，交互 app_intents.tsx。
// 参数：Surge 密钥[;测速组[;样式 map/info/ip]]，另可带 media / classic / tint 关键词（parseParams 解析）。
import { VStack, HStack, Text, Image, Spacer, Button, Link, Capsule, Widget, Script } from "scripting"
import {
  parseParams, loadSurge, loadIp, loadPlatforms, loadDns, loadSettings, trafficRange, SITES,
} from "./data"
import { RefreshIntent, LatencyIntent, DownloadIntent, IPIntent, MediaIntent, AIIntent } from "./app_intents"
import {
  theme500, ui542, setSkin, setAppearance, surface, PanelHeader, StatisticsBar, Cell, iconPath, siteIndex,
  platformValue, purityTint, latencyTint, downloadReading, NetworkCard, OverviewCard, SpeedRow, IpFocus,
  PlatformSection, NodePanel, tapURL,
} from "./radar"

const RANGES = ["当前隧道", "今日", "近24h"]

function setupURL(): string | undefined {
  try {
    return Script.createRunURLScheme((Script as any).name
      || (Script as any).metadata?.name || "Surge Radar")
  } catch { return undefined }
}
function displaySize(family: string): { width: number; height: number; raw: string } {
  const size: any = (Widget as any).displaySize
  const fallback = family === "systemSmall" ? { width: 155, height: 155 }
    : family === "systemMedium" ? { width: 338, height: 148 }
    : /ExtraLarge/.test(family) ? { width: 338, height: 622 }
    : { width: 338, height: 356 }
  let rw = Number(size?.width), rh = Number(size?.height)
  const raw = `${size?.width ?? "?"}x${size?.height ?? "?"}`
  if (!(isFinite(rw) && isFinite(rh) && rw >= 100 && rh >= 100)) {
    return { ...fallback, raw }
  }
  // 真机 displaySize 可能报像素值（>1600 被旧版判无效回退大号，竖屏超大号因此空白）：
  // 按宽度归一到 pt 量级，宽高比不变。
  while (rw > 1600 || rh > 1600) { rw /= 3; rh /= 3 }
  if (rw < 120) return { ...fallback, raw }
  return { width: Math.floor(rw), height: Math.floor(rh), raw }
}
async function safe<T>(job: () => Promise<T> | T, fallback: T): Promise<T> {
  try { return await job() } catch { return fallback }
}

type Ctx = {
  surge: any; ip: any; dns: any; platforms: any[]; traffic: any
  group: string; style: string; media: boolean; classic: boolean; tint: boolean
  settings: any; width: number; height: number; setup?: string
}
function header(ctx: Ctx, small = false) {
  return (
    <PanelHeader mode={ctx.surge?.mode} stamp={Date.now()} uptimeSec={ctx.surge?.uptimeSec}
      small={small} showVersion={ctx.settings?.showVersion} showClock={ctx.settings?.showClock}
      setupURL={ctx.setup} />
  )
}
function groupCell(ctx: Ctx, narrow: boolean, inset: number, small = false, radius?: number) {
  const node = String(ctx.surge?.groupSelected || ctx.surge?.node || "--")
    .replace(/^[\u{1F1E6}-\u{1F1FF}]{2}\s*/u, "")
  return <Cell icon="globe" label="测速组" value={node || "--"} color={theme500.green}
    narrow={narrow} inset={inset} small={small} radius={radius} />
}
function latencyCell(ctx: Ctx, narrow: boolean, inset: number, small = false, radius?: number) {
  const ms = Number(ctx.surge?.latency)
  const ok = isFinite(ms) && ms > 0
  const cell = (
    <Cell icon="bolt.fill" label={small ? "测延迟" : "测延迟 ›"}
      value={ok ? `${Math.round(ms)} ms` : "待测速"} color={latencyTint(ok ? ms : null)}
      valueColor={ok ? latencyTint(ms) : theme500.muted}
      narrow={narrow} inset={inset} small={small} radius={radius} />
  )
  return (
    <Button intent={LatencyIntent(undefined)} buttonStyle="plain"
      frame={{ minWidth: 0, maxWidth: "infinity" }}>{cell}</Button>
  )
}
function platformCell(ctx: Ctx, name: string, narrow: boolean, inset: number, radius?: number) {
  const i = siteIndex(name)
  const site: any = SITES[i] ?? { name, icon: "" }
  const { text, color } = platformValue(ctx.platforms?.[i])
  const cell = <Cell platform icon="sparkles" label={site.name} value={text} valueColor={color}
    file={iconPath(site.icon)} narrow={narrow} inset={inset} radius={radius} />
  // 小/中号平台格可点补测（此前静态格，点检测无入口）：AI 类走 AIIntent，流媒体走 MediaIntent
  return (
    <Button intent={i >= 6 ? AIIntent(undefined) : MediaIntent(undefined)} buttonStyle="plain"
      frame={{ minWidth: 0, maxWidth: "infinity" }}>{cell}</Button>
  )
}

// ---------- 小号：两行标题 + 测速组/测延迟 + ChatGPT/YouTube ----------
function SmallView(ctx: Ctx) {
  const tight = ctx.width < 155
  const gap = tight ? 3 : 6, edge = tight ? 6 : 9 // 上下边距=左右，贴边弧与外框平行
  // 内容高：两行标题约 41 + 两行格（32+inset*2）*2 + 间隔 + 上下边距；剩余分给格内边距撑满
  let inset = tight ? (ctx.width < 139 ? 1 : 3) : 5
  const baseH = edge * 2 + 41 + (32 + inset * 2) * 2 + gap * 2
  inset += Math.max(0, Math.min(6, (ctx.height - baseH) / 4))
  const radius = 14 // 小格高约42，半径与格高相称；贴外框大卡才用同心18
  return (
    <VStack spacing={gap} padding={{ horizontal: tight ? 6 : 9, vertical: edge }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
      {header(ctx, true)}
      <HStack spacing={5}>
        {groupCell(ctx, tight, inset, true, radius)}
        {latencyCell(ctx, tight, inset, true, radius)}
      </HStack>
      <HStack spacing={5}>
        {platformCell(ctx, "ChatGPT", tight, inset, radius)}
        {platformCell(ctx, "YouTube", tight, inset, radius)}
      </HStack>
    </VStack>
  )
}

// ---------- 中号：标题 + 五卡 + 四格 + 四平台；style=ip 时半图卡 ----------
function MediumView(ctx: Ctx) {
  const h = ctx.height, narrow = ctx.width < 330
  if (ctx.style === "ip") {
    const ipGap = h >= 153 ? 5 : 2
    const cardH = Math.max(80, Math.min(118, Math.floor(h - 24 - 22 - ipGap)))
    return (
      <VStack spacing={ipGap} padding={{ horizontal: 12, vertical: 12 }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
        {header(ctx)}
        <NetworkCard surge={ctx.surge} ip={ctx.ip} width={ctx.width - 24} height={cardH}
          masked={ctx.settings?.masked} regionOnly={ctx.settings?.regionOnly} />
      </VStack>
    )
  }
  // 上下边距=左右（12/窄屏10），五卡半径18=外框30-12 同心平行；
  // 骨架 24+22+33+64=143，按高度分档 inset/strip/gap，剩余由下方 slack 分摊撑满
  const edge = narrow ? 10 : 12
  let [inset, strip, gap] = h >= 169 ? [3, 2, 3]
    : h >= 162 ? [2, 1, 3] : h >= 156 ? [1, 1, 2]
    : h >= 148 ? [0, 0, 1] : [0, 0, 0]
  // 高于分档基准时剩余高度分给格内边距/统计条，顶格撑满不居中留白
  const baseH = edge * 2 + 22 + (33 + strip * 2) + (32 + inset * 2) * 2 + gap * 3
  let slack = Math.max(0, h - baseH)
  const insetAdd = Math.min(4, slack / 4); inset += insetAdd; slack -= insetAdd * 4
  strip += Math.min(3, slack / 2)
  const radius = 13 // 小格高约36，18太圆成胶囊；五卡贴外框保持同心18
  const down = downloadReading(ctx.surge)
  const downOk = down.ok
  const downloadCell = (
    <Button intent={DownloadIntent(undefined)} buttonStyle="plain"
      frame={{ minWidth: 0, maxWidth: "infinity" }}>
      <Cell icon="arrow.down.circle.fill" label="下载轻测 ›"
        value={downOk ? `${down.value} Mbps` : down.value === "测速失败" ? "测速失败" : "待测速"}
        color={theme500.blue} valueColor={downOk ? theme500.blue : theme500.muted}
        narrow={narrow} inset={inset} radius={radius} />
    </Button>
  )
  const score = typeof ctx.ip?.score === "number" && isFinite(ctx.ip.score) ? ctx.ip.score : null
  const ipCell = (
    <Button intent={IPIntent(undefined)} buttonStyle="plain"
      frame={{ minWidth: 0, maxWidth: "infinity" }}>
      <Cell icon="shield.lefthalf.filled" label="IP 纯净度 ›"
        value={score == null ? (ctx.ip ? "未评分" : "待检测") : String(score)}
        color={theme500.purple} valueColor={purityTint(score)}
        narrow={narrow} inset={inset} radius={radius} />
    </Button>
  )
  return (
    <VStack spacing={gap} padding={{ vertical: edge, horizontal: narrow ? 10 : 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
      {header(ctx)}
      <StatisticsBar surge={ctx.surge} width={ctx.width} vertical={strip} />
      <HStack spacing={narrow ? 4 : ui542.gap}>
        {groupCell(ctx, narrow, inset, false, radius)}
        {latencyCell(ctx, narrow, inset, false, radius)}
        {downloadCell}
        {ipCell}
      </HStack>
      <HStack spacing={narrow ? 4 : ui542.gap}>
        {platformCell(ctx, "ChatGPT", narrow, inset, radius)}
        {platformCell(ctx, "YouTube", narrow, inset, radius)}
        {platformCell(ctx, "Disney+", narrow, inset, radius)}
        {platformCell(ctx, "DeepSeek", narrow, inset, radius)}
      </HStack>
    </VStack>
  )
}

// ---------- 大号 / 竖屏超大号 ----------
// 注意：JSX 组件只收到一个 props 对象，第二参数永远是 undefined。
// v2.0.4 写成 LargeView(ctx, portrait) 导致 portrait 恒为 undefined，
// 竖屏超大号一直渲染大号双平台区分支（诊断 portrait=true 但桌面双区居中）。
function LargeView(props: Ctx & { portrait: boolean }) {
  const ctx: Ctx = props
  const portrait = !!props.portrait
  const { width: w, height: h } = ctx
  const short = h < (portrait ? 555 : 363)
  let rowGap = short ? 4 : h >= (portrait ? 590 : 371) ? 7 : ui542.gap
  const tileGap = short || portrait ? 4 : 5
  let inset = short ? 6 : 8
  let tileY = short || portrait ? 3 : 3.5
  const edge = 12 // 上下边距=左右12，半径18=外框30-12，内卡弧与外框全程平行
  let statsVertical = short ? 4 : portrait && h >= 590 ? 8 : 7
  let networkH = short ? 107 : rowGap === 7 ? 125 : 124
  if (!portrait && ctx.style !== "ip") {
    // 大号撑满实际高度：四边边距统一 12、rowGap6/7 不变，
    // 剩余高度分给地图卡/五卡/平台区，避免上下居中留白（截图 v2.0.5）
    const sectionH = inset * 2 + (short ? 15 : 18) + tileGap * 3 + (24 + tileY * 2) * 3
    const networkBaseH = ctx.style === "info"
      ? (short ? 51 : 54) + rowGap + (32 + (short ? 8 : 12)) : networkH
    const baseH = edge * 2 + 22 + networkBaseH + (33 + statsVertical * 2)
      + sectionH + rowGap * 3
    let slack = h - baseH
    if (slack < 0) {
      // 边距统一到 12 后超高部分依次从地图卡/五卡/平台区吸收，总高仍撑满不溢出
      let deficit = -slack
      const cut = (amount: number, apply: (v: number) => void) => {
        const v = Math.min(amount, deficit); apply(v); deficit -= v
      }
      if (ctx.style !== "info") cut(14, v => { networkH -= v })
      cut(2, v => { statsVertical -= v / 2 })
      cut(2, v => { inset -= v / 2 })
      cut(3, v => { tileY -= v / 6 })
      if (ctx.style !== "info") cut(15, v => { networkH -= v })
      cut(6, v => { rowGap -= v / 3 })
      cut(2, v => { statsVertical -= v / 2 })
      cut(2, v => { inset -= v / 2 })
      slack = 0
    }
    if (ctx.style !== "info") {
      const add = Math.min(14, Math.round(slack * 0.4)); networkH += add; slack -= add
    }
    const statsAdd = Math.min(3, slack / 4); statsVertical += statsAdd; slack -= statsAdd * 2
    const tileAdd = Math.min(2, slack / 6); tileY += tileAdd; slack -= tileAdd * 6
    inset += Math.min(4, slack / 2)
  }
  const top = header(ctx)

  if (ctx.style === "ip") {
    return (
      <IpFocus surge={ctx.surge} ip={ctx.ip} dns={ctx.dns} width={w} height={h}
        short={short} tall={portrait} group={ctx.group} header={top}
        masked={ctx.settings?.masked} regionOnly={ctx.settings?.regionOnly}
        edge={edge} rowGap={rowGap} setupURL={ctx.setup} />
    )
  }

  const network = ctx.style === "info" ? (
    <VStack spacing={rowGap}>
      <OverviewCard ip={ctx.ip} dns={ctx.dns} width={w} short={short}
        masked={ctx.settings?.masked} />
      <SpeedRow surge={ctx.surge} group={ctx.group} short={short} />
    </VStack>
  ) : (
    <NetworkCard surge={ctx.surge} ip={ctx.ip} width={w - 24} height={networkH}
      masked={ctx.settings?.masked} regionOnly={ctx.settings?.regionOnly} />
  )
  const stats = <StatisticsBar surge={ctx.surge} width={w} vertical={statsVertical} portrait={portrait} />
  const section = (start: number) => (
    <PlatformSection start={start} results={ctx.platforms} width={w} tall={portrait}
      short={short} tileGap={tileGap} inset={inset} tileY={tileY} />
  )

  if (!portrait) {
    // 总高预算：正常 356 / 高屏 364 / short 319（标题22+network+五卡+双区平台）
    return (
      <VStack spacing={rowGap} padding={{ horizontal: 12, vertical: edge }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
        {top}
        {network}
        {stats}
        <HStack spacing={rowGap}>{section(0)}{section(6)}</HStack>
      </VStack>
    )
  }

  // 竖屏超大号（v8.3.6）：标题→出口地图卡→五卡→七行节点排行→底部六项品牌图标区（3列2行，默认 AI）
  // 无流媒体区（参数 media 时底部换流媒体，照原包 media 语义）；排行吃满剩余高度，顶格撑满
  const statsH = 33 + statsVertical * 2
  const networkBlockH = ctx.style === "info"
    ? (short ? 51 : 54) + rowGap + (32 + (short ? 8 : 12))
    : networkH
  // AI 区高：内边距 + 标题行（short 15 / 正常 18）+ 间隔 + 2 行格（格高 24+tileY*2）
  // 342x554 预算：边距24+标题22+地图107+五卡41+排行249+AI95+间隔16=554（排行 7 行）
  const aiH = inset * 2 + (short ? 15 : 18) + tileGap * 2 + (24 + tileY * 2) * 2
  const room = Math.max(110,
    h - edge * 2 - 22 - networkBlockH - statsH - aiH - rowGap * 4)
  const range = ctx.settings?.range
  const rangeLabel = typeof range === "string" && range ? range
    : RANGES[Number(range) || 0] ?? RANGES[0]
  return (
    <VStack spacing={rowGap} padding={{ horizontal: 12, vertical: edge }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}>
      {top}
      {network}
      {stats}
      <NodePanel traffic={ctx.traffic} surge={ctx.surge} width={w} room={room}
        classic={ctx.classic} tint={ctx.tint} rangeLabel={rangeLabel}
        includeDirect={ctx.settings?.includeDirect === true} />
      {section(ctx.media ? 0 : 6)}
      <Spacer minLength={0} />
    </VStack>
  )
}

// ---------- 提示 / 未运行 ----------
function HintView(p: { setup?: string }) {
  const setup = p.setup
  return (
    <VStack spacing={9} padding={12} widgetURL={setup}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Text font={12} fontWeight="bold" foregroundStyle={theme500.ink}>Surge Radar v2.5.0</Text>
      <Image systemName="key.fill" font={20} foregroundStyle={theme500.amber} />
      <Text font={15} fontWeight="semibold" foregroundStyle={theme500.ink}>Surge Radar 未配置</Text>
      <Text font={11} foregroundStyle={theme500.muted}>
        长按小组件 → 编辑小组件 → 参数里填 Surge 密钥（http-api 那行 @ 前面的部分）。想换测速组或样式就填「密钥;组名;map」，样式可填 map / info / ip。
      </Text>
    </VStack>
  )
}
function OfflineView(ctx: Ctx) {
  return (
    <VStack spacing={8} padding={{ horizontal: 12, vertical: 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      {header(ctx, ctx.width < 200)}
      <Spacer minLength={0} />
      <Image systemName="wifi.slash" font={22} foregroundStyle={theme500.muted} />
      <Text font={16} fontWeight="semibold" foregroundStyle={theme500.ink}>Surge 未运行</Text>
      <Text font={12} foregroundStyle={theme500.muted}>打开 Surge 后重新检测</Text>
      <Button intent={RefreshIntent(undefined)} buttonStyle="plain">
        <Text font={12} fontWeight="semibold" foregroundStyle={theme500.blue}
          padding={{ horizontal: 12, vertical: 6 }}
          background={<Capsule fill={theme500.soft} />}>↻ 重新检测</Text>
      </Button>
      <Spacer minLength={0} />
    </VStack>
  )
}

// ---------- 入口 ----------
async function main() {
  const params: any = await safe(() => parseParams(), {})
  const settings: any = await safe(() => loadSettings(), {})
  setSkin(settings?.skin)
  setAppearance(settings)
  const family = String(Widget.family)
  const { width, height, raw } = displaySize(family)
  const setup = setupURL()
  const present = async (view: any) => {
    await Widget.present(surface(view), {
      policy: "after",
      date: new Date(Date.now() + 1000 * 60 * 15),
    })
  }
  if (!params?.key) {
    await present(<HintView setup={setup} />)
    return
  }
  const group = params.group || "Global"
  const rawParam = String((Widget as any).parameter ?? "").toLowerCase()
  const style = /\b(map|info|ip)\b/.test(rawParam)
    ? String(params.style || "map").toLowerCase()
    : String(settings?.style || "map").toLowerCase()
  // 原包判定 family==='systemExtraLargePortrait'；真机未命中时按实际尺寸兜底：
  // 高度明显大于大号（≥440）或高宽比 >1.15 即按竖屏超大号（小/中号除外）
  const portrait = family === "systemExtraLargePortrait" || /ExtraLarge/.test(family)
    || (family !== "systemSmall" && family !== "systemMedium"
      && (height >= 440 || height / Math.max(1, width) > 1.15))
  try {
    ;(globalThis as any).Storage?.set("surge-radar-widget-debug-v1",
      `${family} · raw ${raw} · ${width}x${height}pt · portrait=${portrait}`)
  } catch {}
  const large = family === "systemLarge" || portrait
  const media = !!params.media
  const indices = family === "systemSmall"
    ? [siteIndex("ChatGPT"), siteIndex("YouTube")]
    : family === "systemMedium"
      ? (style === "ip" ? [] : ["ChatGPT", "YouTube", "Disney+", "DeepSeek"].map(siteIndex))
      : large && style !== "ip"
          ? (portrait
            ? SITES.map((_: any, i: number) => i).filter((i: number) => params.media ? i < 6 : i >= 6)
            : SITES.map((_: any, i: number) => i))
          : []
  const wanted = indices.filter((i) => i >= 0)
  const [surge, ip, platformList, dns] = await Promise.all([
    safe(() => loadSurge(params.key, group), { ok: false }),
    safe(() => loadIp(), null),
    safe(() => loadPlatforms(wanted), []),
    large ? safe(() => loadDns(), null) : Promise.resolve(null),
  ])
  // loadPlatforms 按传入 indices 顺序返回，归位到 SITES 下标供组件按站取
  const platforms: any[] = []
  ;(Array.isArray(platformList) ? platformList : []).forEach((r: any, k: number) => {
    platforms[typeof r?.index === "number" ? r.index : wanted[k]] = r
  })
  const traffic = portrait && style !== "ip"
    ? await safe(() => trafficRange(settings?.range ?? 0, surge?.ok ? surge : undefined), null)
    : null
  const ctx: Ctx = {
    surge, ip, dns, platforms, traffic,
    group, style, media,
    classic: /\bclassic\b/.test(rawParam) ? true
      : /\bsummary\b/.test(rawParam) ? false : !!settings?.classic,
    tint: !!params.tint,
    settings, width, height, setup,
  }
  const view = !surge?.ok ? <OfflineView {...ctx} />
    : family === "systemSmall" ? <SmallView {...ctx} />
    : family === "systemMedium" ? <MediumView {...ctx} />
    : <LargeView {...ctx} portrait={portrait} />
  await present(view)
}

main()
  .catch(async () => {
    try {
      await Widget.present(surface(
        <VStack spacing={6} padding={12}>
          <Text font={13} fontWeight="bold">Surge Radar v2.5.0</Text>
          <Text font={12} foregroundStyle={theme500.red}>界面提交异常 · 等待刷新</Text>
        </VStack>
      ), { policy: "after", date: new Date(Date.now() + 1000 * 60 * 5) })
    } catch {}
  })
  .finally(() => Script.exit())
