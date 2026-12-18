// StatusMetro · 调色板与主题
// 深色 = 地铁地图底；浅色 = 纸白地图。颜色都是 Canvas 里直接用到的字符串。

export type Scheme = "light" | "dark";

export interface Palette {
  scheme: Scheme;
  /** 画布底 */
  bg: string;
  /** 地图网格细线（极淡） */
  grid: string;
  /** 主文字 */
  text: string;
  /** 次文字 */
  textDim: string;
  /** 弱文字（时间戳等） */
  textFaint: string;
  /** 卡片底 */
  card: string;
  /** 卡片描边 */
  cardStroke: string;
  /** 站点正常时圆点内芯色（深底白芯 / 浅底纸芯） */
  dotInk: string;
  /** 站点圆点外环（描边） */
  dotRing: string;
  /** 站名文字 */
  label: string;
  /** 站名次要（换乘/小字） */
  labelDim: string;
  /** 线路颜色 */
  lineA: string;
  lineD: string;
  /** 状态色 */
  ok: string;
  minor: string;
  major: string;
  critical: string;
  maintenance: string;
  unknown: string;
  /** 状态徽章文字色 */
  onStatus: string;
  /** 底部分隔线 */
  rule: string;
}

const LIGHT: Palette = {
  scheme: "light",
  bg: "#F4F1EA",
  grid: "rgba(30,40,60,0.045)",
  text: "#1A1F27",
  textDim: "#4E5764",
  textFaint: "#8B93A0",
  card: "rgba(255,255,255,0.82)",
  cardStroke: "rgba(20,30,50,0.10)",
  dotInk: "#FFFFFF",
  dotRing: "#1A1F27",
  label: "#1A1F27",
  labelDim: "#5A6472",
  lineA: "#128A55",
  lineD: "#D9541E",
  ok: "#128A55",
  minor: "#C7920A",
  major: "#D94835",
  critical: "#B0211B",
  maintenance: "#6C7684",
  unknown: "#9AA3AF",
  onStatus: "#FFFFFF",
  rule: "rgba(20,30,50,0.12)",
};

const DARK: Palette = {
  scheme: "dark",
  bg: "#10151C",
  grid: "rgba(255,255,255,0.035)",
  text: "#ECF1F6",
  textDim: "#9AA5B1",
  textFaint: "#66707C",
  card: "rgba(255,255,255,0.055)",
  cardStroke: "rgba(255,255,255,0.10)",
  dotInk: "#0E1319",
  dotRing: "#F2F6FA",
  label: "#E6ECF2",
  labelDim: "#99A4B1",
  lineA: "#34B37E",
  lineD: "#F07A3F",
  ok: "#34B37E",
  minor: "#E8B33A",
  major: "#F0705E",
  critical: "#E5483C",
  maintenance: "#8A94A2",
  unknown: "#6B7684",
  onStatus: "#0B1016",
  rule: "rgba(255,255,255,0.10)",
};

export function palette(scheme: Scheme): Palette {
  return scheme === "light" ? LIGHT : DARK;
}

/** 状态色（Canvas 用） */
export function statusColor(p: Palette, sev: string): string {
  switch (sev) {
    case "ok":
      return p.ok;
    case "minor":
      return p.minor;
    case "major":
      return p.major;
    case "critical":
      return p.critical;
    case "maintenance":
      return p.maintenance;
    default:
      return p.unknown;
  }
}

/**
 * 动态颜色（给 foregroundStyle / widgetBackground 用）：{ light, dark }
 * 组件进程里 Device.colorScheme 可能误报，所以优先传动态对象而非挑死一个。
 */
export function dyn(light: string, dark: string): { light: string; dark: string } {
  return { light, dark };
}
