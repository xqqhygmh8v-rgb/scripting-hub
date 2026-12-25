// SkyDeck · 月相计算（纯函数）
// 用朔望月周期推算月龄与照度：已知新月 2000-01-06 18:14 UTC 为起点，
// 周期 29.530588853 天。照度误差约 ±1%，足够组件展示与观星指数分档。

/** 朔望月周期（天） */
export const SYNODIC_DAYS = 29.530588853;

/** 已知新月时刻（2000-01-06 18:14 UTC） */
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

export interface MoonPhase {
  /** 月龄（天，0 = 新月） */
  ageDays: number;
  /** 照亮比例 0–1 */
  illumination: number;
  /** 相位序号 0–7：0 新月 1 娥眉月 2 上弦月 3 盈凸月 4 满月 5 亏凸月 6 下弦月 7 残月 */
  phaseIndex: number;
  /** 是否盈（月亮在变圆） */
  waxing: boolean;
  /** 周期进度 0–1（0 新月，0.5 满月） */
  progress: number;
}

export function moonPhase(utcMs: number): MoonPhase {
  const days = (utcMs - KNOWN_NEW_MOON_MS) / 86400000;
  const progress = ((days / SYNODIC_DAYS) % 1 + 1) % 1;
  const ageDays = progress * SYNODIC_DAYS;
  const illumination = (1 - Math.cos(2 * Math.PI * progress)) / 2;
  const phaseIndex = Math.floor(progress * 8 + 0.5) % 8;
  return {
    ageDays,
    illumination,
    phaseIndex,
    waxing: progress < 0.5,
    progress,
  };
}

// ---------------------------------------------------------------------------
// 月出 / 月落（本地纯函数）
// 月球地心位置用 Schlyter《How to compute planetary positions》的轨道根数 +
// 主要摄动项（黄经精度约角分级），再算地平高度角，在当地一天内采样找过零点
// 二分求解。月出/月落定义（Meeus）：月球上边缘与地平线相切，含大气折射，
// 即月心地平高度 h0 = 0.7275×地平视差 − 34′（约 +0.125°，随地月距离变化）。
// ---------------------------------------------------------------------------

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

function norm360(x: number): number {
  return ((x % 360) + 360) % 360;
}
function sind(x: number): number { return Math.sin(x * RAD); }
function cosd(x: number): number { return Math.cos(x * RAD); }

interface MoonPos {
  /** 赤经（度） */
  ra: number;
  /** 赤纬（度） */
  dec: number;
  /** 地月距离（地球半径） */
  distER: number;
}

/** 月球地心赤经/赤纬/距离（Schlyter 算法，含主要摄动项） */
function moonPosition(utcMs: number): MoonPos {
  const jd = utcMs / 86400000 + 2440587.5;
  const d = jd - 2451543.5; // 2000 Jan 0.0 起的天数
  // 月球轨道根数
  const N = norm360(125.1228 - 0.0529538083 * d);
  const i = 5.1454;
  const w = norm360(318.0634 + 0.1643573223 * d);
  const a = 60.2666;
  const e = 0.0549;
  const M = norm360(115.3654 + 13.0649929509 * d);
  // 太阳平近点角与平黄经（摄动项用）
  const Ms = norm360(356.047 + 0.9856002585 * d);
  const ws = 282.9404 + 0.0000470935 * d;
  const Ls = norm360(Ms + ws);
  const Lm = norm360(N + w + M);
  const D = norm360(Lm - Ls); // 月日平黄经差
  const F = norm360(Lm - N); // 纬度幅角

  // 偏近点角（迭代）
  let E = M + DEG * e * sind(M) * (1 + e * cosd(M));
  for (let k = 0; k < 3; k++) {
    E = E - (E - DEG * e * sind(E) - M) / (1 - e * cosd(E));
  }
  const xv = a * (cosd(E) - e);
  const yv = a * (Math.sqrt(1 - e * e) * sind(E));
  const v = norm360(Math.atan2(yv, xv) * DEG);
  let r = Math.sqrt(xv * xv + yv * yv);

  // 黄道坐标
  const u = (v + w) * RAD;
  const xh = r * (cosd(N) * Math.cos(u) - sind(N) * Math.sin(u) * cosd(i));
  const yh = r * (sind(N) * Math.cos(u) + cosd(N) * Math.sin(u) * cosd(i));
  const zh = r * (Math.sin(u) * sind(i));
  let lon = norm360(Math.atan2(yh, xh) * DEG);
  let latEcl = Math.atan2(zh, Math.sqrt(xh * xh + yh * yh)) * DEG;

  // 主要摄动项
  lon +=
    -1.274 * sind(M - 2 * D) + 0.658 * sind(2 * D) - 0.186 * sind(Ms) -
    0.059 * sind(2 * M - 2 * D) - 0.057 * sind(M - 2 * D + Ms) +
    0.053 * sind(M + 2 * D) + 0.046 * sind(2 * D - Ms) + 0.041 * sind(M - Ms) -
    0.035 * sind(D) - 0.031 * sind(M + Ms) - 0.015 * sind(2 * F - 2 * D) +
    0.011 * sind(M - 4 * D);
  latEcl +=
    -0.173 * sind(F - 2 * D) - 0.055 * sind(M - F - 2 * D) -
    0.046 * sind(M + F - 2 * D) + 0.033 * sind(F + 2 * D) + 0.017 * sind(2 * M + F);
  r += -0.58 * cosd(M - 2 * D) - 0.46 * cosd(2 * D);

  // 黄道 → 赤道
  const obl = 23.4393 - 0.0000003563 * d;
  const xe = r * cosd(lon) * cosd(latEcl);
  const ye = r * (sind(lon) * cosd(latEcl) * cosd(obl) - sind(latEcl) * sind(obl));
  const ze = r * (sind(lon) * cosd(latEcl) * sind(obl) + sind(latEcl) * cosd(obl));
  return {
    ra: norm360(Math.atan2(ye, xe) * DEG),
    dec: Math.atan2(ze, Math.sqrt(xe * xe + ye * ye)) * DEG,
    distER: r,
  };
}

/** 格林尼治平恒星时（度） */
function gmstDeg(utcMs: number): number {
  const jd = utcMs / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  return norm360(
    280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * t * t - (t * t * t) / 38710000,
  );
}

/**
 * 月心地平高度角（度，地心坐标；视差已折进 moonTimes 的 h0 阈值，
 * 故这里不做站心修正，与 Meeus 月出月落定义一致）。
 */
export function moonAltitude(lat: number, lon: number, utcMs: number): number {
  const pos = moonPosition(utcMs);
  const ha = (gmstDeg(utcMs) + lon - pos.ra) * RAD;
  const latRad = lat * RAD;
  const decRad = pos.dec * RAD;
  const sinAlt = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(ha);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * DEG;
}

/** 月出/月落阈值高度 h0（度）：0.7275×地平视差 − 34′ 折射 */
function moonHorizonAlt(utcMs: number): number {
  const parallax = Math.asin(1 / moonPosition(utcMs).distER) * DEG;
  return 0.7275 * parallax - 34 / 60;
}

export interface MoonTimes {
  /** 月出当地分钟数；当天无月出为 null */
  riseMin: number | null;
  /** 月落当地分钟数；当天无月落为 null */
  setMin: number | null;
}

/**
 * 某地某日（当地日期 y-mo-d）的月出/月落。
 * 每 10 分钟采样高度角与 h0 之差，变号区间二分求解（精度远小于 1 分钟）。
 * 月球每天推迟约 50 分钟升起，故约每月有一天无月出、一天无月落，返回 null。
 */
export function moonTimes(
  lat: number,
  lon: number,
  y: number,
  mo: number,
  d: number,
  tzOffsetMin: number,
): MoonTimes {
  const baseUtc = Date.UTC(y, mo - 1, d) - tzOffsetMin * 60000;
  const f = (min: number) => {
    const utcMs = baseUtc + min * 60000;
    return moonAltitude(lat, lon, utcMs) - moonHorizonAlt(utcMs);
  };
  let riseMin: number | null = null;
  let setMin: number | null = null;
  let prevMin = 0;
  let prevF = f(0);
  for (let min = 10; min <= 1440; min += 10) {
    const curF = f(min);
    if ((prevF < 0 && curF >= 0) || (prevF >= 0 && curF < 0)) {
      let lo = prevMin;
      let hi = min;
      const rising = curF > prevF;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2;
        const fm = f(mid);
        if ((fm < 0) === (prevF < 0)) lo = mid;
        else hi = mid;
      }
      const at = (lo + hi) / 2;
      if (rising && riseMin == null) riseMin = at;
      if (!rising && setMin == null) setMin = at;
    }
    prevMin = min;
    prevF = curF;
  }
  return { riseMin, setMin };
}
