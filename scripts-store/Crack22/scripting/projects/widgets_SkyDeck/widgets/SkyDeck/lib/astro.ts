// SkyDeck · 太阳天文计算（纯函数，NOAA 太阳位置算法）
// 全部本地计算，零依赖。时刻以「当地分钟数」表示（0 = 当地 00:00，可超出 0–1440，
// 显示时取模），时区偏移由调用方按位置时区算好传入（见 tzOffsetMinutes）。

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

function norm360(x: number): number {
  return ((x % 360) + 360) % 360;
}

/** 儒略日（UTC 毫秒 → JD） */
export function julianDay(utcMs: number): number {
  return utcMs / 86400000 + 2440587.5;
}

interface SolarParams {
  /** 均时差（分钟） */
  eqTime: number;
  /** 太阳赤纬（弧度） */
  decl: number;
}

/** NOAA 算法：由儒略日算均时差与太阳赤纬 */
function solarParams(jd: number): SolarParams {
  const t = (jd - 2451545.0) / 36525; // 儒略世纪
  const meanLong = norm360(280.46646 + t * (36000.76983 + 0.0003032 * t));
  const meanAnom = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const ecc = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const mRad = meanAnom * RAD;
  const eqCenter =
    Math.sin(mRad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mRad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mRad) * 0.000289;
  const trueLong = meanLong + eqCenter;
  const omega = 125.04 - 1934.136 * t;
  const apparentLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const meanObliq = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliqCorr = meanObliq + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(obliqCorr * RAD) * Math.sin(apparentLong * RAD));
  const varY = Math.tan((obliqCorr / 2) * RAD) ** 2;
  const l0Rad = meanLong * RAD;
  const eqTime =
    4 *
    DEG *
    (varY * Math.sin(2 * l0Rad) -
      2 * ecc * Math.sin(mRad) +
      4 * ecc * varY * Math.sin(mRad) * Math.cos(2 * l0Rad) -
      0.5 * varY * varY * Math.sin(4 * l0Rad) -
      1.25 * ecc * ecc * Math.sin(2 * mRad));
  return { eqTime, decl };
}

/**
 * 太阳到达某天顶角的当地分钟数。
 * zenith：日出日落 90.833°（含折射与太阳视半径），民用晨昏暮光 96°，
 * 黄金时刻边界（太阳高度 +6°）84°。极昼/极夜（够不到该天顶角）返回 null。
 */
function eventMinutes(
  lat: number,
  lon: number,
  y: number,
  mo: number,
  d: number,
  tzOffsetMin: number,
  zenith: number,
  morning: boolean,
): number | null {
  const latRad = lat * RAD;
  // 先以当地正午估算，再用事件时刻的参数迭代一次，提高精度
  let guessUtcMin = 720 - tzOffsetMin;
  for (let i = 0; i < 2; i++) {
    const utcMs = Date.UTC(y, mo - 1, d) + guessUtcMin * 60000;
    const { eqTime, decl } = solarParams(julianDay(utcMs));
    const cosHA =
      Math.cos(zenith * RAD) / (Math.cos(latRad) * Math.cos(decl)) -
      Math.tan(latRad) * Math.tan(decl);
    if (cosHA > 1 || cosHA < -1) return null;
    const ha = Math.acos(cosHA) * DEG; // 时角（度，正值）
    const solarNoonUtc = 720 - 4 * lon - eqTime;
    guessUtcMin = morning ? solarNoonUtc - 4 * ha : solarNoonUtc + 4 * ha;
  }
  return guessUtcMin + tzOffsetMin;
}

export interface SunDay {
  /** 民用晨光开始（太阳高度 -6°）当地分钟，极昼/极夜为 null */
  civilDawnMin: number | null;
  sunriseMin: number | null;
  /** 早晨黄金时刻结束（太阳高度升到 +6°） */
  goldenMorningEndMin: number | null;
  solarNoonMin: number;
  /** 傍晚黄金时刻开始（太阳高度降到 +6°） */
  goldenEveningStartMin: number | null;
  sunsetMin: number | null;
  /** 民用暮光结束（太阳高度 -6°） */
  civilDuskMin: number | null;
  /** 昼长（分钟）；极昼 1440、极夜 0 */
  dayLengthMin: number;
  polar: "day" | "night" | null;
}

/** 某地某日（当地日期 y-mo-d）的太阳事件表 */
export function sunDay(lat: number, lon: number, y: number, mo: number, d: number, tzOffsetMin: number): SunDay {
  const sunrise = eventMinutes(lat, lon, y, mo, d, tzOffsetMin, 90.833, true);
  const sunset = eventMinutes(lat, lon, y, mo, d, tzOffsetMin, 90.833, false);
  // 太阳正午：均时差在正午附近取值即可
  const noonUtcMs = Date.UTC(y, mo - 1, d, 12) - tzOffsetMin * 60000;
  const { eqTime } = solarParams(julianDay(noonUtcMs));
  const solarNoonMin = 720 - 4 * lon - eqTime + tzOffsetMin;

  let polar: SunDay["polar"] = null;
  let dayLengthMin: number;
  if (sunrise != null && sunset != null) {
    dayLengthMin = sunset - sunrise;
  } else {
    // 无日出日落：看正午太阳高度判断极昼还是极夜
    const alt = sunAltitude(lat, lon, noonUtcMs);
    polar = alt > -0.833 ? "day" : "night";
    dayLengthMin = polar === "day" ? 1440 : 0;
  }

  return {
    civilDawnMin: eventMinutes(lat, lon, y, mo, d, tzOffsetMin, 96, true),
    sunriseMin: sunrise,
    goldenMorningEndMin: eventMinutes(lat, lon, y, mo, d, tzOffsetMin, 84, true),
    solarNoonMin,
    goldenEveningStartMin: eventMinutes(lat, lon, y, mo, d, tzOffsetMin, 84, false),
    sunsetMin: sunset,
    civilDuskMin: eventMinutes(lat, lon, y, mo, d, tzOffsetMin, 96, false),
    dayLengthMin,
    polar,
  };
}

/** 某时刻太阳高度角（度，地平线下为负） */
export function sunAltitude(lat: number, lon: number, utcMs: number): number {
  const { eqTime, decl } = solarParams(julianDay(utcMs));
  const utcMin = ((utcMs / 60000) % 1440 + 1440) % 1440;
  // 真太阳时（分钟）→ 时角（度）
  const tst = (((utcMin + eqTime + 4 * lon) % 1440) + 1440) % 1440;
  const ha = (tst / 4 - 180) * RAD;
  const latRad = lat * RAD;
  const sinAlt = Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(ha);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * DEG;
}

export interface CurvePoint {
  /** 当地分钟数 */
  min: number;
  /** 太阳高度角（度） */
  alt: number;
}

/** 当日太阳高度曲线（每 stepMin 分钟一个点，含 0 与 1440 两端） */
export function sunCurve(
  lat: number,
  lon: number,
  y: number,
  mo: number,
  d: number,
  tzOffsetMin: number,
  stepMin = 30,
): CurvePoint[] {
  const pts: CurvePoint[] = [];
  const baseUtc = Date.UTC(y, mo - 1, d) - tzOffsetMin * 60000;
  for (let min = 0; min <= 1440; min += stepMin) {
    pts.push({ min, alt: sunAltitude(lat, lon, baseUtc + min * 60000) });
  }
  return pts;
}

/** 当地分钟数 → "07:34"（取模到一天内） */
export function formatMinutes(min: number | null): string {
  if (min == null || !isFinite(min)) return "--:--";
  const m = Math.round(((min % 1440) + 1440) % 1440);
  const hh = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** 昼长分钟 → "9h20m" */
export function formatDayLength(min: number): string {
  const m = Math.max(0, Math.round(min));
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}m`;
}

/**
 * IANA 时区在某时刻的 UTC 偏移（分钟，东正西负）。
 * 用 Intl 求，夏令时由系统时区数据库处理；时区无效返回 null。
 */
export function tzOffsetMinutes(timeZone: string, utcMs: number): number | null {
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts: Record<string, number> = {};
    for (const p of dtf.formatToParts(new Date(utcMs))) {
      if (p.type !== "literal") parts[p.type] = parseInt(p.value, 10);
    }
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    return Math.round((asUtc - utcMs) / 60000);
  } catch {
    return null;
  }
}

export interface LocalParts {
  y: number;
  mo: number;
  d: number;
  /** 当地分钟数（含小数秒忽略） */
  minutes: number;
  tzOffsetMin: number;
}

/**
 * 某时刻在位置时区下的当地日期与分钟数。
 * timeZone 无效时回落设备本地时区。
 */
export function localParts(utcMs: number, timeZone: string): LocalParts {
  const offset = tzOffsetMinutes(timeZone, utcMs);
  if (offset == null) {
    const dt = new Date(utcMs);
    return {
      y: dt.getFullYear(),
      mo: dt.getMonth() + 1,
      d: dt.getDate(),
      minutes: dt.getHours() * 60 + dt.getMinutes() + dt.getSeconds() / 60,
      tzOffsetMin: -dt.getTimezoneOffset(),
    };
  }
  const shifted = new Date(utcMs + offset * 60000);
  return {
    y: shifted.getUTCFullYear(),
    mo: shifted.getUTCMonth() + 1,
    d: shifted.getUTCDate(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() + shifted.getUTCSeconds() / 60,
    tzOffsetMin: offset,
  };
}
