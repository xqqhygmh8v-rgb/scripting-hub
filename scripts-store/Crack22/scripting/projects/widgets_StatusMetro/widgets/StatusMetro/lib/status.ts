// StatusMetro · 状态解析与聚合（纯函数，无 UI 依赖）

export type Severity = "ok" | "minor" | "major" | "critical" | "maintenance" | "unknown";

export interface StationStatus {
  /** 站点域名（唯一键） */
  domain: string;
  /** 归一化后的严重度 */
  severity: Severity;
  /** statuspage 原始 indicator */
  indicator: string;
  /** statuspage 原始 description */
  description: string;
  /** 是否包含进行中的维护（components 推断） */
  maintenance?: boolean;
  /** 进行中事件的简短名称（大号底部用） */
  incident?: string;
  /** 该站点的最近一次成功时间（ms） */
  at: number;
}

export interface Snapshot {
  /** 快照生成时间（ms） */
  fetchedAt: number;
  /** domain -> StationStatus */
  stations: Record<string, StationStatus>;
  /** 本次同步导致的失败域名 */
  errors?: Record<string, string>;
}

/** 严重度排序（越大越严重）；unknown 单独处理（视为不可用，不算「异常站数」但影响总体判断） */
const RANK: Record<Severity, number> = {
  ok: 0,
  maintenance: 1,
  minor: 2,
  major: 3,
  critical: 4,
  unknown: -1,
};

export function rank(sev: Severity): number {
  return RANK[sev] ?? -1;
}

/**
 * 把 statuspage status.indicator 归一化到 4 色 + 维护灰。
 * none → ok / minor → minor / major → major / critical → critical
 * 其它未知值 → 当作 minor（statuspage 有时会出现新值，宁可轻微误报也别漏）
 */
export function normalizeIndicator(indicator: unknown): Severity {
  const v = String(indicator ?? "").toLowerCase().trim();
  if (v === "none") return "ok";
  if (v === "minor") return "minor";
  if (v === "major") return "major";
  if (v === "critical") return "critical";
  if (v === "maintenance" || v === "under_maintenance") return "maintenance";
  if (v === "") return "unknown";
  return "minor";
}

/**
 * 解析 status.json 响应体（已 JSON.parse 的对象）。
 * 返回 { indicator, description, severity }；结构不对返回 null。
 */
export function parseStatusJson(json: any): {
  indicator: string;
  description: string;
  severity: Severity;
} | null {
  if (!json || typeof json !== "object") return null;
  const st = json.status;
  if (!st || typeof st !== "object") return null;
  if (typeof st.indicator !== "string") return null;
  const description = typeof st.description === "string" ? st.description : "";
  return {
    indicator: st.indicator,
    description,
    severity: normalizeIndicator(st.indicator),
  };
}

/**
 * 解析 incidents/unresolved.json → 简短名称列表（最多 n 条）。
 * 结构不对或没有 incidents 时返回 []。
 */
export function parseUnresolved(json: any, n = 3): { name: string; impact: string }[] {
  if (!json || typeof json !== "object") return [];
  const arr = Array.isArray(json.incidents) ? json.incidents : [];
  const out: { name: string; impact: string }[] = [];
  for (const it of arr) {
    if (!it || typeof it !== "object") continue;
    const name = typeof it.name === "string" ? it.name.trim() : "";
    if (!name) continue;
    const impact = typeof it.impact === "string" ? it.impact : "";
    // 维护事件（impact=maintenance）不当作故障
    if (impact === "maintenance") continue;
    out.push({ name, impact });
    if (out.length >= n) break;
  }
  // 严重度高的排前面（statuspage 一般已按时间排，这里只稳定地优先 major/critical）
  const imp = (x: string) => (x === "critical" ? 4 : x === "major" ? 3 : x === "minor" ? 2 : 1);
  out.sort((a, b) => imp(b.impact) - imp(a.impact));
  return out;
}

/**
 * 解析 components.json 来判断「维护」：只有全部非运维组件都在 under_maintenance 才算维护；
 * 有降级/故障组件则不算。返回 { maintenance: boolean, bad: number }，结构不对返回 null。
 */
export function parseComponentsForMaintenance(json: any): { maintenance: boolean; bad: number } | null {
  if (!json || typeof json !== "object") return null;
  const arr = Array.isArray(json.components) ? json.components : null;
  if (!arr) return null;
  let total = 0;
  let under = 0;
  let bad = 0;
  for (const c of arr) {
    if (!c || typeof c !== "object") continue;
    // 跳过 group（纯分组、无状态）
    if (c.group === true && !c.status) continue;
    const status = String(c.status ?? "").toLowerCase();
    if (!status) continue;
    total++;
    if (status === "under_maintenance") under++;
    else if (status === "degraded_performance" || status === "partial_outage" || status === "major_outage") bad++;
  }
  if (total === 0) return null;
  return { maintenance: bad === 0 && under > 0, bad };
}

/** 从一次 status.json 解析 + 可选 incidents 合成 StationStatus */
export function buildStationStatus(domain: string, statusJson: any, unresolvedJson: any, now: number): StationStatus | null {
  const parsed = parseStatusJson(statusJson);
  if (!parsed) return null;
  let severity = parsed.severity;
  let incident: string | undefined;
  const incs = parseUnresolved(unresolvedJson);
  if (incs.length) incident = incs[0].name;
  // 有进行中事件但 status.json 说 none → 降到 minor（statuspage 有时更新的 indicator 稍慢）
  if (severity === "ok" && incs.length) {
    const top = incs[0].impact;
    severity = top === "major" ? "major" : top === "critical" ? "critical" : "minor";
  }
  return {
    domain,
    severity,
    indicator: parsed.indicator,
    description: parsed.description,
    incident,
    at: now,
  };
}

/**
 * 订误：把「本次同步失败的站」在快照里保留上次数据并标记为 stale（severity 不变，但 UI 标注时间）。
 * 若快照里根本没有该站 → 放入 unknown。
 */
export function markFailed(snapshot: Snapshot, failed: Record<string, string>, now: number): Snapshot {
  const stations: Record<string, StationStatus> = { ...snapshot.stations };
  for (const domain of Object.keys(failed)) {
    if (!stations[domain]) {
      stations[domain] = {
        domain,
        severity: "unknown",
        indicator: "",
        description: "",
        at: now,
      };
    }
  }
  return { ...snapshot, stations, errors: { ...failed }, fetchedAt: now };
}

export interface Aggregate {
  /** 总体严重度 */
  overall: Severity;
  /** 异常站数（minor/major/critical） */
  abnormal: number;
  /** 维护站数 */
  maintenance: number;
  /** 未知（无数据）站数 */
  unknown: number;
  /** 正常站数 */
  ok: number;
  /** 最严重的站（多个取 rank 最大的第一个） */
  worst: string | null;
  /** 异常站点域名列表（按严重度降序） */
  abnormalDomains: string[];
  /** 是否全部正常 */
  allOk: boolean;
}

/** 对一组 station 做严重度聚合 */
export function aggregate(sevByDomain: Record<string, Severity | undefined>, domains: string[]): Aggregate {
  let worst: string | null = null;
  let worstRank = -2;
  let abnormal = 0;
  let maintenance = 0;
  let unknown = 0;
  let ok = 0;
  const abnormalDomains: string[] = [];
  for (const d of domains) {
    const s = sevByDomain[d] ?? "unknown";
    if (s === "unknown") {
      unknown++;
      continue;
    }
    if (s === "ok") {
      ok++;
    } else {
      if (s === "maintenance") maintenance++;
      else {
        abnormal++;
        abnormalDomains.push(d);
      }
      if (rank(s) > worstRank) {
        worstRank = rank(s);
        worst = d;
      }
    }
    // 异常站按 rank 排
    abnormalDomains.sort((a, b) => rank(sevByDomain[b]!) - rank(sevByDomain[a]!));
  }
  const abnormalTop = abnormalDomains.length
    ? sevByDomain[abnormalDomains[0]] ?? "minor"
    : "minor";
  const total = ok + abnormal + maintenance + unknown;
  const overall: Severity =
    abnormal > 0
      ? abnormalTop
      : maintenance > 0
      ? "maintenance"
      : total === 0 || unknown > 0
      ? "unknown"
      : "ok";
  return {
    overall,
    abnormal,
    maintenance,
    unknown,
    ok,
    worst,
    abnormalDomains,
    allOk: abnormal === 0 && maintenance === 0 && unknown === 0 && ok > 0,
  };
}

/** 取某条线的聚合（只看该条线的站） */
export function lineAggregate(snapshot: Snapshot | null, domains: string[]): Aggregate {
  const m: Record<string, Severity | undefined> = {};
  if (snapshot) {
    for (const d of domains) m[d] = snapshot.stations[d]?.severity;
  }
  return aggregate(m, domains);
}
