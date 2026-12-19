// NetECG · 配色（深色监护仪 / 浅色纸面）

export type Scheme = "dark" | "light"

export interface Palette {
  bg: string
  grid: string
  gridMajor: string
  /** 下行（下载）主色 */
  down: string
  downGlow: string
  /** 上行（上传）主色 */
  up: string
  upGlow: string
  /** 中线基线 */
  baseline: string
  text: string
  muted: string
  faint: string
  track: string
  card: string
  border: string
}

export const DARK: Palette = {
  bg: "#03100C",
  grid: "rgba(46, 204, 113, 0.05)",
  gridMajor: "rgba(46, 204, 113, 0.12)",
  down: "#3DFFB0",
  downGlow: "rgba(61, 255, 176, 0.28)",
  up: "#FFB84D",
  upGlow: "rgba(255, 184, 77, 0.28)",
  baseline: "rgba(61, 255, 176, 0.22)",
  text: "#E6FFF0",
  muted: "rgba(200, 255, 225, 0.64)",
  faint: "rgba(200, 255, 225, 0.38)",
  track: "rgba(255, 255, 255, 0.09)",
  card: "rgba(255, 255, 255, 0.055)",
  border: "rgba(61, 255, 176, 0.16)",
}

export const LIGHT: Palette = {
  bg: "#FFFFFF",
  grid: "rgba(0, 150, 90, 0.05)",
  gridMajor: "rgba(0, 150, 90, 0.11)",
  down: "#00A65A",
  downGlow: "rgba(0, 166, 90, 0.22)",
  up: "#D97A00",
  upGlow: "rgba(217, 122, 0, 0.22)",
  baseline: "rgba(0, 0, 0, 0.12)",
  text: "#0B1F16",
  muted: "rgba(11, 31, 22, 0.64)",
  faint: "rgba(11, 31, 22, 0.38)",
  track: "rgba(0, 0, 0, 0.07)",
  card: "rgba(0, 0, 0, 0.035)",
  border: "rgba(0, 166, 90, 0.20)",
}

export function paletteFor(scheme: Scheme): Palette {
  return scheme === "light" ? LIGHT : DARK
}
