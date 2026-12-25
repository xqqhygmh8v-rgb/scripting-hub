// SkyDeck · 流星雨年度表（本地静态数据，纯函数）
// 数据为 IMO 流星雨年历的常年近似值：活跃期与极大日期每年可有 ±1 天浮动，
// ZHR 为理想条件下天顶每时出现率，实际可见数受月光/光污染/辐射点高度影响。
// 日期用「月-日」表示，象限仪座跨年（12 月底至 1 月中）。

import type { Locale } from "./i18n";

export interface MeteorShower {
  id: string;
  /** 四语言名 */
  names: Record<Locale, string>;
  /** 辐射点星座（四语言） */
  constellation: Record<Locale, string>;
  /** 活跃期起止 [月, 日]（可跨年：start > end 表示跨年） */
  start: [number, number];
  end: [number, number];
  /** 极大日期 [月, 日]（常年近似） */
  peak: [number, number];
  /** 天顶每时出现率（理想值） */
  zhr: number;
}

export const METEOR_SHOWERS: MeteorShower[] = [
  {
    id: "quadrantids",
    names: { "zh-Hans": "象限仪座流星雨", "zh-Hant": "象限儀座流星雨", en: "Quadrantids", ja: "しぶんぎ座流星群" },
    constellation: { "zh-Hans": "牧夫座", "zh-Hant": "牧夫座", en: "Boötes", ja: "うしかい座" },
    start: [12, 28], end: [1, 12], peak: [1, 4], zhr: 110,
  },
  {
    id: "lyrids",
    names: { "zh-Hans": "天琴座流星雨", "zh-Hant": "天琴座流星雨", en: "Lyrids", ja: "こと座流星群" },
    constellation: { "zh-Hans": "天琴座", "zh-Hant": "天琴座", en: "Lyra", ja: "こと座" },
    start: [4, 14], end: [4, 30], peak: [4, 22], zhr: 18,
  },
  {
    id: "eta-aquariids",
    names: { "zh-Hans": "宝瓶座η流星雨", "zh-Hant": "寶瓶座η流星雨", en: "Eta Aquariids", ja: "みずがめ座η流星群" },
    constellation: { "zh-Hans": "宝瓶座", "zh-Hant": "寶瓶座", en: "Aquarius", ja: "みずがめ座" },
    start: [4, 19], end: [5, 28], peak: [5, 6], zhr: 50,
  },
  {
    id: "delta-aquariids",
    names: { "zh-Hans": "宝瓶座δ流星雨", "zh-Hant": "寶瓶座δ流星雨", en: "Delta Aquariids", ja: "みずがめ座δ流星群" },
    constellation: { "zh-Hans": "宝瓶座", "zh-Hant": "寶瓶座", en: "Aquarius", ja: "みずがめ座" },
    start: [7, 12], end: [8, 23], peak: [7, 30], zhr: 25,
  },
  {
    id: "perseids",
    names: { "zh-Hans": "英仙座流星雨", "zh-Hant": "英仙座流星雨", en: "Perseids", ja: "ペルセウス座流星群" },
    constellation: { "zh-Hans": "英仙座", "zh-Hant": "英仙座", en: "Perseus", ja: "ペルセウス座" },
    start: [7, 17], end: [8, 24], peak: [8, 13], zhr: 100,
  },
  {
    id: "orionids",
    names: { "zh-Hans": "猎户座流星雨", "zh-Hant": "獵戶座流星雨", en: "Orionids", ja: "オリオン座流星群" },
    constellation: { "zh-Hans": "猎户座", "zh-Hant": "獵戶座", en: "Orion", ja: "オリオン座" },
    start: [10, 2], end: [11, 7], peak: [10, 21], zhr: 20,
  },
  {
    id: "leonids",
    names: { "zh-Hans": "狮子座流星雨", "zh-Hant": "獅子座流星雨", en: "Leonids", ja: "しし座流星群" },
    constellation: { "zh-Hans": "狮子座", "zh-Hant": "獅子座", en: "Leo", ja: "しし座" },
    start: [11, 6], end: [11, 30], peak: [11, 17], zhr: 15,
  },
  {
    id: "geminids",
    names: { "zh-Hans": "双子座流星雨", "zh-Hant": "雙子座流星雨", en: "Geminids", ja: "ふたご座流星群" },
    constellation: { "zh-Hans": "双子座", "zh-Hant": "雙子座", en: "Gemini", ja: "ふたご座" },
    start: [12, 4], end: [12, 20], peak: [12, 14], zhr: 150,
  },
  {
    id: "ursids",
    names: { "zh-Hans": "小熊座流星雨", "zh-Hant": "小熊座流星雨", en: "Ursids", ja: "こぐま座流星群" },
    constellation: { "zh-Hans": "小熊座", "zh-Hant": "小熊座", en: "Ursa Minor", ja: "こぐま座" },
    start: [12, 17], end: [12, 26], peak: [12, 22], zhr: 10,
  },
];

/** 月日 → 可比较序数（闰年 2 月后整体平移不影响活跃判定精度） */
function ord(mo: number, d: number): number {
  return mo * 32 + d;
}

/** 某月日是否在该流星雨活跃期内（含跨年） */
export function isActiveOn(s: MeteorShower, mo: number, d: number): boolean {
  const x = ord(mo, d);
  const a = ord(s.start[0], s.start[1]);
  const b = ord(s.end[0], s.end[1]);
  return a <= b ? x >= a && x <= b : x >= a || x <= b;
}

export interface MeteorInfo {
  /** 今晚处于活跃期的流星雨（多个时取 ZHR 最高者），无则 null */
  active: MeteorShower | null;
  /** 下一场极大（极大日在今天或以后最近的一场） */
  next: MeteorShower;
  /** 距极大天数（0 = 今天极大） */
  daysToPeak: number;
  /** 极大日期（当地） */
  peakDate: { y: number; mo: number; d: number };
  /** 临近极大（≤3 天）或今晚活跃——组件提示行显示条件 */
  highlight: boolean;
}

/** 给定当地日期，算今晚活跃与下一场极大 */
export function meteorInfo(y: number, mo: number, d: number): MeteorInfo {
  const todayUtc = Date.UTC(y, mo - 1, d);
  const actives = METEOR_SHOWERS.filter((s) => isActiveOn(s, mo, d));
  const active = actives.length ? actives.reduce((a, b) => (b.zhr > a.zhr ? b : a)) : null;

  let next: MeteorShower = METEOR_SHOWERS[0];
  let daysToPeak = Infinity;
  let peakDate = { y, mo, d };
  for (const s of METEOR_SHOWERS) {
    for (const yy of [y, y + 1]) {
      const peakUtc = Date.UTC(yy, s.peak[0] - 1, s.peak[1]);
      const days = Math.round((peakUtc - todayUtc) / 86400000);
      if (days >= 0 && days < daysToPeak) {
        daysToPeak = days;
        next = s;
        peakDate = { y: yy, mo: s.peak[0], d: s.peak[1] };
      }
    }
  }
  return { active, next, daysToPeak, peakDate, highlight: active != null || daysToPeak <= 3 };
}
