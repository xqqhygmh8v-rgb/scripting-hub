// FlipCal · 调色板与主题
// 深色 = 黑胶翻页钟（近黑底、翻页块、暖白数字、香槟金点缀）
// 浅色 = 红头撕历纸（纸白底、红色撕历头、墨色数字、朱红点缀）
// 两套皮肤共用同一套布局，只换颜色与装饰。

export type Scheme = "light" | "dark";

export interface Palette {
  scheme: Scheme;
  /** 画布底 */
  bg: string;
  /** 日期块/卡片底 */
  panel: string;
  /** 日期块描边 */
  panelLine: string;
  /** 主文字（大数字） */
  text: string;
  /** 次文字 */
  dim: string;
  /** 弱文字 */
  faint: string;
  /** 点缀色（金 / 朱红） */
  accent: string;
  /** 点缀色浅底（胶囊背景） */
  accentSoft: string;
  /** 顶部条底（撕历红头 / 翻页钟顶栏） */
  headerBg: string;
  /** 顶部条文字 */
  headerText: string;
  /** 翻页块中间横缝 */
  seam: string;
  /** 虚线撕边 */
  tear: string;
  /** 假期标记点 */
  offDot: string;
  /** 调休上班标记 */
  makeup: string;
  /** 年度进度条轨道 / 填充 */
  barTrack: string;
  barFill: string;
  /** 月历：本月日期 / 补位日期 */
  cellText: string;
  cellDim: string;
  /** 月历：今天高亮底 / 字 */
  todayBg: string;
  todayText: string;
  /** 警告文字（调休） */
  warn: string;
}

const DARK: Palette = {
  scheme: "dark",
  bg: "#0C0C0E",
  panel: "#1A1A1E",
  panelLine: "rgba(255,255,255,0.08)",
  text: "#F5F0E6",
  dim: "#B8B2A4",
  faint: "#7A766B",
  accent: "#D8B36A",
  accentSoft: "rgba(216,179,106,0.16)",
  headerBg: "#141416",
  headerText: "#D8B36A",
  seam: "rgba(0,0,0,0.55)",
  tear: "rgba(255,255,255,0.14)",
  offDot: "#E0654F",
  makeup: "#D8B36A",
  barTrack: "rgba(255,255,255,0.10)",
  barFill: "#D8B36A",
  cellText: "#EDE8DC",
  cellDim: "#55524B",
  todayBg: "#D8B36A",
  todayText: "#1A1405",
  warn: "#E8A33D",
};

const LIGHT: Palette = {
  scheme: "light",
  bg: "#FBF7EE",
  panel: "#FFFFFF",
  panelLine: "rgba(120,90,40,0.14)",
  text: "#26221C",
  dim: "#6B6355",
  faint: "#A39A88",
  accent: "#C0392B",
  accentSoft: "rgba(192,57,43,0.10)",
  headerBg: "#C0392B",
  headerText: "#FFF6EC",
  seam: "rgba(120,90,40,0.18)",
  tear: "rgba(120,90,40,0.35)",
  offDot: "#C0392B",
  makeup: "#8A6D2F",
  barTrack: "rgba(120,90,40,0.14)",
  barFill: "#C0392B",
  cellText: "#33302A",
  cellDim: "#C4BBA6",
  todayBg: "#C0392B",
  todayText: "#FFF6EC",
  warn: "#B26A00",
};

export function palette(scheme: Scheme): Palette {
  return scheme === "light" ? LIGHT : DARK;
}

/** 动态颜色（给 widgetBackground 用） */
export function dyn(light: string, dark: string): { light: string; dark: string } {
  return { light, dark };
}
