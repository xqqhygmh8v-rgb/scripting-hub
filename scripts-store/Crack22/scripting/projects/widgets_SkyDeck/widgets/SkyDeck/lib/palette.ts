// SkyDeck · 调色板：深色 = 天文台深蓝星盘，浅色 = 纸质航海天文历

export type Scheme = "light" | "dark";

export interface Palette {
  scheme: Scheme;
  bg: string;
  /** 星盘刻度环 / 网格细线 */
  grid: string;
  text: string;
  textDim: string;
  textFaint: string;
  card: string;
  cardStroke: string;
  /** 月亮亮面 */
  moonLit: string;
  /** 月亮暗面 */
  moonDark: string;
  /** 月海暗斑 */
  moonMaria: string;
  /** 环形山阴影 */
  moonCrater: string;
  /** 环形山亮缘 / 第谷辐射纹 */
  moonRim: string;
  /** 月晕 */
  moonGlow: string;
  /** 太阳 / 黄金时刻 */
  sun: string;
  /** 地平线弧与太阳轨迹 */
  arc: string;
  /** 星点 */
  star: string;
  /** 云量条（低云 → 高云） */
  cloudLow: string;
  cloudMid: string;
  cloudHigh: string;
  /** 观星指数四档色 */
  gradeExcellent: string;
  gradeFair: string;
  gradePoor: string;
  gradeOffline: string;
  rule: string;
}

const DARK: Palette = {
  scheme: "dark",
  bg: "#0A1128",
  grid: "rgba(160,180,230,0.14)",
  text: "#EDF1FA",
  textDim: "#A9B6D6",
  textFaint: "#6E7CA3",
  card: "rgba(255,255,255,0.05)",
  cardStroke: "rgba(160,180,230,0.16)",
  moonLit: "#F2E8C9",
  moonDark: "#1B2748",
  moonMaria: "rgba(122,130,152,0.34)",
  moonCrater: "rgba(96,92,80,0.38)",
  moonRim: "rgba(255,251,235,0.55)",
  moonGlow: "rgba(242,232,201,0.20)",
  sun: "#F5B544",
  arc: "#8FA8E8",
  star: "#DCE6FF",
  cloudLow: "#3E7CB1",
  cloudMid: "#7A8DB0",
  cloudHigh: "#C7CEDD",
  gradeExcellent: "#4CC38A",
  gradeFair: "#E8B33A",
  gradePoor: "#E5483C",
  gradeOffline: "#6E7CA3",
  rule: "rgba(160,180,230,0.16)",
};

const LIGHT: Palette = {
  scheme: "light",
  bg: "#F6F1E3",
  grid: "rgba(40,50,90,0.10)",
  text: "#1C2440",
  textDim: "#4A5578",
  textFaint: "#8A90A8",
  card: "rgba(255,255,255,0.55)",
  cardStroke: "rgba(40,50,90,0.14)",
  moonLit: "#E8C96A",
  moonDark: "#D8D2BE",
  moonMaria: "rgba(128,106,58,0.26)",
  moonCrater: "rgba(110,88,44,0.34)",
  moonRim: "rgba(255,248,220,0.60)",
  moonGlow: "rgba(217,164,65,0.18)",
  sun: "#D98A1F",
  arc: "#3E5AA8",
  star: "#3E5AA8",
  cloudLow: "#5B8DB8",
  cloudMid: "#93A3BC",
  cloudHigh: "#C3C9D4",
  gradeExcellent: "#1E8A54",
  gradeFair: "#B07D10",
  gradePoor: "#C0392B",
  gradeOffline: "#8A90A8",
  rule: "rgba(40,50,90,0.14)",
};

export function palette(scheme: Scheme): Palette {
  return scheme === "light" ? LIGHT : DARK;
}

export function gradeColor(p: Palette, grade: string): string {
  switch (grade) {
    case "excellent": return p.gradeExcellent;
    case "fair": return p.gradeFair;
    case "poor": return p.gradePoor;
    default: return p.gradeOffline;
  }
}

/** 动态颜色（widgetBackground 用） */
export function dyn(light: string, dark: string): { light: string; dark: string } {
  return { light, dark };
}
