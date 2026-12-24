import { addDays, Day, daysBetween, describeDay, nextBreak, Pattern, Specials, weekday } from "./days"
import { isChinese } from "./text"

export type Mood = "calm" | "weekendAhead" | "breakAhead" | "makeup" | "duty" | "weekend" | "holiday" | "lastDayOff"

type Colors = { light: string; dark: string }
type Look = {
  symbol: string
  // Start and end of the background gradient.
  from: Colors
  to: Colors
  // Text has a contrast of at least 5.5:1 on both ends of the gradient.
  hero: Colors
  primary: Colors
  secondary: Colors
  // One line per day, in turn. Each has to fit both today and tomorrow.
  zh: string[]
  en: string[]
}

export const LOOKS: Record<Mood, Look> = {
  calm: {
    symbol: "cup.and.saucer.fill",
    from: { light: "#EDF3FA", dark: "#16202E" },
    to: { light: "#DCE7F5", dark: "#1E2C3E" },
    hero: { light: "#162D4A", dark: "#EBF3FC" },
    primary: { light: "#182B42", dark: "#EEF4FC" },
    secondary: { light: "#3F556E", dark: "#A8BBD1" },
    zh: ["泡杯热茶，慢慢来", "按自己的节奏走", "平平淡淡也是好天"],
    en: ["Steady pace, warm cup.", "One calm step at a time.", "Easy rhythm, no rush."],
  },
  weekendAhead: {
    symbol: "sun.horizon.fill",
    from: { light: "#FFF6E3", dark: "#2B2214" },
    to: { light: "#FCE7BE", dark: "#3A2B16" },
    hero: { light: "#6E4100", dark: "#FFD37A" },
    primary: { light: "#4A2E05", dark: "#FFF6E3" },
    secondary: { light: "#6E4D1B", dark: "#E0C294" },
    zh: ["跑完这棒就周末", "周末已在门口招手", "最后一格进度条"],
    en: ["Weekend is right ahead.", "One last stretch to go.", "Almost weekend o'clock."],
  },
  breakAhead: {
    symbol: "sparkles",
    from: { light: "#FFF1DE", dark: "#302014" },
    to: { light: "#FAD9B8", dark: "#442B18" },
    hero: { light: "#853800", dark: "#FFBE73" },
    primary: { light: "#592806", dark: "#FFF3E4" },
    secondary: { light: "#7A441C", dark: "#E8BD96" },
    zh: ["假期就在一步之外", "心已提前放飞一半", "上完就放假啦"],
    en: ["A break is in sight.", "Holiday mode: loading.", "One step from a break."],
  },
  makeup: {
    symbol: "alarm.fill",
    from: { light: "#FCEBE0", dark: "#341E15" },
    to: { light: "#F7D1BC", dark: "#49281B" },
    hero: { light: "#962D07", dark: "#FFA575" },
    primary: { light: "#6B2308", dark: "#FFF0E8" },
    secondary: { light: "#823A1E", dark: "#F0B599" },
    zh: ["记得定好闹钟哦", "调一天班，换一段假", "特别加映，从容应对"],
    en: ["Check your alarm.", "Trading a day for more.", "Bonus shift, easy pace."],
  },
  duty: {
    symbol: "lamp.desk.fill",
    from: { light: "#FBE8E6", dark: "#341C1E" },
    to: { light: "#F3CCC9", dark: "#472427" },
    hero: { light: "#8F1D28", dark: "#FFA3AD" },
    primary: { light: "#6E1C22", dark: "#FFECEE" },
    secondary: { light: "#82353B", dark: "#EBB0B6" },
    zh: ["留一盏灯，辛苦了", "节日坚守，吃顿好的", "有你在，大家安心"],
    en: ["Holding the fort. Kudos.", "Treat yourself on duty.", "Steady hands on duty."],
  },
  weekend: {
    symbol: "leaf.fill",
    from: { light: "#E6F6EC", dark: "#14291E" },
    to: { light: "#CBEBD8", dark: "#1B3B2B" },
    hero: { light: "#0E5E2E", dark: "#6EE39B" },
    primary: { light: "#0E4D26", dark: "#EAFBF0" },
    secondary: { light: "#2B6140", dark: "#9ED4B3" },
    zh: ["闹钟可以放假了", "睡到自然醒吧", "慢一点，时间归自己"],
    en: ["Alarms off, pace slow.", "No rush, all yours.", "Sleep in, guilt-free."],
  },
  holiday: {
    symbol: "sun.max.fill",
    from: { light: "#E0F7F1", dark: "#112B27" },
    to: { light: "#BCECE0", dark: "#193F39" },
    hero: { light: "#085C50", dark: "#5CE0CC" },
    primary: { light: "#094C42", dark: "#E6FBF6" },
    secondary: { light: "#215F56", dark: "#96D6CB" },
    zh: ["大好时光慢慢挥霍", "好日子，尽兴去玩", "把电量充到满格吧"],
    en: ["Full holiday mode on.", "Recharge to a hundred.", "Savor every slow hour."],
  },
  lastDayOff: {
    symbol: "moon.stars.fill",
    from: { light: "#EEEBF9", dark: "#1E1A2E" },
    to: { light: "#DDD6F3", dark: "#2C2442" },
    hero: { light: "#3D2B7A", dark: "#C7B8FF" },
    primary: { light: "#2E235C", dark: "#F2EFFF" },
    secondary: { light: "#4E427A", dark: "#BCB3DE" },
    zh: ["余额将尽，慢慢享受", "最后一口甜，慢慢吃", "趁还闲着，多发会呆"],
    en: ["Savor the final chapter.", "Stretch the last bit.", "One more unhurried day."],
  },
}

const LONG_BREAK = 3

export function moodOf(day: Day, specials: Specials, pattern: Pattern): Mood {
  const { workdays, start, end, length } = nextBreak(day.date, specials, pattern)
  if (day.off) {
    if (end === day.date && !isSingleDay(day, specials, pattern)) return "lastDayOff"
    return day.kind === "holiday" && !day.custom ? "holiday" : "weekend"
  }
  if (day.onDuty) return "duty"
  if (day.kind === "makeup" && !day.custom) return "makeup"
  if (workdays > 1) return "calm"
  const isPlainWeekend = length < LONG_BREAK && [0, 6].includes(weekday(start)) && !specials[start] && !specials[addDays(start, 1)]?.off
  return isPlainWeekend ? "weekendAhead" : "breakAhead"
}

// One day off between two workdays, such as the only day of a one-day weekend.
function isSingleDay({ date }: Day, specials: Specials, pattern: Pattern): boolean {
  return !describeDay(addDays(date, -1), specials, pattern).off && !describeDay(addDays(date, 1), specials, pattern).off
}

export function lineFor(mood: Mood, date: string): string {
  const lines = isChinese ? LOOKS[mood].zh : LOOKS[mood].en
  return lines[Math.abs(daysBetween("2026-01-01", date)) % lines.length]
}

export function gradientOf({ from, to }: Look) {
  const gradient = (scheme: "light" | "dark") => ({
    gradient: [
      { color: from[scheme], location: 0 },
      { color: to[scheme], location: 1 },
    ],
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 1, y: 1 },
  })
  return { light: gradient("light"), dark: gradient("dark") }
}
