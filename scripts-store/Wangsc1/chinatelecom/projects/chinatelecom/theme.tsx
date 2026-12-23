// 蓝潮 · App 与桌面共享的动态颜色和套餐展示模型
import { Capsule, GeometryReader, Rectangle, SVG, Widget, ZStack } from "scripting"
import { buildUsageStat, clamp01, formatFlowMB, type CarrierData } from "./telecomApi"

export type DC = { light: string; dark: string }
const C = (light: string, dark: string): DC => ({ light, dark })

export const WIDGET_BG = C("#FFFFFF", "#192439")
export const FG = C("#112444", "#F4F8FF")
export const SUB = C("#60728E", "#A2B3CD")
const DIVIDER = C("#E8EEF6", "#2B384D")
export const PILL_BG = C("#EAF2FF", "#243957")
export const BLUE = C("#1161E9", "#8DBEFF")
export const GREEN = C("#008976", "#3FDAC3")
export const INDIGO = C("#7750EC", "#B19AFF")
export const ORANGE = C("#C55708", "#FFAD48")
export const RED = C("#D32F46", "#FF7F8E")

const TRACK = C("#E5ECEE", "#32454E")

// 与 AI 用量的 quotaTone 一致；切到「已用」只改变进度长度，不反转余量预警。
function quotaTone(remaining: number): DC {
  if (!Number.isFinite(remaining) || remaining <= 0) return C("#60737D", "#A7BAC3")
  if (remaining >= 0.8) return C("#079988", "#4DDAC0")
  if (remaining >= 0.5) return C("#4175DF", "#8EAFFF")
  if (remaining >= 0.2) return C("#D47B18", "#F7B564")
  return C("#C3383E", "#FF7979")
}

export type Quota = {
  title: string
  icon: string
  tint: DC
  progressTint: DC
  value: string
  total: string
  ratio: number | null
}

export function quotas(data: CarrierData, remaining: boolean): Quota[] {
  const rows: Quota[] = []
  function add(item: CarrierData["flow"] | CarrierData["voice"], title: string, icon: string, tint: DC, voice = false) {
    const stat = buildUsageStat(item.total, item.used, remaining)
    function display(n: number) {
      if (voice) return `${n.toFixed(0)} 分钟`
      const flow = formatFlowMB(n)
      return `${Number(flow.balance)} ${flow.unit}`
    }
    const knownTotal = !item.unavailable && item.remainingOnly == null && stat.total > 0
    rows.push({
      title, icon, tint,
      progressTint: quotaTone(knownTotal ? stat.remain / stat.total : 0),
      value: item.unavailable || (!remaining && item.remainingOnly != null) ? "—" : display(item.remainingOnly ?? stat.display),
      total: knownTotal ? display(stat.total) : "",
      ratio: knownTotal ? stat.ratio : null,
    })
  }
  add(data.flow, "通用流量", "arrow.up.arrow.down", C("#1C74FB", "#54ACFF"))
  if (data.otherFlow && !data.otherFlow.unavailable) add(data.otherFlow, "定向流量", "sparkles", INDIGO)
  add(data.voice, "语音", "phone.fill", GREEN, true)
  return rows
}

// 中国电信官方双 C 环徽标精确矢量路径
const TELECOM_PATH_1 =
  "M 1014.2288,261 C 1014.2288,261 986.22877,230 949.22877,230 C 949.22877,230 868.22877,230 813.22877,405 C 813.22877,405 766.22877,558 766.22877,785 C 766.22877,785 766.22877,999 810.22877,1150 C 810.22877,1150 854.22877,1303 918.22877,1303 C 918.22877,1303 963.22877,1303 1001.2288,1219 C 1001.2288,1219 1039.2288,1135 1055.2288,998 L 1175.2288,968 C 1175.2288,968 1144.2288,1223 1048.2288,1388 C 1048.2288,1388 949.22877,1554 824.22877,1554 C 824.22877,1554 674.22877,1554 568.22877,1329 C 568.22877,1329 462.22877,1104 462.22877,785 C 462.22877,785 462.22877,466 568.22877,239 C 568.22877,239 674.22877,13 824.22877,13 C 824.22877,13 974.22877,13 1081.2288,243 L 1014.2288,261"

const TELECOM_PATH_2 =
  "M 1436.2288,568 C 1436.2288,568 1229.2288,739 899.22877,822 C 899.22877,822 568.22877,904 305.22877,850 C 305.22877,850 42.228768,794 3.2287685,633 C 3.2287685,633 -29.771232,499 115.22877,351 C 115.22877,351 258.22877,204 515.22877,106 L 532.22877,172 C 532.22877,172 382.22877,236 299.22877,317 C 299.22877,317 214.22877,402 233.22877,475 C 233.22877,475 258.22877,568 434.22877,596 C 434.22877,596 609.22877,623 836.22877,567 C 836.22877,567 1061.2288,511 1205.2288,404 C 1205.2288,404 1347.2288,296 1323.2288,202 C 1323.2288,202 1303.2288,121 1159.2288,86 L 1137.2288,0 C 1137.2288,0 1324.2288,7 1448.2288,69 C 1448.2288,69 1575.2288,131 1601.2288,236 C 1601.2288,236 1642.2288,396 1436.2288,568"

function buildOfficialTelecomSvg(color: string, size = 128): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-80 -100 1760 1760"><path fill="${color}" d="${TELECOM_PATH_1}"/><path fill="${color}" d="${TELECOM_PATH_2}"/></svg>`
}

const TELECOM_SVG = {
  light: buildOfficialTelecomSvg("#1161E9"),
  dark: buildOfficialTelecomSvg("#8DBEFF"),
}

export function TelecomLogo(props: { size?: number; white?: boolean }) {
  const size = props.size ?? 16
  return <SVG code={props.white ? buildOfficialTelecomSvg("#FFFFFF") : TELECOM_SVG} resizable frame={{ width: size, height: size }} />
}

function accountGradient(start: string, end: string) {
  return {
    gradient: [{ color: start, location: 0 }, { color: end, location: 1 }],
    startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 0.6 },
  }
}

const accountBackground = {
  light: accountGradient("#102C66", "#195FD0"),
  dark: accountGradient("#101D39", "#1B427C"),
}

function desktopBackground() {
  // 色卡沿 45° 方向渐变；按显示尺寸换算端点，避免横向组件把斜率拉平。
  const { width, height } = Widget.displaySize ?? { width: 1, height: 1 }
  const span = (width + height) / 4
  const x = width > 0 && height > 0 ? span / width : 0.5
  const y = width > 0 && height > 0 ? span / height : 0.5
  const gradient = (start: string, end: string) => ({
    gradient: [{ color: start, location: 0 }, { color: end, location: 1 }],
    startPoint: { x: 0.5 - x, y: 0.5 - y }, endPoint: { x: 0.5 + x, y: 0.5 + y },
  })
  return {
    light: gradient("#E7F5FF", "#9CB9D8"),
    dark: gradient("#244A6E", "#071623"),
  }
}

export function desktopPalette() {
  const transparent = Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground
  return {
    background: transparent ? undefined : desktopBackground(),
    text: FG, detail: SUB, warning: ORANGE, arrears: RED,
    badge: BLUE, badgeFill: PILL_BG,
    time: C("#60737D", "#A7BAC3"), divider: C(DIVIDER.light, "#404040"),
  }
}

const accountMark = buildOfficialTelecomSvg("#FFFFFF", 384)

export function AccountBackdrop({ compact = false }: { compact?: boolean } = {}) {
  const size = compact ? 64 : 122
  return (
    <ZStack alignment="trailing" clipped>
      <Rectangle fill={accountBackground} />
      <SVG code={accountMark} resizable opacity={0.19}
        frame={{ width: size, height: size }} padding={{ trailing: compact ? 16 : 12 }} />
    </ZStack>
  )
}

export function ThinDivider() {
  return <Rectangle fill={desktopPalette().divider} frame={{ maxWidth: "infinity", minHeight: 0.5, maxHeight: 0.5 }} />
}

export function LinearBar(props: { ratio: number; tint: DC }) {
  const r = clamp01(props.ratio)
  return (
    <GeometryReader frame={{ height: 4 }}>
      {(proxy) => (
        <ZStack alignment="leading" frame={{ width: proxy.size.width, height: 4 }}>
          <Capsule fill={TRACK} />
          <Capsule fill={props.tint} frame={{ width: proxy.size.width * r, height: 4 }} />
        </ZStack>
      )}
    </GeometryReader>
  )
}

// 桌面直接缩放前景条，不依赖扩展在布局阶段回调 JS 取宽度。
export function WidgetBar({ row, height = 4 }: { row: Quota; height?: number }) {
  if (row.ratio == null) return null
  return (
    <ZStack alignment="leading" frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }}>
      <Capsule fill={TRACK} />
      <Capsule fill={row.progressTint} scaleEffect={{ x: clamp01(row.ratio), y: 1, anchor: "leading" }} />
    </ZStack>
  )
}
