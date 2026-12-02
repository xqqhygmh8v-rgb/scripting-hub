// theme.tsx — 中国电信原生视觉系统、官方矢量标志与通用精简控件

import { HStack, Image, RoundedRectangle, SVG, Text, VStack, Widget } from "scripting"
import { clamp01 } from "./telecomApi"

export type DC = { light: string; dark: string }
export const C = (light: string, dark: string): DC => ({ light, dark })

// 小组件渐变底（浅色冰白→清蓝，深色石墨→深海蓝，柔和通透）
export const WIDGET_BG = {
  light: {
    gradient: [
      { color: "#FAFDFE", location: 0 },
      { color: "#F2F8FC", location: 0.45 },
      { color: "#DFEFFB", location: 0.78 },
      { color: "#BDDCF6", location: 1 },
    ],
    startPoint: { x: 0.25, y: 0 },
    endPoint: { x: 0.75, y: 1 },
  },
  dark: {
    gradient: [
      { color: "#23262E", location: 0 },
      { color: "#222732", location: 0.48 },
      { color: "#253143", location: 0.78 },
      { color: "#2C4C6B", location: 1 },
    ],
    startPoint: { x: 0.25, y: 0 },
    endPoint: { x: 0.75, y: 1 },
  },
} as any

// 极简高对比文字与表面层级
export const FG = C("#1C1C1E", "#FFFFFF")
export const SUB = C("#5E6068", "#8E8E93")
export const DIVIDER = C("rgba(0, 0, 0, 0.08)", "rgba(255, 255, 255, 0.10)")
export const CARD_BG = C("rgba(255, 255, 255, 0.58)", "rgba(255, 255, 255, 0.08)")
export const CARD_SOFT_BG = C("rgba(255, 255, 255, 0.42)", "rgba(255, 255, 255, 0.055)")
export const TRANSPARENT_CARD_BG = C("rgba(255, 255, 255, 0.64)", "rgba(0, 0, 0, 0.44)")
export const SEG_OFF = C("rgba(0, 0, 0, 0.11)", "rgba(255, 255, 255, 0.14)")
export const TRANSPARENT_SEG_OFF = C("rgba(0, 0, 0, 0.18)", "rgba(255, 255, 255, 0.22)")
export const TILE_BG = C("rgba(0, 0, 0, 0.035)", "rgba(255, 255, 255, 0.065)")
export const PILL_BG = C("rgba(0, 0, 0, 0.06)", "rgba(255, 255, 255, 0.11)")

// 克制的品牌与语义强调色
export const BLUE = C("#0055A6", "#4DA8FF")
export const GREEN = C("#2E9E4F", "#7ED957")
export const INDIGO = C("#5856D6", "#8E8CFF")
export const ORANGE = C("#D9770B", "#FF9F0A")
export const RED = C("#D93025", "#FF453A")

export const BLUE_PILL_BG = C("rgba(0, 85, 166, 0.10)", "rgba(77, 168, 255, 0.18)")
export const GREEN_PILL_BG = C("rgba(46, 158, 79, 0.12)", "rgba(126, 217, 87, 0.18)")
export const RED_PILL_BG = C("rgba(217, 48, 37, 0.12)", "rgba(255, 69, 58, 0.20)")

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
  const size = props.size ?? 20
  return <SVG code={TELECOM_SVG} resizable frame={{ width: size, height: size }} />
}

export function isTransparentMode(): boolean {
  try {
    return !!(Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground)
  } catch {
    return false
  }
}

export function surfaceCardFill(soft = false): DC {
  if (isTransparentMode()) return TRANSPARENT_CARD_BG
  return soft ? CARD_SOFT_BG : CARD_BG
}

export function segTrackFill(): DC {
  return isTransparentMode() ? TRANSPARENT_SEG_OFF : SEG_OFF
}

// 两层磨砂卡：外层承接 RoundedRectangle 背景，内层承接 padding，彻底避免 Scripting 背景裁剪错位
export function FrostedCard(props: {
  children: any
  cornerRadius?: number
  padding?: { horizontal?: number; vertical?: number; top?: number; bottom?: number; leading?: number; trailing?: number }
  spacing?: number
  soft?: boolean
  alignment?: "leading" | "center" | "trailing"
  fillHeight?: boolean
}) {
  const radius = props.cornerRadius ?? 11
  const align = props.alignment ?? "leading"
  const frameAlign = align === "center" ? "center" : align === "trailing" ? "topTrailing" : "topLeading"
  const pad = props.padding ?? { horizontal: 9, vertical: 7 }
  return (
    <VStack
      frame={
        props.fillHeight
          ? { maxWidth: "infinity", maxHeight: "infinity", alignment: frameAlign as any }
          : { maxWidth: "infinity", alignment: frameAlign as any }
      }
      background={<RoundedRectangle cornerRadius={radius} fill={surfaceCardFill(props.soft)} />}
    >
      <VStack
        alignment={align}
        spacing={props.spacing ?? 4}
        padding={pad}
        frame={
          props.fillHeight
            ? { maxWidth: "infinity", maxHeight: "infinity", alignment: frameAlign as any }
            : { maxWidth: "infinity", alignment: frameAlign as any }
        }
      >
        {props.children}
      </VStack>
    </VStack>
  )
}

// 精密分段进度条：零 GeometryReader，宽度自适应且视觉锐利（与 iOS 仪器风一致）
export function SegBar(props: {
  ratio: number
  accent: DC
  count?: number
  height?: number
  monochromeBody?: boolean
}) {
  const count = props.count ?? 12
  const h = props.height ?? 3.5
  const r = clamp01(props.ratio)
  const lit = r <= 0 ? 0 : Math.max(1, Math.round(r * count))
  const off = segTrackFill()
  const radius = h * 0.35
  const gap = Math.max(1.5, h * 0.45)

  return (
    <HStack spacing={gap}>
      {Array.from({ length: count }, (_, i) => {
        const fill =
          i < lit
            ? props.monochromeBody
              ? i < lit - 1
                ? FG
                : props.accent
              : props.accent
            : off
        return <RoundedRectangle key={String(i)} cornerRadius={radius} fill={fill} frame={{ maxWidth: "infinity", height: h }} />
      })}
    </HStack>
  )
}

// 极简胶囊标签（外层背景 + 内层文字 padding）
export function BadgePill(props: { text: string; color?: DC; bg?: DC; font?: number }) {
  return (
    <HStack
      fixedSize={{ horizontal: true, vertical: true }}
      background={<RoundedRectangle cornerRadius={5} fill={props.bg ?? PILL_BG} />}
    >
      <Text
        font={props.font ?? 10}
        fontWeight="semibold"
        monospacedDigit
        foregroundStyle={props.color ?? SUB}
        lineLimit={1}
        fixedSize={{ horizontal: true, vertical: true }}
        padding={{ horizontal: 6, vertical: 2 }}
      >
        {props.text}
      </Text>
    </HStack>
  )
}

export function MetricDot(props: { color: DC; size?: number }) {
  const s = props.size ?? 5.5
  return <RoundedRectangle cornerRadius={s / 2} fill={props.color} frame={{ width: s, height: s }} />
}
