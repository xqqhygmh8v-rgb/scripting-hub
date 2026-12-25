// widget.tsx — A股指数看板 2.3 · 蓝色液态玻璃小组件
// 视觉：内容直接铺在蓝色渐变背景上（无卡片边框），只用细分割线与胶囊控件区分层次；
// 尺寸：用 GeometryReader 读取真实绘制尺寸，所有布局按实际宽高自适应，避免顶部/底部被裁切。
// 交互：↻ 立即刷新 / 周期胶囊切换 5·10·20·30·60 日 / 主指数切换（hero）/ 点按其他指数置顶。
import { HStack, VStack, ZStack, Text, Spacer, Rectangle, RoundedRectangle, Capsule, Circle, Image, Button, Widget, GeometryReader } from "scripting"
import {
  loadModel, loadPrefs, nextRefreshAt, clockText, chartSeries, seriesReturn,
  fmtPrice, fmtSigned, fmtPct, fmtAmount, toneOf,
} from "./data"
import { RefreshQuotesIntent, CyclePeriodIntent, CycleHeroIntent, SetHeroIntent } from "./app_intents"
import {
  THEME, TONE, GLASS_FILL, GLASS_SOFT, GLASS_BLUR_FILL, GLASS_BLUR_SOFT, GLASS_RIM,
  SHADOW_SOFT, HAIRLINE, BackdropFill, Sparkline, PctPill, StatusPill, IconButton,
} from "./ui"

// ---------------------------------------------------------------- 交互按钮

function PeriodButton({ period, compact = false }: { period: number; compact?: boolean }) {
  return <Button intent={CyclePeriodIntent(undefined)} buttonStyle="plain">
    <HStack
      spacing={2}
      padding={{ top: 3, bottom: 3, leading: 6, trailing: 5 }}
      background={{ style: THEME.soft, shape: "capsule" }}
      overlay={<Capsule stroke={{ shapeStyle: GLASS_RIM, strokeStyle: { lineWidth: 1 } }} />}
    >
      <Text font={compact ? 8.5 : 9.5} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle="label">{`${period}日`}</Text>
      <Image systemName="chevron.right" resizable scaleToFit frame={{ width: 5, height: 5 }} foregroundStyle="secondaryLabel" />
    </HStack>
  </Button>
}

function HeroSwitchButton({ size = 18 }: { size?: number }) {
  return <IconButton intent={CycleHeroIntent(undefined)} icon="arrow.left.arrow.right" size={size} iconRatio={0.52} />
}

// ---------------------------------------------------------------- 顶栏

function Header({ model, period, compact = false, showClock = true }: any) {
  return <HStack spacing={compact ? 4 : 6} frame={{ maxWidth: "infinity" }}>
    <Text font={compact ? 10.5 : 13} fontWeight="bold" lineLimit={1} foregroundStyle="label">A股指数</Text>
    <StatusPill model={model} compact={compact} />
    <Spacer minLength={2} />
    {showClock ? <Text font={compact ? 9 : 10} monospacedDigit lineLimit={1} foregroundStyle="secondaryLabel">{clockText(model.updatedAt)}</Text> : null}
    {compact ? null : <PeriodButton period={period} />}
    <IconButton intent={RefreshQuotesIntent(undefined)} icon="arrow.clockwise" size={compact ? 18 : 22} iconRatio={0.48} />
  </HStack>
}

// ---------------------------------------------------------------- 指标

function Stat({ label, value, color }: any) {
  return <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity" }}>
    <Text font={9} lineLimit={1} foregroundStyle="secondaryLabel">{label}</Text>
    <Text font={11.5} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.72} foregroundStyle={color || "label"}>{value}</Text>
  </VStack>
}

function HeroStats({ quote }: any) {
  return <HStack spacing={0} frame={{ maxWidth: "infinity" }}>
    <Stat label="今开" value={quote ? fmtPrice(quote.open) : "--"} />
    <Stat label="最高" value={quote ? fmtPrice(quote.high) : "--"} color={TONE.up.text} />
    <Stat label="最低" value={quote ? fmtPrice(quote.low) : "--"} color={TONE.down.text} />
    <Stat label="成交额" value={quote ? fmtAmount(quote.amount) : "--"} />
  </HStack>
}

// ---------------------------------------------------------------- 列表行（点按置顶为主指数）

function ListRow({ row, period, height }: any) {
  const quote = row.quote
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const pct = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  const chg = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "--"
  const sparkH = Math.max(14, Math.min(26, height - 2))
  return <Button intent={SetHeroIntent({ index: row.index })} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
    <HStack spacing={5} frame={{ height, maxWidth: "infinity" }}>
      <Text font={11.5} fontWeight="semibold" lineLimit={1} minScaleFactor={0.82} foregroundStyle="label" frame={{ width: 54, alignment: "leading" }}>{row.name}</Text>
      {/* v2.9.4：大/极大尺寸迷你折线在名称与价格之间的空白区展开并居中。
          左右文字列收紧定宽，中间用弹性容器（maxWidth infinity + alignment center）
          吃满剩余空白，容器左右等距内边距让折线视觉上居中，不再偏左；
          Sparkline 不传 width 自适应容器宽度（同预览页 v2.9.2 的做法）。
          ListRow 只被 LargeView（大/极大）使用，小/中尺寸走独立视图不受影响。 */}
      <HStack spacing={0} padding={{ leading: 8, trailing: 8 }} frame={{ maxWidth: "infinity", height, alignment: "center" }}>
        <Sparkline values={series} tone={tone} height={sparkH} lineWidth={1.7} dot={false} area={false} />
      </HStack>
      <Text font={11.5} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.78} foregroundStyle="label" frame={{ width: 52, alignment: "trailing" }}>{quote ? fmtPrice(quote.price) : "--"}</Text>
      <Text font={9.5} fontWeight="medium" monospacedDigit lineLimit={1} minScaleFactor={0.8} foregroundStyle={TONE[tone].text} frame={{ width: 38, alignment: "trailing" }}>{chg}</Text>
      <PctPill text={pct} tone={tone} font={9.5} padX={5} padY={1.5} />
    </HStack>
  </Button>
}

// 中号右侧的两行行（上行 名称+涨跌幅，下行 价格+涨跌额），无边框
function MediumRow({ row, height }: any) {
  const quote = row.quote
  const tone = toneOf(quote)
  const pct = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  const price = quote ? fmtPrice(quote.price) : "--"
  const chg = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "--"
  return <Button intent={SetHeroIntent({ index: row.index })} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
    <VStack alignment="leading" spacing={0} padding={{ top: 3, bottom: 3 }} frame={{ height, maxWidth: "infinity", alignment: "leading" }}>
      <HStack spacing={4} frame={{ maxWidth: "infinity" }}>
        <Text font={11.5} fontWeight="semibold" lineLimit={1} minScaleFactor={0.75} foregroundStyle="label">{row.name}</Text>
        <Spacer minLength={2} />
        <PctPill text={pct} tone={tone} font={9.5} padX={5} padY={1.5} />
      </HStack>
      <HStack spacing={4} frame={{ maxWidth: "infinity" }}>
        <Text font={11.5} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.75} foregroundStyle="label">{price}</Text>
        <Spacer minLength={2} />
        <Text font={9.5} fontWeight="medium" monospacedDigit lineLimit={1} minScaleFactor={0.75} foregroundStyle={TONE[tone].text}>{chg}</Text>
      </HStack>
    </VStack>
  </Button>
}

// ---------------------------------------------------------------- 三种尺寸布局（无卡片边框，内容铺满）

function SmallView({ model, hero, period, bw, bh }: any) {
  const quote = hero.quote
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const changeText = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "暂无数据"
  const pctText = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  return <VStack alignment="leading" spacing={0} padding={{ top: 10, bottom: 10, leading: 12, trailing: 12 }} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
    <Header model={model} period={period} compact showClock={false} />
    <Spacer minLength={0} frame={{ height: 3 }} />
    <HStack spacing={4} frame={{ maxWidth: "infinity" }}>
      <Text font={12.5} fontWeight="bold" lineLimit={1} minScaleFactor={0.8} foregroundStyle="label">{hero.name}</Text>
      <HeroSwitchButton size={17} />
      <Spacer minLength={2} />
      <PeriodButton period={period} compact />
    </HStack>
    <Text font={25} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} foregroundStyle="label">{quote ? fmtPrice(quote.price) : "--"}</Text>
    <HStack spacing={5}>
      <Text font={11} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{changeText}</Text>
      <PctPill text={pctText} tone={tone} font={10} padX={5} padY={1.5} />
    </HStack>
    <Spacer minLength={2} frame={{ height: 3 }} />
    <Sparkline values={series} tone={tone} lineWidth={2} baseline dot />
  </VStack>
}

function MediumView({ model, hero, others, period, bw, bh }: any) {
  const quote = hero.quote
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const changeText = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "暂无数据"
  const pctText = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  const bodyH = Math.max(70, bh - 50)
  const heroW = Math.max(120, Math.min(146, bw * 0.42))
  const rowH = (bodyH - 2) / 3
  const rows: any[] = []
  const visible = others.slice(0, 3)
  visible.forEach((row: any, i: number) => {
    rows.push(<MediumRow row={row} height={rowH} />)
    if (i < visible.length - 1) rows.push(<Rectangle fill={HAIRLINE} frame={{ height: 1, maxWidth: "infinity" }} />)
  })
  return <VStack alignment="leading" spacing={0} padding={{ top: 10, bottom: 10, leading: 12, trailing: 12 }} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
    <Header model={model} period={period} />
    <Spacer minLength={0} frame={{ height: 4 }} />
    <HStack spacing={10} frame={{ maxWidth: "infinity", height: bodyH, alignment: "topLeading" }}>
      <VStack alignment="leading" spacing={0} frame={{ width: heroW, height: bodyH, alignment: "topLeading" }}>
        <HStack spacing={4}>
          <Text font={12.5} fontWeight="bold" lineLimit={1} minScaleFactor={0.8} foregroundStyle="label">{hero.name}</Text>
          <HeroSwitchButton size={18} />
        </HStack>
        <Text font={24} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} foregroundStyle="label">{quote ? fmtPrice(quote.price) : "--"}</Text>
        <HStack spacing={5}>
          <Text font={10.5} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{changeText}</Text>
          <PctPill text={pctText} tone={tone} font={9.5} padX={5} padY={1.5} />
        </HStack>
        <Spacer minLength={2} frame={{ height: 4 }} />
        <Sparkline values={series} tone={tone} lineWidth={1.9} baseline dot />
      </VStack>
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", height: bodyH }}>
        {rows}
      </VStack>
    </HStack>
  </VStack>
}

function LargeView({ model, hero, others, period, bw, bh }: any) {
  const quote = hero.quote
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const ret = seriesReturn(series)
  const retTone = ret === null ? "flat" : ret > 0 ? "up" : ret < 0 ? "down" : "flat"
  const changeText = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "暂无数据"
  const pctText = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  const rowH = bh > 430 ? 30 : 22
  const visible = others.slice(0, 5)
  const rows: any[] = []
  visible.forEach((row: any, i: number) => {
    rows.push(<ListRow row={row} period={period} height={rowH} />)
    if (i < visible.length - 1) rows.push(<Rectangle fill={HAIRLINE} frame={{ height: 1, maxWidth: "infinity" }} />)
  })
  const layoutH = Math.max(140, bh - 12)
  return <VStack alignment="leading" spacing={0} padding={{ top: 12, bottom: 10, leading: 14, trailing: 14 }} frame={{ maxWidth: "infinity", height: layoutH, alignment: "topLeading" }}>
    <Header model={model} period={period} />
    <Spacer minLength={0} frame={{ height: 6 }} />
    <HStack spacing={5} frame={{ maxWidth: "infinity" }}>
      <Text font={15} fontWeight="bold" lineLimit={1} minScaleFactor={0.8} foregroundStyle="label">{hero.name}</Text>
      <HeroSwitchButton size={20} />
      <Spacer minLength={2} />
      {ret !== null
        ? <Text font={11} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[retTone as "up" | "down" | "flat"].text}>{`近${period}日 ${fmtPct(ret)}`}</Text>
        : null}
    </HStack>
    <Spacer minLength={0} frame={{ height: 2 }} />
    <Text font={30} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} foregroundStyle="label">{quote ? fmtPrice(quote.price) : "--"}</Text>
    <HStack spacing={6}>
      <Text font={12} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{changeText}</Text>
      <PctPill text={pctText} tone={tone} font={11} padX={6} padY={2} />
    </HStack>
    <Spacer minLength={2} frame={{ height: 4 }} />
    <Sparkline values={series} tone={tone} lineWidth={2.2} baseline dot />
    <Spacer minLength={0} frame={{ height: 6 }} />
    <HeroStats quote={quote} />
    <Spacer minLength={0} frame={{ height: 8 }} />
    <Rectangle fill={HAIRLINE} frame={{ height: 1, maxWidth: "infinity" }} />
    {rows}
  </VStack>
}

function Dashboard({ model, heroIndex, period, bw, bh, small, medium }: any) {
  const hero = model.rows[heroIndex] || model.rows[0]
  const others = model.rows.filter((r: any) => r.index !== hero.index)
  let content: any
  if (small) content = <SmallView model={model} hero={hero} period={period} bw={bw} bh={bh} />
  else if (medium) content = <MediumView model={model} hero={hero} others={others} period={period} bw={bw} bh={bh} />
  else content = <LargeView model={model} hero={hero} others={others} period={period} bw={bw} bh={bh} />
  return <VStack
    spacing={0}
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    widgetBackground={{ light: "#EAF4FF", dark: "#0A1B3A" }}
    foregroundStyle="label"
  >
    {/* 背景挂在 background 上，不参与布局测量；BackdropFill 用 GeometryReader 铺满真实区域 */}
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}
      background={THEME.systemBackdrop ? undefined : { content: <BackdropFill />, alignment: "topLeading" }}
    >
      {content}
    </VStack>
  </VStack>
}

// ---------------------------------------------------------------- 锁屏 / 待机小组件

function AccessoryRect({ model }: any) {
  const rows = model.rows.slice(0, 3)
  return <VStack alignment="leading" spacing={1}>
    {rows.map((row: any, i: number) => {
      const q = row.quote
      const tone = toneOf(q)
      const pct = q ? (q.isPreviousClose ? "0.00%" : fmtPct(q.changePct)) : "--"
      const lead = i === 0
      return <HStack spacing={4} frame={{ maxWidth: "infinity" }}>
        <Text font={lead ? 12 : 10} fontWeight={lead ? "bold" : "semibold"} lineLimit={1}>{row.short}</Text>
        {lead && q ? <Text font={11} fontWeight="semibold" monospacedDigit lineLimit={1}>{fmtPrice(q.price)}</Text> : null}
        <Spacer minLength={2} />
        <Text font={lead ? 12 : 10} fontWeight="bold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{pct}</Text>
      </HStack>
    })}
  </VStack>
}

function AccessoryCirc({ model }: any) {
  const row = model.rows[0]
  const q = row.quote
  const tone = toneOf(q)
  const pct = q ? (q.isPreviousClose ? "0.00%" : fmtPct(q.changePct)) : "--"
  return <VStack spacing={0}>
    <Text font={9} lineLimit={1} foregroundStyle="secondaryLabel">上证</Text>
    <Text font={14} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} foregroundStyle={TONE[tone].text}>{pct}</Text>
    <Text font={8} monospacedDigit lineLimit={1} minScaleFactor={0.6} foregroundStyle="secondaryLabel">{q ? fmtPrice(q.price) : "--"}</Text>
  </VStack>
}

// ---------------------------------------------------------------- 入口

async function main() {
  const family = String(Widget.family)
  const size = Widget.displaySize || { width: 0, height: 0 }
  const fbW = size.width || (family === "systemSmall" ? 155 : 329)
  const fbH = size.height || (family === "systemSmall" ? 155 : family === "systemMedium" ? 155 : 345)
  const [model, prefs] = await Promise.all([loadModel(), loadPrefs()])

  const systemBackdrop = !!(Widget.isBlurMode || Widget.isTransparentMode || Widget.isTransparentBackground)
  THEME.systemBackdrop = systemBackdrop
  THEME.fill = systemBackdrop ? GLASS_BLUR_FILL : GLASS_FILL
  THEME.soft = systemBackdrop ? GLASS_BLUR_SOFT : GLASS_SOFT

  let node: any
  if (family === "accessoryRectangular") node = <AccessoryRect model={model} />
  else if (family === "accessoryCircular") node = <AccessoryCirc model={model} />
  else {
    // 用 GeometryReader 拿真实绘制尺寸做布局，不依赖 displaySize（预览与真机的尺寸可能与它不一致）
    node = <GeometryReader>
      {(proxy: any) => {
        const s = proxy && proxy.size ? proxy.size : null
        const bw = s && s.width > 0 ? s.width : fbW
        const bh = s && s.height > 0 ? s.height : fbH
        return <Dashboard model={model} heroIndex={prefs.hero} period={prefs.period} bw={bw} bh={bh} small={family === "systemSmall"} medium={family === "systemMedium"} />
      }}
    </GeometryReader>
  }

  const next = nextRefreshAt(Date.now(), model.market)
  Widget.present(node, { policy: "after", date: new Date(next) })
}

void main()
