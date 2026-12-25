// FlipCal · 农历 / 节气 / 生肖（纯函数，无网络、无 Storage）
//
// 农历换算：内嵌 1900–2100 通行农历数据表（每年一个整数，编码闰月位置与各月大小），
// 这是历法事实数据；换算逻辑为本项目自行实现。基准日 1900-01-31 = 农历 1900 年正月初一。
// 节气：太阳视黄经近似算法求交节时刻，取北京时间（UTC+8）日期；只作展示，
// 个别年份交节时刻贴近午夜时可能差一天。
// 农历 / 节气 / 生肖只作展示，不参与任何倒计时逻辑。

/**
 * 1900–2100 每年一个整数：
 * - 低 4 位：闰月月份（0 = 无闰月）
 * - 第 16 位（0x10000）：闰月是否大月（30 天）
 * - 第 15..4 位：正月到腊月是否大月（0x8000 >> 月份）
 */
const LUNAR_INFO: number[] = [
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
  0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
  0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
  0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
  0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0,
  0x0a2e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
  0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
  0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
  0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
  0x0d520,
];

export const LUNAR_MIN_YEAR = 1900;
export const LUNAR_MAX_YEAR = 2100;

const MONTH_NAMES = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月"];
const DAY_NAMES = [
  "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
];
const ZODIAC = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];
const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

export interface LunarDate {
  /** 农历年 */
  year: number;
  /** 农历月 1..12 */
  month: number;
  /** 农历日 1..30 */
  day: number;
  /** 是否闰月 */
  isLeap: boolean;
  /** 如「冬月」「闰六月」 */
  monthName: string;
  /** 如「十七」「初一」 */
  dayName: string;
  /** 生肖，如「马」 */
  zodiac: string;
  /** 干支，如「丙午」 */
  ganZhi: string;
  /** 如「丙午马年 · 冬月十七」 */
  text: string;
  /** 如「冬月十七」 */
  shortText: string;
}

interface MonthSlice {
  month: number;
  isLeap: boolean;
  days: number;
}

/** 某农历年的月份序列（含闰月，顺序即实际先后） */
export function lunarMonths(year: number): MonthSlice[] {
  const info = LUNAR_INFO[year - LUNAR_MIN_YEAR];
  if (info == null) return [];
  const leapMonth = info & 0xf;
  const out: MonthSlice[] = [];
  for (let m = 1; m <= 12; m++) {
    out.push({ month: m, isLeap: false, days: (info & (0x10000 >> m)) !== 0 ? 30 : 29 });
    if (m === leapMonth) {
      out.push({ month: m, isLeap: true, days: (info & 0x10000) !== 0 ? 30 : 29 });
    }
  }
  return out;
}

/** 某农历年总天数 */
export function lunarYearDays(year: number): number {
  return lunarMonths(year).reduce((a, x) => a + x.days, 0);
}

/** 生肖（按农历年） */
export function zodiacOf(lunarYear: number): string {
  return ZODIAC[(((lunarYear - 4) % 12) + 12) % 12];
}

/** 干支（按农历年） */
export function ganZhiOf(lunarYear: number): string {
  const s = (((lunarYear - 4) % 10) + 10) % 10;
  const b = (((lunarYear - 4) % 12) + 12) % 12;
  return STEMS[s] + BRANCHES[b];
}

/**
 * 公历 → 农历。入参为公历年月日（本地日期口径）。
 * 超出数据表范围（1900-01-31 之前、2101-01-28 之后）返回 null，不抛异常。
 */
export function lunarFromSolar(year: number, month: number, day: number): LunarDate | null {
  const base = Date.UTC(1900, 0, 31);
  const target = Date.UTC(year, month - 1, day);
  if (!isFinite(target)) return null;
  let offset = Math.round((target - base) / 86400000);
  if (offset < 0) return null;
  let y = LUNAR_MIN_YEAR;
  while (y <= LUNAR_MAX_YEAR) {
    const total = lunarYearDays(y);
    if (offset < total) break;
    offset -= total;
    y++;
  }
  if (y > LUNAR_MAX_YEAR) return null;
  for (const slice of lunarMonths(y)) {
    if (offset < slice.days) {
      const monthName = (slice.isLeap ? "闰" : "") + MONTH_NAMES[slice.month - 1];
      const dayName = DAY_NAMES[offset];
      const zodiac = zodiacOf(y);
      const ganZhi = ganZhiOf(y);
      return {
        year: y,
        month: slice.month,
        day: offset + 1,
        isLeap: slice.isLeap,
        monthName,
        dayName,
        zodiac,
        ganZhi,
        text: `${ganZhi}${zodiac}年 · ${monthName}${dayName}`,
        shortText: `${monthName}${dayName}`,
      };
    }
    offset -= slice.days;
  }
  return null;
}

/** 公历日期字符串 "YYYY-MM-DD" → 农历 */
export function lunarFromDateStr(date: string): LunarDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  if (!m) return null;
  return lunarFromSolar(Number(m[1]), Number(m[2]), Number(m[3]));
}

// ---------------------------------------------------------------------------
// 节气（太阳视黄经近似算法）
// ---------------------------------------------------------------------------

export interface SolarTerm {
  name: string;
  /** 太阳视黄经（度） */
  longitude: number;
  /** 公历月 */
  month: number;
  /** 公历日（北京时间） */
  day: number;
  /** "YYYY-MM-DD" */
  date: string;
}

/** 二十四节气：名称、视黄经、常年大致公历日期（用于求解初值） */
const TERM_DEFS: { name: string; longitude: number; month: number; day: number }[] = [
  { name: "小寒", longitude: 285, month: 1, day: 5 },
  { name: "大寒", longitude: 300, month: 1, day: 20 },
  { name: "立春", longitude: 315, month: 2, day: 4 },
  { name: "雨水", longitude: 330, month: 2, day: 19 },
  { name: "惊蛰", longitude: 345, month: 3, day: 5 },
  { name: "春分", longitude: 0, month: 3, day: 20 },
  { name: "清明", longitude: 15, month: 4, day: 5 },
  { name: "谷雨", longitude: 30, month: 4, day: 20 },
  { name: "立夏", longitude: 45, month: 5, day: 5 },
  { name: "小满", longitude: 60, month: 5, day: 21 },
  { name: "芒种", longitude: 75, month: 6, day: 5 },
  { name: "夏至", longitude: 90, month: 6, day: 21 },
  { name: "小暑", longitude: 105, month: 7, day: 7 },
  { name: "大暑", longitude: 120, month: 7, day: 23 },
  { name: "立秋", longitude: 135, month: 8, day: 7 },
  { name: "处暑", longitude: 150, month: 8, day: 23 },
  { name: "白露", longitude: 165, month: 9, day: 7 },
  { name: "秋分", longitude: 180, month: 9, day: 23 },
  { name: "寒露", longitude: 195, month: 10, day: 8 },
  { name: "霜降", longitude: 210, month: 10, day: 23 },
  { name: "立冬", longitude: 225, month: 11, day: 7 },
  { name: "小雪", longitude: 240, month: 11, day: 22 },
  { name: "大雪", longitude: 255, month: 12, day: 7 },
  { name: "冬至", longitude: 270, month: 12, day: 22 },
];

function norm360(x: number): number {
  return ((x % 360) + 360) % 360;
}

/** 太阳视黄经（度），Meeus 低精度公式，误差约 0.01 度 */
function sunApparentLongitude(unixMs: number): number {
  const jd = unixMs / 86400000 + 2440587.5;
  const t = (jd - 2451545.0) / 36525;
  const l0 = norm360(280.46646 + t * (36000.76983 + 0.0003032 * t));
  const m = norm360(357.52911 + t * (35999.05029 - 0.0001537 * t));
  const mRad = (m * Math.PI) / 180;
  const c =
    (1.914602 - t * (0.004817 + 0.000014 * t)) * Math.sin(mRad) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * mRad) +
    0.000289 * Math.sin(3 * mRad);
  const trueLongitude = l0 + c;
  const omega = 125.04 - 1934.136 * t;
  return norm360(trueLongitude - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180));
}

/** 黄经差（带符号，-180..180） */
function longitudeDiff(unixMs: number, target: number): number {
  let d = norm360(sunApparentLongitude(unixMs) - target);
  if (d > 180) d -= 360;
  return d;
}

/** 某年全部二十四节气（北京时间日期） */
export function solarTermsOfYear(year: number): SolarTerm[] {
  return TERM_DEFS.map((def) => {
    // 在常年日期前后 10 天内二分求交节时刻
    let lo = Date.UTC(year, def.month - 1, def.day) - 10 * 86400000;
    let hi = Date.UTC(year, def.month - 1, def.day) + 10 * 86400000;
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2;
      if (longitudeDiff(mid, def.longitude) < 0) lo = mid;
      else hi = mid;
    }
    const cst = new Date((lo + hi) / 2 + 8 * 3600000);
    const month = cst.getUTCMonth() + 1;
    const day = cst.getUTCDate();
    const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { name: def.name, longitude: def.longitude, month, day, date };
  });
}

/** 某公历日是否为节气日，是则返回节气名 */
export function solarTermOn(year: number, month: number, day: number): string | null {
  const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const hit = solarTermsOfYear(year).find((t) => t.date === date);
  return hit ? hit.name : null;
}

/** 下一个节气（含今天），跨年自动取下一年小寒 */
export function nextSolarTerm(date: string): SolarTerm | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? "");
  if (!m) return null;
  const year = Number(m[1]);
  const hit = solarTermsOfYear(year).find((t) => t.date >= date);
  if (hit) return hit;
  const next = solarTermsOfYear(year + 1);
  return next.length ? next[0] : null;
}
