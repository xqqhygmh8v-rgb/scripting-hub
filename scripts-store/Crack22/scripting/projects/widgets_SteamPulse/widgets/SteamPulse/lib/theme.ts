// 组件配色：浅色 / 深色两套。
//
// 「跟随系统」不再靠 Device.colorScheme 猜（它在组件进程里会误报），而是直接给 SwiftUI
// 传 { light, dark } 动态色，由系统按真实外观自己挑 —— 预览里切主题也能立刻生效。
// 手动选「浅色 / 深色」时传固定色，覆盖系统外观。

export type ColorValue = string | { light: string; dark: string }

type Colors = {
  bg: string
  panel: string
  hair: string
  text: string
  strong: string
  muted: string
  faint: string
  accent: string
  green: string
  greenSoft: string
  statusOnline: string
  statusIngame: string
  statusIdle: string
  statusOff: string
}

export const LIGHT: Colors = {
  bg: "#FFFFFF",
  panel: "rgba(0,0,0,0.045)",
  hair: "rgba(0,0,0,0.10)",
  text: "#2A3039",
  strong: "#0E1217",
  muted: "#6B7684",
  faint: "#9AA4B2",
  accent: "#1C79BE",
  green: "#427D00",
  greenSoft: "rgba(66,125,0,0.12)",
  statusOnline: "#1C79BE",
  statusIngame: "#3E8E00",
  statusIdle: "#B26B00",
  statusOff: "#98A2AF",
}

export const DARK: Colors = {
  bg: "#15171A",
  panel: "rgba(255,255,255,0.055)",
  hair: "rgba(255,255,255,0.10)",
  text: "#DCE2E9",
  strong: "#FFFFFF",
  muted: "#8A94A2",
  faint: "#6A7482",
  accent: "#6FB9F0",
  green: "#BEE45C",
  greenSoft: "rgba(190,228,92,0.16)",
  statusOnline: "#6FB9F0",
  statusIngame: "#A6D24E",
  statusIdle: "#E0A33C",
  statusOff: "#77828F",
}

/** 组件里读的可变调色板：值是「颜色字符串」或「{light,dark} 动态色」 */
export const W: Record<keyof Colors, ColorValue> = { ...DARK }

function dynamic(key: keyof Colors): { light: string; dark: string } {
  return { light: LIGHT[key], dark: DARK[key] }
}

/** mode: 0 自动（动态色，交给系统）/ 1 浅色 / 2 深色 */
export function applyPalette(mode: number): void {
  for (const key of Object.keys(DARK) as (keyof Colors)[]) {
    if (mode === 1) W[key] = LIGHT[key]
    else if (mode === 2) W[key] = DARK[key]
    else W[key] = dynamic(key)
  }
}
