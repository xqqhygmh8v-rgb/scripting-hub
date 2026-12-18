// StatusMetro · 存储 + 同步
// Storage 是 Scripting 的全局对象（不要 import）。数据用明文 JSON 保存。
// fetch 通过参数注入，测试里可替换为桩。

import { STATIONS, LINES, type StationDef } from "./config";
import {
  buildStationStatus,
  markFailed,
  parseStatusJson,
  parseUnresolved,
  parseComponentsForMaintenance,
  type Snapshot,
  type StationStatus,
} from "./status";
import { normalizeLangPref, type LangPref } from "./i18n";

export const KEY_SNAPSHOT = "statusmetro.snapshot.v1";
export const KEY_PREFS = "statusmetro.prefs.v1";

export interface Prefs {
  /** 站点表开关：domain -> 是否启用（默认全部启用） */
  enabled: Record<string, boolean>;
  /** 界面语言：auto（跟随系统）/ zh-Hans / zh-Hant / en / ja */
  lang: LangPref;
  /** 中号组件显示哪条线：0 = AI 线，1 = 开发线 */
  line: 0 | 1;
}

const DEFAULT_PREFS: Prefs = { enabled: {}, lang: "auto", line: 0 };

function storageGet<T>(key: string): T | null {
  try {
    const raw = Storage.get<T>(key);
    return raw ?? null;
  } catch {
    return null;
  }
}

function storageSet<T>(key: string, v: T): boolean {
  try {
    return Storage.set<T>(key, v) as boolean;
  } catch {
    return false;
  }
}

export function loadSnapshot(): Snapshot | null {
  const s = storageGet<Snapshot>(KEY_SNAPSHOT);
  if (!s || typeof s !== "object" || !s.stations) return null;
  return s;
}

export function saveSnapshot(s: Snapshot): void {
  storageSet(KEY_SNAPSHOT, s);
}


export function loadPrefs(): Prefs {
  const p = storageGet<any>(KEY_PREFS);
  if (!p || typeof p !== "object") return { ...DEFAULT_PREFS };
  return {
    enabled: p.enabled && typeof p.enabled === "object" ? p.enabled : {},
    lang: normalizeLangPref(p.lang),
    line: p.line === 1 ? 1 : 0,
  };
}

export function savePrefs(p: Prefs): void {
  storageSet(KEY_PREFS, p);
}

export type FetchLike = (url: string, init?: { headers?: Record<string, string>; timeout?: number }) => Promise<{ ok: boolean; status?: number; text?: () => Promise<string>; json?: () => Promise<any> }>;

/** 读取一个响应为 JSON（兼容 Scripting fetch 的 json() 与 text() 两种实现） */
async function readJson(res: any): Promise<any> {
  try {
    if (typeof res.json === "function") return await res.json();
  } catch {
    /* fallthrough to text */
  }
  try {
    if (typeof res.text === "function") return JSON.parse(await res.text());
  } catch {
    /* ignore */
  }
  return null;
}

/** 单站点的抓取 URL 列表（按顺序尝试） */
export function urlsFor(domain: string): { status: string; unresolved: string } {
  const base = `https://${domain}/api/v2`;
  return { status: `${base}/status.json`, unresolved: `${base}/incidents/unresolved.json` };
}

async function fetchWithTimeout(fetchFn: FetchLike, url: string, timeout = 9000): Promise<any> {
  let timer: any;
  const timeoutP = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeout);
  });
  try {
    const res: any = await Promise.race([fetchFn(url, { headers: { Accept: "application/json" }, timeout }), timeoutP]);
    if (!res) throw new Error("timeout");
    if (res.ok === false) throw new Error(`HTTP ${res.status ?? "?"}`);
    const j = await readJson(res);
    if (j == null) throw new Error("invalid JSON");
    return j;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface SyncResult {
  snapshot: Snapshot;
  /** 本次成功的站数 / 失败的域名 */
  ok: number;
  failed: string[];
  /** 每个站点的失败原因 */
  errors: Record<string, string>;
}

/**
 * 同步：抓所有启用站点的 status.json（并发 6），unresolved.json 只在有异常/大号用得上时抓。
 * 任何失败都不抛异常：失败的站沿用上一次快照里的数据（markFailed），没有就标 unknown。
 */
export async function syncAll(
  fetchFn: FetchLike,
  prev: Snapshot | null,
  prefs: Prefs,
  now: number = Date.now(),
  stations: StationDef[] = STATIONS,
): Promise<SyncResult> {
  const list = stations.filter((s) => prefs.enabled[s.domain] !== false);
  // 去重（换乘站只抓一次）
  const uniq = new Map<string, StationDef>();
  for (const s of list) if (!uniq.has(s.domain)) uniq.set(s.domain, s);
  const targets = [...uniq.values()];

  const stationsOut: Record<string, StationStatus> = {};
  const errors: Record<string, string> = {};
  let ok = 0;

  // 并发限制 6
  const queue = [...targets];
  const workers = new Array(Math.min(6, queue.length)).fill(0).map(async () => {
    while (queue.length) {
      const s = queue.shift()!;
      const u = urlsFor(s.domain);
      try {
        const statusJson = await fetchWithTimeout(fetchFn, u.status);
        const parsed = parseStatusJson(statusJson);
        if (!parsed) throw new Error("unexpected payload");
        // 只有异常时才去抓 incidents（省流量/时间），但指标正常时也抓一次看有没有漏报
        let unresolvedJson: any = null;
        try {
          unresolvedJson = await fetchWithTimeout(fetchFn, u.unresolved, 5000);
        } catch {
          unresolvedJson = null;
        }
        const st = buildStationStatus(s.domain, statusJson, unresolvedJson, now);
        if (!st) throw new Error("unexpected payload");
        stationsOut[s.domain] = st;
        ok++;
      } catch (e: any) {
        errors[s.domain] = String(e?.message ?? e ?? "error");
      }
    }
  });
  await Promise.all(workers);

  // 失败的站保留上一次数据（如果有）；本次没抓的站（被禁用）也保留旧值，只是不显示
  const base: Snapshot = { fetchedAt: now, stations: {} };
  if (prev) {
    for (const d of Object.keys(prev.stations)) {
      if (!stationsOut[d] && (errors[d] != null || !uniq.has(d))) base.stations[d] = prev.stations[d];
    }
  }
  Object.assign(base.stations, stationsOut);

  const snap = markFailed(base, errors, now);
  // 本次成功站点的 at = now；失败站保留旧 at
  return { snapshot: snap, ok, failed: Object.keys(errors), errors };
}

/** 快照里某个站的「是否过期」（超过 maxAge 毫秒） */
export function isStale(snapshot: Snapshot | null, now: number, maxAgeMs = 1000 * 60 * 30): boolean {
  if (!snapshot) return true;
  return now - snapshot.fetchedAt > maxAgeMs;
}

/** 供测试/预览：用固定假数据构造快照（不要写进 Storage） */
export function makeDemoSnapshot(now: number, overrides: Record<string, Partial<StationStatus>> = {}): Snapshot {
  const stations: Record<string, StationStatus> = {};
  const desc: Record<string, string> = {
    ok: "All Systems Operational",
    minor: "Partially Degraded Service",
    major: "Major Service Outage",
    critical: "Major Service Outage",
    maintenance: "Scheduled Maintenance",
  };
  for (const s of STATIONS) {
    const o = overrides[s.domain] ?? {};
    const sev = o.severity ?? "ok";
    stations[s.domain] = {
      domain: s.domain,
      severity: sev,
      indicator: sev === "ok" ? "none" : sev === "maintenance" ? "none" : sev === "critical" ? "critical" : sev,
      description: desc[sev] ?? "All Systems Operational",
      at: now,
      ...o,
    };
  }
  return { fetchedAt: now, stations };
}

/** 线路站点的 domain 顺序 */
export function lineDomains(lineIndex: number): string[] {
  return LINES[lineIndex].stations.map((s) => s.domain);
}
