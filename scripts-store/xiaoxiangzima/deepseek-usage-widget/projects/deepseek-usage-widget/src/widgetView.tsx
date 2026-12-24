/**
 * DeepSeek 鲸鱼小站 — 桌面 / 锁屏小组件纯展示视图（v1.1 鲸鱼娘主题版）。
 * - 视觉优先级：Token 使用量（大字号主卡）> 余额还能用多久（续航主视觉）> 账户余额与模型 Token 排行。
 * - 鲸鱼娘元素：原创内嵌蓝白鲸鱼娘头像 / 立绘（UIImage Base64 离线解码）+ 气泡文案 + 内联 SVG 兜底。
 * - 不使用 hooks，不发起网络请求；interactive=false（App 内预览）时整棵树零 Link / 零 Button。
 * - 支持五种背景风格：时段焕彩（晨/午/暮/夜）/ 跟随系统 / 晨雾蓝白 / 蜜桃暖白 / 深海蓝黑。
 * - 在系统透明、模糊与图片模拟透明小组件中保持外层透明，并用半透明磨砂内层托底，避免壁纸杂色干扰文字。
 */

import {
  Button,
  HStack,
  Image,
  Link,
  Spacer,
  SVG,
  Text,
  VStack,
  Widget,
  ZStack,
} from "scripting"
import type { Color, CommonViewProps, DynamicShapeStyle, Shape, ShapeStyle, VirtualNode } from "scripting"
import {
  clampRatio,
  formatCircleNumber,
  formatCurrencyAmount,
  formatHHMM,
  formatIntGrouped,
  formatMoneyNumber,
  formatRunwayShort,
  formatTokenSmart,
  runwayBasisShort,
  runwayProgressRatio,
  whaleBubbleText,
  type DeepSeekSummary,
} from "./model"
import { WHALE_FALLBACK_SVG, getWhaleImage, type WhaleVariant } from "./whaleArt"
import { isWidgetBgTheme, type WidgetBgTheme } from "./store"

type IntentProp = Parameters<typeof Button>[0]["intent"]
type PaletteStyle = ShapeStyle | DynamicShapeStyle
type LocalChildren = VirtualNode | Array<VirtualNode | null | undefined> | null

export interface DeepSeekWidgetProps {
  family: string
  summary: DeepSeekSummary | null
  error?: string
  authIssue?: "webToken" | "apiKey" | null
  fromCache?: boolean
  showTopModels?: boolean
  showWalletBar?: boolean
  width?: number
  height?: number
  openUrl: string
  refreshIntent?: IntentProp
  interactive?: boolean
  /** 背景风格：时段焕彩（默认）/ 跟随系统 / 晨雾蓝白 / 蜜桃暖白 / 深海蓝黑 */
  bgTheme?: WidgetBgTheme
}

const BRAND: Color = "#4D6BFE"
const RED: Color = "#E04438"

export type BackdropKind = "none" | "transparent" | "blur" | "simulated"
export type DayPhase = "morning" | "noon" | "dusk" | "night"

interface ThemeColors {
  text: ShapeStyle
  sub: ShapeStyle
  faint: ShapeStyle
  card: ShapeStyle
  tokenCard: ShapeStyle
  banner: ShapeStyle
  bubble: ShapeStyle
  track: ShapeStyle
  accentText: ShapeStyle
  purpleText: ShapeStyle
  barPrimary: ShapeStyle
  warnText: ShapeStyle
}

type WidgetPalette = { [K in keyof ThemeColors]: PaletteStyle }

export interface WidgetTheme {
  palette: WidgetPalette
  backdrop: BackdropKind
  /** 普通小组件外框背景（widgetBackground / App 内预览 background） */
  widgetBg: ShapeStyle | DynamicShapeStyle
  /** 透明 / 模糊 / 模拟透明模式下内层半透明磨砂托底色 */
  surfaceBg: ShapeStyle | DynamicShapeStyle | null
}

/** 将固定风格同时钉在浅色与深色分支上，避免用户手动选定浅色卡后被系统深色模式反转文字 */
function pin(v: ShapeStyle): DynamicShapeStyle {
  return { light: v, dark: v }
}

function linearBg(c1: Color, c2: Color): ShapeStyle {
  return {
    gradient: [
      { color: c1, location: 0 },
      { color: c2, location: 1 },
    ],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 1, y: 1 },
  }
}

function pinPalette(c: ThemeColors): WidgetPalette {
  const out: { [K in keyof ThemeColors]: DynamicShapeStyle } = {
    text: pin(c.text),
    sub: pin(c.sub),
    faint: pin(c.faint),
    card: pin(c.card),
    tokenCard: pin(c.tokenCard),
    banner: pin(c.banner),
    bubble: pin(c.bubble),
    track: pin(c.track),
    accentText: pin(c.accentText),
    purpleText: pin(c.purpleText),
    barPrimary: pin(c.barPrimary),
    warnText: pin(c.warnText),
  }
  return out
}

const LIGHT_COLORS: ThemeColors = {
  text: "#1B2A52",
  sub: "#4B5E85",
  faint: "#5F739B",
  card: "rgba(255,255,255,0.90)",
  tokenCard: "#E3F0FE",
  banner: "#DFF0FD",
  bubble: "rgba(255,255,255,0.95)",
  track: "rgba(63,94,168,0.14)",
  accentText: "#2B4EC9",
  purpleText: "#5B4FE0",
  barPrimary: BRAND,
  warnText: "#B95F00",
}

const WARM_COLORS: ThemeColors = {
  text: "#3F2440",
  sub: "#7C5773",
  faint: "#926C89",
  card: "rgba(255,255,255,0.90)",
  tokenCard: "#FFE6EE",
  banner: "#FFDFEA",
  bubble: "rgba(255,255,255,0.95)",
  track: "rgba(214,84,124,0.16)",
  accentText: "#C9336B",
  purpleText: "#8A45C9",
  barPrimary: "#E04E7C",
  warnText: "#B45300",
}

const DUSK_COLORS: ThemeColors = {
  text: "#352643",
  sub: "#70566E",
  faint: "#8C6F89",
  card: "rgba(255,255,255,0.88)",
  tokenCard: "#FFE7D5",
  banner: "#FFE2CC",
  bubble: "rgba(255,255,255,0.94)",
  track: "rgba(214,112,56,0.18)",
  accentText: "#BE4F18",
  purpleText: "#8648C8",
  barPrimary: "#E87535",
  warnText: "#B04300",
}

const DARK_COLORS: ThemeColors = {
  text: "#F3F6FF",
  sub: "#B8C7E8",
  faint: "#93A7D2",
  card: "rgba(255,255,255,0.09)",
  tokenCard: "rgba(92,136,240,0.24)",
  banner: "rgba(80,124,230,0.20)",
  bubble: "rgba(255,255,255,0.14)",
  track: "rgba(255,255,255,0.16)",
  accentText: "#A8D0FF",
  purpleText: "#C2BDFF",
  barPrimary: "#7FA6FF",
  warnText: "#FFB84D",
}

const GRAD_LIGHT = linearBg("#E2F1FF", "#F6FAFF")
const GRAD_NOON = linearBg("#EAF4FF", "#F9FCFF")
const GRAD_WARM = linearBg("#FFE3EC", "#FFF6F0")
const GRAD_DUSK = linearBg("#FFE0C7", "#FFF3E6")
const GRAD_DARK = linearBg("#0B152B", "#182C58")

function getBackdropKind(): BackdropKind {
  try {
    if (typeof Widget === "undefined") return "none"
    if (Widget.isTransparentMode === true) return "transparent"
    if (Widget.isBlurMode === true) return "blur"
    if (Widget.isTransparentBackground === true) return "simulated"
    return "none"
  } catch {
    return "none"
  }
}

/** 06:00–10:59 清晨冰蓝；11:00–16:59 白昼云白；17:00–19:59 落日蜜桃杏；20:00–05:59 深海夜蓝 */
export function resolveDayPhase(date: Date = new Date()): DayPhase {
  const h = date.getHours()
  if (h >= 6 && h < 11) return "morning"
  if (h >= 11 && h < 17) return "noon"
  if (h >= 17 && h < 20) return "dusk"
  return "night"
}

export function describeBgTheme(theme: WidgetBgTheme, now: Date = new Date()): string {
  switch (theme) {
    case "day": {
      const phase = resolveDayPhase(now)
      if (phase === "morning") return "时段焕彩 · 当前清晨冰蓝（06:00–11:00）"
      if (phase === "noon") return "时段焕彩 · 当前白昼云白（11:00–17:00）"
      if (phase === "dusk") return "时段焕彩 · 当前落日蜜桃杏（17:00–20:00）"
      return "时段焕彩 · 当前深海夜蓝（20:00–06:00）"
    }
    case "auto":
      return "跟随系统深浅色；模糊 / 透明小组件下自动加磨砂托底"
    case "light":
      return "固定晨雾蓝白浅色卡，与浅色桌面小组件统一"
    case "warm":
      return "固定蜜桃暖白浅粉卡，适配粉色系壁纸"
    case "dark":
      return "固定深海蓝黑渐变卡，呼应深色小组件"
    default:
      return ""
  }
}

export function buildTheme(bgTheme: WidgetBgTheme = "day", opts?: { backdrop?: BackdropKind; now?: Date }): WidgetTheme {
  const backdrop = opts?.backdrop ?? getBackdropKind()
  const key: WidgetBgTheme = isWidgetBgTheme(bgTheme) ? bgTheme : "day"

  if (key === "auto") {
    const autoPal: WidgetPalette = {
      text: { light: LIGHT_COLORS.text, dark: DARK_COLORS.text },
      sub: { light: LIGHT_COLORS.sub, dark: DARK_COLORS.sub },
      faint: { light: LIGHT_COLORS.faint, dark: DARK_COLORS.faint },
      card: { light: LIGHT_COLORS.card, dark: DARK_COLORS.card },
      tokenCard: { light: LIGHT_COLORS.tokenCard, dark: DARK_COLORS.tokenCard },
      banner: { light: LIGHT_COLORS.banner, dark: DARK_COLORS.banner },
      bubble: { light: LIGHT_COLORS.bubble, dark: DARK_COLORS.bubble },
      track: { light: LIGHT_COLORS.track, dark: DARK_COLORS.track },
      accentText: { light: LIGHT_COLORS.accentText, dark: DARK_COLORS.accentText },
      purpleText: { light: LIGHT_COLORS.purpleText, dark: DARK_COLORS.purpleText },
      barPrimary: { light: BRAND, dark: "#7FA6FF" },
      warnText: { light: LIGHT_COLORS.warnText, dark: DARK_COLORS.warnText },
    }
    if (backdrop !== "none") {
      return {
        backdrop,
        widgetBg: GRAD_LIGHT,
        surfaceBg: { light: "rgba(236,244,255,0.86)", dark: "rgba(15,26,52,0.82)" },
        palette: {
          ...autoPal,
          card: { light: "rgba(255,255,255,0.92)", dark: "rgba(255,255,255,0.11)" },
          tokenCard: { light: "rgba(221,235,254,0.92)", dark: "rgba(92,136,240,0.28)" },
          banner: { light: "rgba(216,234,253,0.94)", dark: "rgba(80,124,230,0.24)" },
          bubble: { light: "rgba(255,255,255,0.96)", dark: "rgba(255,255,255,0.15)" },
        },
      }
    }
    return {
      backdrop,
      widgetBg: { light: GRAD_LIGHT, dark: GRAD_DARK },
      surfaceBg: null,
      palette: autoPal,
    }
  }

  let base = LIGHT_COLORS
  let grad: ShapeStyle = GRAD_LIGHT
  let surface: ShapeStyle = "rgba(236,244,255,0.86)"
  let bdCard: ShapeStyle = "rgba(255,255,255,0.92)"
  let bdToken: ShapeStyle = "rgba(221,235,254,0.92)"
  let bdBanner: ShapeStyle = "rgba(216,234,253,0.94)"
  let isDarkTheme = false

  if (key === "warm") {
    base = WARM_COLORS
    grad = GRAD_WARM
    surface = "rgba(255,232,240,0.86)"
    bdToken = "rgba(255,222,234,0.92)"
    bdBanner = "rgba(255,216,231,0.94)"
  } else if (key === "dark") {
    base = DARK_COLORS
    grad = GRAD_DARK
    surface = "rgba(15,26,52,0.82)"
    bdCard = "rgba(255,255,255,0.11)"
    bdToken = "rgba(92,136,240,0.28)"
    bdBanner = "rgba(80,124,230,0.24)"
    isDarkTheme = true
  } else if (key === "day") {
    const phase = resolveDayPhase(opts?.now ?? new Date())
    if (phase === "dusk") {
      base = DUSK_COLORS
      grad = GRAD_DUSK
      surface = "rgba(255,235,222,0.86)"
      bdToken = "rgba(255,224,204,0.92)"
      bdBanner = "rgba(255,218,196,0.94)"
    } else if (phase === "night") {
      base = DARK_COLORS
      grad = GRAD_DARK
      surface = "rgba(15,26,52,0.82)"
      bdCard = "rgba(255,255,255,0.11)"
      bdToken = "rgba(92,136,240,0.28)"
      bdBanner = "rgba(80,124,230,0.24)"
      isDarkTheme = true
    } else if (phase === "noon") {
      grad = GRAD_NOON
    }
  }

  const pal = pinPalette(base)
  if (backdrop !== "none") {
    return {
      backdrop,
      widgetBg: grad,
      surfaceBg: pin(surface),
      palette: {
        ...pal,
        card: pin(bdCard),
        tokenCard: pin(bdToken),
        banner: pin(bdBanner),
        bubble: isDarkTheme ? pin("rgba(255,255,255,0.15)") : pin("rgba(255,255,255,0.96)"),
      },
    }
  }

  return {
    backdrop,
    widgetBg: grad,
    surfaceBg: null,
    palette: pal,
  }
}

function cardBg(style: PaletteStyle, radius = 12): { style: PaletteStyle; shape: Shape } {
  return { style, shape: { type: "rect", cornerRadius: radius, style: "continuous" } }
}

function Shell(props: {
  children?: LocalChildren
  /** 不要把这个 prop 命名为 padding：Scripting 会把名为 padding 的自定义组件 prop 当视图修饰符再套一层，导致背景被内缩 */
  pad?: CommonViewProps["padding"]
  spacing?: number
  theme: WidgetTheme
  inPreview?: boolean
}) {
  const t = props.theme
  if (t.backdrop !== "none") {
    // 官方规则：透明 / 模糊 / 图片模拟透明小组件的外层保持完全透明，让系统底层正常绘制；
    // 内部垫一张半透明磨砂圆角卡托住全部内容，文字不再直接压在杂色壁纸上。
    // 外层 padding=0、内层 padding=原值，保证内部可用宽度与普通模式完全一致。
    return (
      <VStack spacing={0} padding={0} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
        <VStack
          spacing={props.spacing ?? 0}
          padding={props.pad ?? 12}
          frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}
          background={cardBg(t.surfaceBg ?? t.widgetBg, 24)}
        >
          {props.children}
        </VStack>
      </VStack>
    )
  }
  // 注意：带 padding 的视图上直接挂 widgetBackground 时，Scripting 会把背景画在 padding 内，
  // 导致背景四周留白、没有铺满组件。改成无 padding 的外层 ZStack 承载背景，padding 放到内层。
  return (
    <ZStack
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      {...(props.inPreview ? { background: t.widgetBg } : { widgetBackground: t.widgetBg })}
    >
      <VStack
        spacing={props.spacing ?? 0}
        padding={props.pad ?? 12}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}
      >
        {props.children}
      </VStack>
    </ZStack>
  )
}

function MaybeLink(props: { interactive: boolean; url: string; children: VirtualNode; flex?: boolean }) {
  if (!props.interactive) return <>{props.children}</>
  return (
    <Link
      url={props.url}
      buttonStyle="plain"
      frame={props.flex ? { maxWidth: "infinity", maxHeight: "infinity", alignment: "center" } : undefined}
    >
      {props.children}
    </Link>
  )
}

function RefreshIconView(props: { intent?: IntentProp; url: string; interactive: boolean; size?: number; color: PaletteStyle }) {
  const sz = props.size ?? 13
  const icon = (
    <Image
      systemName="arrow.clockwise"
      resizable
      scaleToFit
      frame={{ width: sz, height: sz }}
      foregroundStyle={props.color}
    />
  )
  if (!props.interactive) return icon
  if (props.intent) {
    return (
      <Button intent={props.intent} buttonStyle="plain" padding={3}>
        {icon}
      </Button>
    )
  }
  return (
    <Link url={props.url} buttonStyle="plain">
      {icon}
    </Link>
  )
}

/** 鲸鱼娘插画组件：优先 UIImage（Base64 内嵌离线），失败回退内联 SVG 矢量鲸鱼娘 */
export function WhaleArt(props: { variant: WhaleVariant; size: number }) {
  const img = getWhaleImage(props.variant)
  if (img) {
    return (
      <Image
        image={img}
        resizable
        scaleToFit
        renderingMode="original"
        interpolation="high"
        frame={{ width: props.size, height: props.size }}
      />
    )
  }
  return (
    <SVG
      code={WHALE_FALLBACK_SVG}
      resizable
      renderingMode="original"
      frame={{ width: props.size, height: props.size }}
    />
  )
}

function Bar(props: { ratio: number; width: number; height: number; fill: PaletteStyle; track: PaletteStyle }) {
  const w = Math.max(12, Math.floor(props.width))
  const h = Math.max(2, props.height)
  const fw = Math.round(w * clampRatio(props.ratio, 0, 1))
  return (
    <HStack
      spacing={0}
      frame={{ width: w, height: h, alignment: "leading" }}
      background={{ style: props.track, shape: "capsule" }}
    >
      {fw > 0 ? (
        <HStack spacing={0} frame={{ width: fw, height: h }} background={{ style: props.fill, shape: "capsule" }} />
      ) : null}
    </HStack>
  )
}

function HeaderBar(props: DeepSeekWidgetProps & { subtitle?: string; theme: WidgetTheme }) {
  const p = props.theme.palette
  const interactive = props.interactive !== false
  const badge: { text: string; color: PaletteStyle } | null = props.authIssue === "webToken"
    ? { text: "令牌过期", color: p.warnText }
    : props.authIssue === "apiKey"
      ? { text: "Key失效", color: RED }
      : props.fromCache
        ? { text: "快照", color: p.warnText }
        : null

  return (
    <HStack spacing={5} alignment="center" frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font={12} bold foregroundStyle={p.text} lineLimit={1}>DeepSeek</Text>
      {props.subtitle ? (
        <Text font={10} foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.85}>{props.subtitle}</Text>
      ) : null}
      {badge ? (
        <Text font={8} bold foregroundStyle={badge.color} lineLimit={1}>{badge.text}</Text>
      ) : null}
      <Spacer />
      <RefreshIconView intent={props.refreshIntent} url={props.openUrl} interactive={interactive} size={13} color={p.sub} />
    </HStack>
  )
}

function GuideCard(props: { openUrl: string; interactive: boolean; family?: string; bgTheme?: WidgetBgTheme }) {
  const theme = buildTheme(props.bgTheme ?? "day")
  const p = theme.palette
  const large = props.family === "systemLarge"
  const medium = props.family === "systemMedium"
  const inner = (
    <VStack alignment="center" spacing={large ? 8 : 5} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
      <WhaleArt variant="mascot" size={large ? 92 : medium ? 62 : 52} />
      <Text font={large ? 15 : 12} bold foregroundStyle={p.text} lineLimit={1}>DeepSeek 鲸鱼小站</Text>
      <Text font={10} foregroundStyle={p.sub} multilineTextAlignment="center" lineLimit={2} minScaleFactor={0.85}>
        {large || medium ? "点按卡片一键网页登录，查看 Token 使用量与余额还能用多久" : "点我绑定令牌"}
      </Text>
    </VStack>
  )
  return (
    <Shell pad={12} theme={theme} inPreview={!props.interactive}>
      <MaybeLink interactive={props.interactive} url={props.openUrl} flex>
        {inner}
      </MaybeLink>
    </Shell>
  )
}

// ============================================================================
// 小号：Token 主卡 + 余额与续航双行 + 右上角鲸鱼娘头像
// ============================================================================
function SmallWidget(props: DeepSeekWidgetProps) {
  const theme = buildTheme(props.bgTheme ?? "day")
  const p = theme.palette
  const s = props.summary
  if (!s) return <GuideCard openUrl={props.openUrl} interactive={props.interactive !== false} family="systemSmall" bgTheme={props.bgTheme} />

  const interactive = props.interactive !== false
  const height = props.height ?? 158
  const compact = height < 150
  const runwayDays = s.runwayDays ?? null
  const isBalanceOnly = s.usageScope !== "platform"

  const body = (
    <VStack alignment="leading" spacing={compact ? 3 : 4} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
      <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Text font={11} bold foregroundStyle={p.text} lineLimit={1}>DeepSeek</Text>
        {props.fromCache || props.authIssue ? (
          <Text font={8} bold foregroundStyle={p.warnText} lineLimit={1}>快照</Text>
        ) : null}
        <Spacer />
        <WhaleArt variant="avatar" size={compact ? 22 : 25} />
      </HStack>

      <VStack
        alignment="leading"
        spacing={1}
        padding={{ horizontal: 9, vertical: compact ? 5 : 7 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background={cardBg(p.tokenCard, 13)}
      >
        <HStack alignment="center" frame={{ maxWidth: "infinity" }}>
          <Text font={9} bold foregroundStyle={p.sub} lineLimit={1}>今日 Token</Text>
          <Spacer />
          {!isBalanceOnly ? (
            <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.8}>
              {formatCurrencyAmount(s.todayCost ?? null, s.currency)}
            </Text>
          ) : null}
        </HStack>
        <Text
          font={compact ? 20 : 23}
          bold
          monospacedDigit
          foregroundStyle={isBalanceOnly ? p.faint : p.accentText}
          lineLimit={1}
          minScaleFactor={0.62}
        >
          {isBalanceOnly ? "--" : formatTokenSmart(s.todayTokens ?? null)}
        </Text>
        <Text font={10} bold foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.78}>
          {isBalanceOnly ? "绑令牌看 Token 用量" : `本月 ${formatTokenSmart(s.monthTokens ?? null)}`}
        </Text>
      </VStack>

      <VStack alignment="leading" spacing={1}>
        <HStack alignment="firstTextBaseline" spacing={4} frame={{ maxWidth: "infinity" }}>
          <Text font={9} foregroundStyle={p.sub} lineLimit={1}>余额</Text>
          <Text font={15} bold monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
            {formatCurrencyAmount(s.totalBalance, s.currency)}
          </Text>
        </HStack>
        <Text
          font={11}
          bold
          foregroundStyle={runwayDays != null && runwayDays > 0 && runwayDays < 3 ? p.warnText : p.accentText}
          lineLimit={1}
          minScaleFactor={0.8}
        >
          {`还能用 ${formatRunwayShort(runwayDays)}`}
        </Text>
      </VStack>
    </VStack>
  )

  return (
    <Shell pad={compact ? 10 : 11} theme={theme} inPreview={!interactive}>
      {interactive ? (
        <Link url={props.openUrl} buttonStyle="plain" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {body}
        </Link>
      ) : (
        body
      )}
    </Shell>
  )
}

// ============================================================================
// 中号：左列余额+续航（含鲸鱼娘头像） / 右列 Token 使用量主卡
// ============================================================================
function MediumWidget(props: DeepSeekWidgetProps) {
  const theme = buildTheme(props.bgTheme ?? "day")
  const p = theme.palette
  const s = props.summary
  if (!s) return <GuideCard openUrl={props.openUrl} interactive={props.interactive !== false} family="systemMedium" bgTheme={props.bgTheme} />

  const interactive = props.interactive !== false
  const innerW = (props.width ?? 338) - 22
  const leftW = Math.round(innerW * 0.41)
  const isBalanceOnly = s.usageScope !== "platform"
  const runwayDays = s.runwayDays ?? null
  const monthRate = s.monthCacheHitRate ?? null

  const body = (
    <HStack spacing={9} alignment="center" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <VStack alignment="leading" spacing={4} frame={{ width: leftW, alignment: "leading" }}>
        <HStack spacing={5} alignment="center" frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <WhaleArt variant="avatar" size={32} />
          <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={9} foregroundStyle={p.sub} lineLimit={1}>可用余额</Text>
            <Text font={17} bold monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.58}>
              {formatCurrencyAmount(s.totalBalance, s.currency)}
            </Text>
          </VStack>
        </HStack>

        <VStack
          alignment="leading"
          spacing={2}
          padding={{ horizontal: 8, vertical: 6 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={cardBg(p.tokenCard, 11)}
        >
          <Text font={8} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.85}>
            {`还能用 · ${runwayBasisShort(s.runwayBasis)}`}
          </Text>
          <Text
            font={16}
            bold
            monospacedDigit
            foregroundStyle={runwayDays != null && runwayDays > 0 && runwayDays < 3 ? p.warnText : p.accentText}
            lineLimit={1}
            minScaleFactor={0.78}
          >
            {formatRunwayShort(runwayDays)}
          </Text>
        </VStack>

        <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.85}>
          {s.dailyCostBurn != null
            ? `日均 ${formatCurrencyAmount(s.dailyCostBurn, s.currency)}`
            : isBalanceOnly ? "API Key 纯余额" : `累计消费 ${formatMoneyNumber(s.totalCost ?? null)}`}
        </Text>
      </VStack>

      <VStack
        alignment="leading"
        spacing={4}
        padding={{ horizontal: 10, vertical: 9 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background={cardBg(p.card, 14)}
      >
        <HStack alignment="center" frame={{ maxWidth: "infinity" }}>
          <Text font={10} bold foregroundStyle={p.sub} lineLimit={1}>Token 使用量</Text>
          <Spacer />
          {!isBalanceOnly && monthRate != null ? (
            <Text font={8} bold foregroundStyle={p.accentText} lineLimit={1}>
              {`命中${Math.round(monthRate * 100)}%`}
            </Text>
          ) : null}
        </HStack>

        {isBalanceOnly ? (
          <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={24} bold monospacedDigit foregroundStyle={p.faint} lineLimit={1}>--</Text>
            <Text font={10} bold foregroundStyle={p.accentText} lineLimit={1}>配网页令牌显示 Token</Text>
            <Text font={9} foregroundStyle={p.faint} lineLimit={1}>今日/本月 Token 与消耗</Text>
          </VStack>
        ) : (
          <>
            <HStack alignment="firstTextBaseline" spacing={5} frame={{ maxWidth: "infinity" }}>
              <Text font={9} foregroundStyle={p.faint}>今日</Text>
              <Text font={22} bold monospacedDigit foregroundStyle={p.accentText} lineLimit={1} minScaleFactor={0.62}>
                {formatTokenSmart(s.todayTokens ?? null)}
              </Text>
            </HStack>
            <HStack alignment="firstTextBaseline" spacing={5} frame={{ maxWidth: "infinity" }}>
              <Text font={9} foregroundStyle={p.faint}>本月</Text>
              <Text font={16} bold monospacedDigit foregroundStyle={p.purpleText} lineLimit={1} minScaleFactor={0.68}>
                {formatTokenSmart(s.monthTokens ?? null)}
              </Text>
            </HStack>
            <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.78}>
              {`${formatCurrencyAmount(s.todayCost ?? null, s.currency)} · 本月 ${formatCurrencyAmount(s.monthCost ?? null, s.currency)}`}
            </Text>
          </>
        )}
      </VStack>
    </HStack>
  )

  return (
    <Shell pad={11} theme={theme} inPreview={!interactive}>
      <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
        <HeaderBar {...props} subtitle="鲸鱼小站" theme={theme} />
        <MaybeLink interactive={interactive} url={props.openUrl} flex>
          {body}
        </MaybeLink>
      </VStack>
    </Shell>
  )
}

// ============================================================================
// 大号：鲸鱼娘立绘 Banner + Token 主卡 + 续航预估卡 + 模型 Token 横条
// ============================================================================
function LargeWidget(props: DeepSeekWidgetProps) {
  const theme = buildTheme(props.bgTheme ?? "day")
  const p = theme.palette
  const s = props.summary
  if (!s) return <GuideCard openUrl={props.openUrl} interactive={props.interactive !== false} family="systemLarge" bgTheme={props.bgTheme} />

  const interactive = props.interactive !== false
  const height = props.height ?? 354
  const innerW = (props.width ?? 338) - 24
  const cardInnerW = innerW - 44
  const isBalanceOnly = s.usageScope !== "platform"
  const runwayDays = s.runwayDays ?? null
  const monthRate = s.monthCacheHitRate ?? null
  const models = ((s.topTokenModels && s.topTokenModels.length ? s.topTokenModels : s.topModels) || []).slice(0, 3)
  const showModelsStrip = props.showTopModels !== false && !isBalanceOnly && models.length > 0 && height >= 348
  const runwayLabel = formatRunwayShort(runwayDays)

  const body = (
    <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
      <HStack
        spacing={8}
        alignment="center"
        padding={{ horizontal: 11, vertical: 6 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background={cardBg(p.banner, 16)}
      >
        <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={10} foregroundStyle={p.sub} lineLimit={1}>
            {`可用余额 (${s.currency})${s.isAvailable ? "" : " · 余额不足"}`}
          </Text>
          <Text font={26} bold monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.62}>
            {formatCurrencyAmount(s.totalBalance, s.currency)}
          </Text>
          <HStack
            spacing={0}
            alignment="center"
            padding={{ horizontal: 8, vertical: 3 }}
            background={cardBg(p.bubble, 9)}
          >
            <Text font={10} foregroundStyle={p.accentText} lineLimit={1} minScaleFactor={0.82}>
              {`小鲸：${whaleBubbleText(s.runwayBasis, runwayDays)}`}
            </Text>
          </HStack>
        </VStack>
        <WhaleArt variant="mascot" size={72} />
      </HStack>

      <VStack
        alignment="leading"
        spacing={4}
        padding={{ horizontal: 11, vertical: 7 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background={cardBg(p.card, 14)}
      >
        <HStack alignment="center" frame={{ maxWidth: "infinity" }}>
          <Text font={11} bold foregroundStyle={p.text} lineLimit={1}>Token 使用量</Text>
          <Spacer />
          {!isBalanceOnly ? (
            <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.8}>
              {`本月 ${formatIntGrouped(s.monthRequests ?? null)} 次请求`}
            </Text>
          ) : (
            <Text font={9} foregroundStyle={p.faint} lineLimit={1}>纯余额模式</Text>
          )}
        </HStack>

        <HStack spacing={8} alignment="top" frame={{ maxWidth: "infinity" }}>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={9} foregroundStyle={p.sub} lineLimit={1}>今日 Token</Text>
            <Text font={21} bold monospacedDigit foregroundStyle={isBalanceOnly ? p.faint : p.accentText} lineLimit={1} minScaleFactor={0.65}>
              {isBalanceOnly ? "--" : formatTokenSmart(s.todayTokens ?? null)}
            </Text>
            <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.8}>
              {isBalanceOnly ? "未绑定网页令牌" : `消费 ${formatCurrencyAmount(s.todayCost ?? null, s.currency)}`}
            </Text>
          </VStack>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={9} foregroundStyle={p.sub} lineLimit={1}>本月 Token</Text>
            <Text font={21} bold monospacedDigit foregroundStyle={isBalanceOnly ? p.faint : p.purpleText} lineLimit={1} minScaleFactor={0.65}>
              {isBalanceOnly ? "--" : formatTokenSmart(s.monthTokens ?? null)}
            </Text>
            <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.8}>
              {isBalanceOnly ? "可一键登录获取" : `消费 ${formatCurrencyAmount(s.monthCost ?? null, s.currency)}`}
            </Text>
          </VStack>
        </HStack>

        {!isBalanceOnly ? (
          <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
            <Text font={9} foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.85}>
              {monthRate != null ? `缓存命中 ${(monthRate * 100).toFixed(1).replace(/\.0$/, "")}%` : "缓存命中率 --"}
            </Text>
            <Spacer />
            <Bar ratio={monthRate ?? 0} width={Math.max(40, cardInnerW - 92)} height={4} fill={p.barPrimary} track={p.track} />
          </HStack>
        ) : null}
      </VStack>

      <VStack
        alignment="leading"
        spacing={4}
        padding={{ horizontal: 11, vertical: 7 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background={cardBg(p.card, 14)}
      >
        <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={9} foregroundStyle={p.sub} lineLimit={1}>
              {`余额还能用 · ${runwayBasisShort(s.runwayBasis)}`}
            </Text>
            <Text
              font={20}
              bold
              monospacedDigit
              foregroundStyle={runwayDays != null && runwayDays > 0 && runwayDays < 3 ? p.warnText : p.accentText}
              lineLimit={1}
              minScaleFactor={0.72}
            >
              {runwayLabel}
            </Text>
          </VStack>
          <VStack alignment="trailing" spacing={2}>
            <Text font={10} bold monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.85}>
              {`日均 ${s.dailyCostBurn != null ? formatCurrencyAmount(s.dailyCostBurn, s.currency) : "--"}`}
            </Text>
            <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.8}>
              {`Token ${formatTokenSmart(s.dailyTokensBurn ?? null)}/天`}
            </Text>
          </VStack>
        </HStack>
        <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity" }}>
          <Bar
            ratio={runwayProgressRatio(runwayDays)}
            width={Math.max(60, cardInnerW - 62)}
            height={4}
            fill={p.barPrimary}
            track={p.track}
          />
          <Text font={8} foregroundStyle={p.faint} lineLimit={1}>满格≈30天</Text>
        </HStack>
      </VStack>

      {showModelsStrip ? (
        <VStack
          alignment="leading"
          spacing={2}
          padding={{ horizontal: 11, vertical: 5 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={cardBg(p.card, 12)}
        >
          <Text font={9} bold foregroundStyle={p.sub} lineLimit={1}>本月模型 Token 消耗排行</Text>
          <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
            {models.map(m => (
              <VStack
                key={m.model}
                alignment="leading"
                spacing={1}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
              >
                <Text font={9} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.8}>{m.model}</Text>
                <Text font={11} bold monospacedDigit foregroundStyle={p.accentText} lineLimit={1} minScaleFactor={0.8}>
                  {formatTokenSmart(m.tokens)}
                </Text>
              </VStack>
            ))}
          </HStack>
        </VStack>
      ) : null}
    </VStack>
  )

  return (
    <Shell pad={12} theme={theme} inPreview={!interactive}>
      <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
        <HeaderBar {...props} subtitle="鲸鱼小站" theme={theme} />
        <MaybeLink interactive={interactive} url={props.openUrl} flex>
          {body}
        </MaybeLink>
      </VStack>
    </Shell>
  )
}

// ============================================================================
// 锁屏配件：聚焦今日 Token 与续航 / 余额
// ============================================================================
function AccessoryCircularView(props: DeepSeekWidgetProps) {
  const s = props.summary
  const node = (
    <VStack alignment="center" spacing={1}>
      <Text font={8} bold lineLimit={1}>Token</Text>
      <Text font={14} bold monospacedDigit lineLimit={1} minScaleFactor={0.65}>
        {s && s.usageScope === "platform" ? formatCircleNumber(s.todayTokens ?? null) : s ? formatCircleNumber(s.totalBalance) : "--"}
      </Text>
      <Text font={8} lineLimit={1} minScaleFactor={0.75}>
        {s ? `余${formatCircleNumber(s.totalBalance)}` : "点按配置"}
      </Text>
    </VStack>
  )
  return props.interactive === false ? node : <Link url={props.openUrl}>{node}</Link>
}

function AccessoryRectangularView(props: DeepSeekWidgetProps) {
  const s = props.summary
  const node = (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
      {s ? (
        <>
          <Text font={11} bold lineLimit={1} minScaleFactor={0.78}>
            {s.usageScope === "platform"
              ? `今日 Token ${formatTokenSmart(s.todayTokens ?? null)} · 本月 ${formatTokenSmart(s.monthTokens ?? null)}`
              : `DS 余额 ${formatCurrencyAmount(s.totalBalance, s.currency)}`}
          </Text>
          <Text font={11} lineLimit={1} minScaleFactor={0.8}>
            {`余额 ${formatCurrencyAmount(s.totalBalance, s.currency)} · 还能用 ${formatRunwayShort(s.runwayDays ?? null)}`}
          </Text>
          <Text font={9} opacity={0.8} lineLimit={1} minScaleFactor={0.85}>
            {s.dailyCostBurn != null
              ? `日均 ${formatMoneyNumber(s.dailyCostBurn)} · ${runwayBasisShort(s.runwayBasis)}`
              : `小鲸守护余额中 · ${formatHHMM(s.updatedAt)}`}
          </Text>
        </>
      ) : (
        <Text font={12} bold lineLimit={1}>DeepSeek 点按配置</Text>
      )}
    </VStack>
  )
  return props.interactive === false ? node : <Link url={props.openUrl} buttonStyle="plain">{node}</Link>
}

export function DeepSeekWidgetView(props: DeepSeekWidgetProps) {
  switch (props.family) {
    case "systemMedium":
      return <MediumWidget {...props} />
    case "systemLarge":
    case "systemExtraLarge":
      return <LargeWidget {...props} />
    case "accessoryCircular":
      return <AccessoryCircularView {...props} />
    case "accessoryRectangular":
      return <AccessoryRectangularView {...props} />
    case "accessoryInline":
      return (
        <MaybeLink interactive={props.interactive !== false} url={props.openUrl}>
          <Text font={12} lineLimit={1}>
            {props.summary
              ? props.summary.usageScope === "platform"
                ? props.summary.runwayDays != null
                  ? `Token ${formatTokenSmart(props.summary.todayTokens ?? null)} · 还能用${formatRunwayShort(props.summary.runwayDays)}`
                  : `Token ${formatTokenSmart(props.summary.todayTokens ?? null)} · 余${formatCurrencyAmount(props.summary.totalBalance, props.summary.currency)}`
                : `余额 ${formatCurrencyAmount(props.summary.totalBalance, props.summary.currency)}`
              : "DeepSeek 点按配置"}
          </Text>
        </MaybeLink>
      )
    case "systemSmall":
    default:
      return <SmallWidget {...props} />
  }
}
