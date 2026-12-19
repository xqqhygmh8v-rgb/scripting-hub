/**
 * 主题：深色 = 车站 LED 大屏；浅色 = 白底纸质行程单。
 *
 * 组件里 Device.colorScheme 常误报（见过往踩坑），所以：
 *  - 非 Canvas 的视图用动态颜色对象 { light, dark }（见 DYN / TONE_DYN）；
 *  - Canvas 里才用 Device.colorScheme 解析成字符串（currentScheme）。
 */

export type Scheme = "dark" | "light"
export type ColorPair = { light: string; dark: string }

export interface Palette {
  scheme: Scheme
  bg: string
  ledBg: string
  amber: string
  amberDim: string
  green: string
  red: string
  gridDot: string
  scan: string
  ink: string
  inkSub: string
  rule: string
  stamp: string
}

export const LED: Palette = {
  scheme: "dark",
  bg: "#08080A",
  ledBg: "#09090B",
  amber: "#FFC24A",       // 主字：暖琥珀（比纯 #FFB21A 柔一点）
  amberDim: "#B79E70",    // 次要字：暖灰金，黑底上可读
  green: "#4CE0B0",       // 有余票：薄荷绿
  red: "#FF6559",         // 无票/候补：柔珊瑚红
  gridDot: "rgba(255,194,74,0.045)",
  scan: "rgba(0,0,0,0.18)",
  ink: "#F2E9D8",
  inkSub: "#9A8F7A",
  rule: "#3A3020",
  stamp: "#FF6559",
}

export const PAPER: Palette = {
  scheme: "light",
  bg: "#F7F3E8",
  ledBg: "#FBF8EF",
  amber: "#1F1B14",
  amberDim: "#7C7362",
  green: "#1E7F55",
  red: "#C8372D",
  gridDot: "rgba(0,0,0,0)",
  scan: "rgba(0,0,0,0)",
  ink: "#1A1712",
  inkSub: "#7C7362",
  rule: "#CFC7B4",
  stamp: "#C8372D",
}

export function palette(scheme: Scheme): Palette {
  return scheme === "dark" ? LED : PAPER
}

/** Canvas 内解析外观（仅这里用 Device；失败默认深色 LED 版） */
export function currentScheme(): Scheme {
  try {
    const cs = (globalThis as any).Device?.colorScheme
    return cs === "light" ? "light" : "dark"
  } catch {
    return "dark"
  }
}

export const DYN = {
  bg: { light: PAPER.bg, dark: LED.bg } as ColorPair,
  amber: { light: PAPER.amber, dark: LED.amber } as ColorPair,
  amberDim: { light: PAPER.amberDim, dark: LED.amberDim } as ColorPair,
  green: { light: PAPER.green, dark: LED.green } as ColorPair,
  red: { light: PAPER.red, dark: LED.red } as ColorPair,
}

export const TONE_DYN = {
  good: { light: PAPER.green, dark: LED.green } as ColorPair,
  few: { light: PAPER.green, dark: LED.amber } as ColorPair,
  bad: { light: PAPER.red, dark: LED.red } as ColorPair,
  muted: { light: PAPER.amberDim, dark: LED.amberDim } as ColorPair,
  amber: { light: PAPER.amber, dark: LED.amber } as ColorPair,
  amberDim: { light: PAPER.amberDim, dark: LED.amberDim } as ColorPair,
  green: { light: PAPER.green, dark: LED.green } as ColorPair,
  red: { light: PAPER.red, dark: LED.red } as ColorPair,
}
