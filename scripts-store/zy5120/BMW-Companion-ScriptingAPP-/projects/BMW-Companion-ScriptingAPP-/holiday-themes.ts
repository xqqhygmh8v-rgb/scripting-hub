import { hasHolidaySet } from "./lab-remote"
import type { HolidayId } from "./holiday-calendar"
import type { CompanionSettings } from "./domain"

export const HOLIDAY_NAMES = {
  christmas: { name: "圣诞节", title: "松林初雪" },
  eve: { name: "平安夜", title: "平安钟声" },
  xmas: { name: "圣诞节", title: "树下的礼物" },
  spring: { name: "春节", title: "金灯迎春" },
  reunion: { name: "除夕", title: "守岁团圆" },
  firstday: { name: "春节", title: "开门迎福" },
  lantern: { name: "元宵节", title: "上元灯海" },
  dragon: { name: "端午节", title: "碧水竞渡" },
  moon: { name: "中秋节", title: "海上明月" },
  national: { name: "国庆节", title: "华灯璀璨" },
  halloween: { name: "万圣节", title: "南瓜之夜" },
  newyear: { name: "元旦", title: "零点烟火" },
  qixi: { name: "七夕", title: "鹊桥相会" },
  valentine: { name: "情人节", title: "玫瑰情书" },
} as const satisfies Record<HolidayId, { name: string; title: string }>

export const HOLIDAY_IDS = Object.keys(HOLIDAY_NAMES) as HolidayId[]

// 同一节日可以有多套画面。Widget.preview 以显示文字为键，必须带上具体主题名。
export function holidayLabel(id: HolidayId): string {
  const { name, title } = HOLIDAY_NAMES[id]
  return `${name} · ${title}`
}

export const DEFAULT_FIXED_THEME: HolidayId = "christmas"

export function isHolidayId(value: unknown): value is HolidayId {
  return typeof value === "string" && HOLIDAY_IDS.includes(value as HolidayId)
}

// 预览中的「跟随当前设置」沿用桌面选择。仅自动模式主动同步假期表。
export function holidayMode(
  settings: Pick<CompanionSettings, "holidayThemesEnabled" | "holidayThemesAutomatic" | "fixedHolidayTheme">,
  preview?: string,
): HolidayId | "auto" | null {
  if (preview === "normal") return null
  if (isHolidayId(preview)) return hasHolidaySet() ? preview : null
  if (settings.holidayThemesEnabled === false || !hasHolidaySet()) return null
  if (settings.holidayThemesAutomatic !== false) return "auto"
  return isHolidayId(settings.fixedHolidayTheme) ? settings.fixedHolidayTheme : DEFAULT_FIXED_THEME
}
