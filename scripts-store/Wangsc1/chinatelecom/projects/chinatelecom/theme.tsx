// theme.tsx — 中国电信一体通透画布视觉系统（无内层套框，极细分隔线 + 官方矢量标志）

import { ProgressView, Rectangle, SVG } from "scripting"
import { clamp01 } from "./telecomApi"

export type DC = { light: string; dark: string }
export const C = (light: string, dark: string): DC => ({ light, dark })

// 渐变背景：浅色左上近白→右下冰蓝；深色蓝灰→蓝绿
export const WIDGET_BG = {
  light: {
    gradient: [
      { color: "#FAFDFE", location: 0 },
      { color: "#F2F8FC", location: 0.45 },
      { color: "#DAEDF9", location: 0.75 },
      { color: "#ADD9F3", location: 1 },
    ],
    startPoint: { x: 0.3, y: 0 },
    endPoint: { x: 0.7, y: 1 },
  },
  dark: {
    gradient: [
      { color: "#25282F", location: 0 },
      { color: "#232731", location: 0.45 },
      { color: "#28303F", location: 0.75 },
      { color: "#335A76", location: 1 },
    ],
    startPoint: { x: 0.3, y: 0 },
    endPoint: { x: 0.7, y: 1 },
  },
} as any

// 文字与极细分界线
export const FG = C("#111827", "#F8FAFC")
export const SUB = C("#64748B", "#94A3B8")
export const TERTIARY = C("#94A3B8", "#64748B")
export const DIVIDER = C("rgba(15, 23, 42, 0.08)", "rgba(255, 255, 255, 0.10)")
export const PILL_BG = C("rgba(118, 118, 128, 0.12)", "rgba(142, 142, 147, 0.22)")

// 语义强调色（克制高对比）
export const BLUE = C("#0055A6", "#4DA8FF")
export const GREEN = C("#16A34A", "#30D158")
export const INDIGO = C("#6D28D9", "#A78BFA")
export const ORANGE = C("#EA580C", "#FF9F0A")
export const RED = C("#DC2626", "#FF453A")

export const metricThemes = {
  fee: { tint: BLUE, icon: "yensign.circle.fill" },
  flow: { tint: GREEN, icon: "antenna.radiowaves.left.and.right" },
  flowDir: { tint: INDIGO, icon: "sparkles" },
  voice: { tint: ORANGE, icon: "phone.fill" },
  danger: { tint: RED, icon: "exclamationmark.triangle.fill" },
} as const

export type MetricTheme = (typeof metricThemes)[keyof typeof metricThemes]

// 中国电信官方双 C 环徽标精确矢量路径
const TELECOM_PATH_1 =
  "M 1014.2288,261 C 1014.2288,261 986.22877,230 949.22877,230 C 949.22877,230 868.22877,230 813.22877,405 C 813.22877,405 766.22877,558 766.22877,785 C 766.22877,785 766.22877,999 810.22877,1150 C 810.22877,1150 854.22877,1303 918.22877,1303 C 918.22877,1303 963.22877,1303 1001.2288,1219 C 1001.2288,1219 1039.2288,1135 1055.2288,998 L 1175.2288,968 C 1175.2288,968 1144.2288,1223 1048.2288,1388 C 1048.2288,1388 949.22877,1554 824.22877,1554 C 824.22877,1554 674.22877,1554 568.22877,1329 C 568.22877,1329 462.22877,1104 462.22877,785 C 462.22877,785 462.22877,466 568.22877,239 C 568.22877,239 674.22877,13 824.22877,13 C 824.22877,13 974.22877,13 1081.2288,243 L 1014.2288,261"

const TELECOM_PATH_2 =
  "M 1436.2288,568 C 1436.2288,568 1229.2288,739 899.22877,822 C 899.22877,822 568.22877,904 305.22877,850 C 305.22877,850 42.228768,794 3.2287685,633 C 3.2287685,633 -29.771232,499 115.22877,351 C 115.22877,351 258.22877,204 515.22877,106 L 532.22877,172 C 532.22877,172 382.22877,236 299.22877,317 C 299.22877,317 214.22877,402 233.22877,475 C 233.22877,475 258.22877,568 434.22877,596 C 434.22877,596 609.22877,623 836.22877,567 C 836.22877,567 1061.2288,511 1205.2288,404 C 1205.2288,404 1347.2288,296 1323.2288,202 C 1323.2288,202 1303.2288,121 1159.2288,86 L 1137.2288,0 C 1137.2288,0 1324.2288,7 1448.2288,69 C 1448.2288,69 1575.2288,131 1601.2288,236 C 1601.2288,236 1642.2288,396 1436.2288,568"

function buildOfficialTelecomSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="-80 -100 1760 1760"><path fill="${color}" d="${TELECOM_PATH_1}"/><path fill="${color}" d="${TELECOM_PATH_2}"/></svg>`
}

export const TELECOM_SVG = {
  light: buildOfficialTelecomSvg("#0055A6"),
  dark: buildOfficialTelecomSvg("#56AEFF"),
}

export function TelecomLogo(props: { size?: number }) {
  const size = props.size ?? 16
  return <SVG code={TELECOM_SVG} resizable frame={{ width: size, height: size }} />
}

export function ThinDivider() {
  return <Rectangle fill={DIVIDER} frame={{ maxWidth: "infinity", height: 0.5 }} />
}

export function VerticalDivider(props: { height?: number }) {
  return (
    <Rectangle
      fill={DIVIDER}
      frame={props.height ? { width: 0.5, height: props.height } : { width: 0.5, maxHeight: "infinity" }}
    />
  )
}

export function LinearBar(props: { ratio: number; tint: DC }) {
  const r = clamp01(props.ratio)
  return <ProgressView value={r} total={1} progressViewStyle="linear" tint={props.tint} />
}
