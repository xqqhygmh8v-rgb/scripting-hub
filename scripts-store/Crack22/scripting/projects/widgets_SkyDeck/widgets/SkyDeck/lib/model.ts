// SkyDeck · 视图模型与观星指数（纯函数，不联网、不读 Storage）

import { sunDay, sunCurve, sunAltitude, localParts, type SunDay, type CurvePoint } from "./astro";
import { moonPhase, moonTimes, type MoonPhase, type MoonTimes } from "./moon";
import { meteorInfo, type MeteorInfo } from "./astro-tables";

export interface Place {
  name: string;
  lat: number;
  lon: number;
  /** IANA 时区，如 Asia/Shanghai */
  timezone: string;
}

/** 默认位置（未设置时用北京，保证组件开箱有内容；主脚本页会提示改城市） */
export const DEFAULT_PLACE: Place = { name: "北京", lat: 39.9042, lon: 116.4074, timezone: "Asia/Shanghai" };

export interface CloudHour {
  /** 当地时间 ISO（无时区后缀），如 2026-12-25T18:00 */
  time: string;
  /** 云量 0–100（%） */
  cloud: number;
  /** 降水概率 0–100（%），接口缺失时为 null */
  precipProb: number | null;
}

export interface TideHour {
  /** 当地时间 ISO（无时区后缀），如 2026-12-25T18:00 */
  time: string;
  /** 海平面高度（米，相对平均海平面 MSL，可为负） */
  height: number;
}

export interface Snapshot {
  place: Place;
  /** 云量抓取时刻（ms）；从未成功抓过为 0 */
  fetchedAt: number;
  /** 逐小时云量预报；null = 没有可用云量（从未成功或位置已变更） */
  cloud: CloudHour[] | null;
  /** 最近一次云量抓取失败原因（成功后清空） */
  cloudError?: string;
  /** 逐小时海平面高度（潮汐开关开启且沿海有数据时）；null/缺失 = 无潮汐数据 */
  tide?: TideHour[] | null;
  /** 最近一次潮汐抓取失败原因 */
  tideError?: string;
}

export type Grade = "excellent" | "fair" | "poor" | "offline";

/**
 * 观星指数（可解释规则，README 与主脚本页同步说明）：
 * - 优：今晚平均云量 < 30% 且月相照度 < 20%
 * - 一般：平均云量 30–60%，或云量低但月光强（照度 ≥ 20%）
 * - 差：平均云量 > 60%
 * - 离线：没有可用云量数据
 */
export function stargazingGrade(avgCloud: number | null, illumination: number): Grade {
  if (avgCloud == null || !isFinite(avgCloud)) return "offline";
  if (avgCloud > 60) return "poor";
  if (avgCloud < 30 && illumination < 0.2) return "excellent";
  return "fair";
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function dateISO(y: number, mo: number, d: number): string {
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** 日期加减天（用 UTC 算，避免本地时区干扰） */
export function addDays(y: number, mo: number, d: number, delta: number): { y: number; mo: number; d: number } {
  const dt = new Date(Date.UTC(y, mo - 1, d + delta));
  return { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export interface TonightWindow {
  /** 窗口起止（当地 ISO 字符串，可直接与 CloudHour.time 比较） */
  startISO: string;
  endISO: string;
  hours: CloudHour[];
  avgCloud: number | null;
  maxPrecipProb: number | null;
  /** 云量 < 30% 的最长连续时段（观星窗口），没有则为 null */
  best: { startISO: string; endISO: string } | null;
}

/**
 * 今晚窗口：傍晚 max(18:00, 日落) 至次日 04:00。
 * 凌晨 04:00 前打开时，「今晚」指昨晚开始的那一夜。
 */
export function tonightWindow(
  cloud: CloudHour[] | null,
  y: number,
  mo: number,
  d: number,
  localMinutes: number,
  sunsetMin: number | null,
): TonightWindow {
  const evening = localMinutes < 4 * 60 ? addDays(y, mo, d, -1) : { y, mo, d };
  const startMin = Math.max(18 * 60, sunsetMin ?? 18 * 60);
  const startISO = `${dateISO(evening.y, evening.mo, evening.d)}T${pad(Math.floor(startMin / 60) % 24)}:${pad(Math.floor(startMin % 60))}`;
  const next = addDays(evening.y, evening.mo, evening.d, 1);
  const endISO = `${dateISO(next.y, next.mo, next.d)}T04:00`;

  const hours = (cloud ?? []).filter((h) => h.time >= startISO && h.time < endISO);
  let avgCloud: number | null = null;
  let maxPrecipProb: number | null = null;
  if (hours.length > 0) {
    avgCloud = hours.reduce((s, h) => s + h.cloud, 0) / hours.length;
    const probs = hours.map((h) => h.precipProb).filter((p): p is number => p != null);
    maxPrecipProb = probs.length ? Math.max(...probs) : null;
  }

  // 最长连续低云时段（逐小时相邻才算连续）
  let best: TonightWindow["best"] = null;
  let runStart = -1;
  let runLen = 0;
  let bestLen = 0;
  for (let i = 0; i <= hours.length; i++) {
    const ok = i < hours.length && hours[i].cloud < 30;
    if (ok) {
      if (runStart < 0) runStart = i;
      runLen++;
    } else {
      if (runLen > bestLen && runStart >= 0) {
        bestLen = runLen;
        best = { startISO: hours[runStart].time, endISO: hours[i - 1].time };
      }
      runStart = -1;
      runLen = 0;
    }
  }

  return { startISO, endISO, hours, avgCloud, maxPrecipProb, best };
}

export interface TideExtreme {
  kind: "high" | "low";
  /** 当地分钟数（抛物线插值后的极值时刻） */
  min: number;
  /** 潮高（米，相对 MSL） */
  height: number;
}

/**
 * 由逐小时海平面高度求今日高/低潮（纯函数）。
 * 找离散极值点后用相邻三点抛物线插值细化时刻与潮高；
 * 极值须落在今日（当地日期）内，边缘极值借昨日/明日点插值。
 * 数据不足（<3 点或今日无覆盖）返回空数组——调用方据此提示无数据，不编假潮汐。
 */
export function tideExtremes(tide: TideHour[] | null | undefined, y: number, mo: number, d: number): TideExtreme[] {
  if (!tide || tide.length < 3) return [];
  const today = dateISO(y, mo, d);
  const pts = tide
    .map((h) => ({ date: h.time.slice(0, 10), min: Number(h.time.slice(11, 13)) * 60 + Number(h.time.slice(14, 16) || 0), height: h.height }))
    .filter((p) => isFinite(p.min) && isFinite(p.height));
  // 转成相对今日 00:00 的分钟轴（昨日为负、明日 >1440）
  const dayMs = Date.UTC(y, mo - 1, d);
  const axis = pts.map((p) => {
    const [yy, mm, dd] = p.date.split("-").map(Number);
    return { t: (Date.UTC(yy, mm - 1, dd) - dayMs) / 60000 + p.min, height: p.height };
  }).sort((a, b) => a.t - b.t);
  if (!axis.some((p) => p.t >= 0 && p.t < 1440)) return [];

  const out: TideExtreme[] = [];
  for (let i = 1; i < axis.length - 1; i++) {
    const a = axis[i - 1], b = axis[i], c = axis[i + 1];
    const isHigh = b.height >= a.height && b.height > c.height;
    const isLow = b.height <= a.height && b.height < c.height;
    if (!isHigh && !isLow) continue;
    // 三点抛物线顶点（等距近似下用拉格朗日求顶点偏移）
    const denom = a.height - 2 * b.height + c.height;
    let t = b.t;
    let height = b.height;
    if (denom !== 0) {
      const dt = (c.t - a.t) / 2;
      const offset = (dt * (a.height - c.height)) / (2 * denom);
      if (isFinite(offset) && Math.abs(offset) <= dt) {
        t = b.t + offset;
        height = b.height - ((a.height - c.height) ** 2) / (8 * denom);
      }
    }
    if (t >= 0 && t < 1440) out.push({ kind: isHigh ? "high" : "low", min: t, height });
  }
  void today;
  return out;
}

export interface SkyModel {
  place: Place;
  /** 是否在用默认位置（用户还没设置过） */
  isDefaultPlace: boolean;
  now: number;
  /** 当地日期与分钟数 */
  local: { y: number; mo: number; d: number; minutes: number; tzOffsetMin: number };
  sun: SunDay;
  curve: CurvePoint[];
  /** 当前太阳高度角（度） */
  sunAltNow: number;
  moon: MoonPhase;
  /** 今日月出/月落（本地计算） */
  moonTimes: MoonTimes;
  /** 流星雨：今晚活跃 / 下一场极大 */
  meteor: MeteorInfo;
  /** 潮汐开关是否开启 */
  tideEnabled: boolean;
  /** 今日高低潮（开关开启且有数据时非空） */
  tide: TideExtreme[];
  /** 潮汐开关开启但无可用数据（内陆网格/接口失败） */
  tideNoData: boolean;
  tonight: TonightWindow;
  grade: Grade;
  /** 云量是否离线（无数据 / 抓取失败 / 窗口无覆盖） */
  cloudOffline: boolean;
  fetchedAt: number;
}

/** 云量快照超过这个时长视为过期（仍显示旧云量条，但指数标离线） */
export const CLOUD_STALE_MS = 12 * 60 * 60 * 1000;

export function buildModel(
  snapshot: Snapshot | null,
  place: Place,
  isDefaultPlace: boolean,
  now: number,
  opts?: { tideEnabled?: boolean },
): SkyModel {
  const local = localParts(now, place.timezone);
  const sun = sunDay(place.lat, place.lon, local.y, local.mo, local.d, local.tzOffsetMin);
  const curve = sunCurve(place.lat, place.lon, local.y, local.mo, local.d, local.tzOffsetMin, 30);
  const moon = moonPhase(now);
  const mt = moonTimes(place.lat, place.lon, local.y, local.mo, local.d, local.tzOffsetMin);
  const meteor = meteorInfo(local.y, local.mo, local.d);
  const tideEnabled = !!opts?.tideEnabled;
  const snapTide =
    tideEnabled && snapshot && snapshot.place.lat === place.lat && snapshot.place.lon === place.lon
      ? snapshot.tide ?? null
      : null;
  const tide = tideEnabled ? tideExtremes(snapTide, local.y, local.mo, local.d) : [];

  // 快照位置与当前设置不一致时，旧云量作废（避免拿北京的云量算上海）
  const snapCloud =
    snapshot && snapshot.place.lat === place.lat && snapshot.place.lon === place.lon ? snapshot.cloud : null;
  const tonight = tonightWindow(snapCloud, local.y, local.mo, local.d, local.minutes, sun.sunsetMin);

  const stale = !snapshot || snapshot.fetchedAt === 0 || now - snapshot.fetchedAt > CLOUD_STALE_MS;
  const cloudOffline = tonight.avgCloud == null || stale || !!snapshot?.cloudError;
  const grade = cloudOffline ? "offline" : stargazingGrade(tonight.avgCloud, moon.illumination);

  return {
    place,
    isDefaultPlace,
    now,
    local,
    sun,
    curve,
    sunAltNow: sunAltitude(place.lat, place.lon, now),
    moon,
    moonTimes: mt,
    meteor,
    tideEnabled,
    tide,
    tideNoData: tideEnabled && tide.length === 0,
    tonight,
    grade,
    cloudOffline,
    fetchedAt: snapshot?.fetchedAt ?? 0,
  };
}

/** 换位置时立即写入的快照：新位置 + 无云量（旧位置云量作废，指数先标离线，
 * 云量拉回后再覆盖）。保证组件一刷新就显示新地点，不会停在旧地点/默认北京。 */
export function snapshotForPlaceChange(place: Place): Snapshot {
  return { place: { ...place }, fetchedAt: 0, cloud: null };
}

/** 示意数据快照（预览用，绝不写 Storage）：北京 + 一段先多云后转晴的假云量 */
export function makeDemoSnapshot(now: number): Snapshot {
  const local = localParts(now, DEFAULT_PLACE.timezone);
  const cloud: CloudHour[] = [];
  const pattern = [72, 64, 55, 44, 32, 22, 15, 10, 8, 12, 18, 25, 30, 28, 20, 14];
  for (let i = 0; i < pattern.length; i++) {
    const day = addDays(local.y, local.mo, local.d, Math.floor((16 + i) / 24));
    const hh = (16 + i) % 24;
    cloud.push({
      time: `${dateISO(day.y, day.mo, day.d)}T${pad(hh)}:00`,
      cloud: pattern[i],
      precipProb: Math.max(0, Math.round(pattern[i] / 4)),
    });
  }
  // 示意潮汐：一条正弦海平面曲线（预览大号潮汐行用，绝不写 Storage）
  const tide: TideHour[] = [];
  for (let i = -2; i < 26; i++) {
    const day = addDays(local.y, local.mo, local.d, Math.floor(i / 24));
    const hh = ((i % 24) + 24) % 24;
    tide.push({
      time: `${dateISO(day.y, day.mo, day.d)}T${pad(hh)}:00`,
      height: Math.round(Math.sin((i / 12.42) * 2 * Math.PI) * 140) / 100,
    });
  }
  return { place: { ...DEFAULT_PLACE }, fetchedAt: now, cloud, tide };
}
