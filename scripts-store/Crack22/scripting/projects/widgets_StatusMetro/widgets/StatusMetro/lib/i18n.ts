// StatusMetro · 多语言（简体中文 / 繁體中文 / English / 日本語）
// 「自动」档根据 Device.preferredLanguages（兼容弃用的 Device.preferredLanguage）判断。

export type Locale = "zh-Hans" | "zh-Hant" | "en" | "ja";
export type LangPref = "auto" | Locale;

export const LOCALES: Locale[] = ["zh-Hans", "zh-Hant", "en", "ja"];

/** 语言选项的原生名称（始终用该语言自己的写法） */
export const LOCALE_NAMES: Record<Locale, string> = {
  "zh-Hans": "简体中文",
  "zh-Hant": "繁體中文",
  en: "English",
  ja: "日本語",
};

/**
 * 把语言标签（BCP-47 / 旧式下划线写法）识别为受支持的 Locale。
 *  - zh、zh-Hans、zh-CN、zh-SG → 简体
 *  - zh-Hant、zh-TW、zh-HK、zh-MO → 繁體
 *  - ja* → 日语；en* → 英语
 *  - 其它 → null
 */
export function localeFromTag(tag: unknown): Locale | null {
  const t = String(tag ?? "").trim().toLowerCase().replace(/_/g, "-");
  if (!t) return null;
  if (t === "zh" || t.startsWith("zh-")) {
    if (/(hant|tw|hk|mo)/.test(t)) return "zh-Hant";
    return "zh-Hans";
  }
  if (t.startsWith("ja")) return "ja";
  if (t.startsWith("en")) return "en";
  return null;
}

/** 从设备读取语言偏好：优先 preferredLanguages（数组），兼容 preferredLanguage / systemLanguageTag */
export function deviceLanguageTags(device?: any): string[] {
  // device === undefined → 读全局 Device；显式传 null → 当作「没有设备」
  const d = device === undefined ? (typeof Device !== "undefined" ? (Device as any) : null) : device;
  if (!d) return [];
  const tags: string[] = [];
  try {
    if (Array.isArray(d.preferredLanguages)) {
      for (const x of d.preferredLanguages) if (x != null) tags.push(String(x));
    }
  } catch { /* ignore */ }
  try {
    if (typeof d.preferredLanguage === "string" && d.preferredLanguage) tags.push(d.preferredLanguage);
  } catch { /* ignore */ }
  try {
    if (typeof d.systemLanguageTag === "string" && d.systemLanguageTag && tags.indexOf(d.systemLanguageTag) < 0) tags.push(d.systemLanguageTag);
  } catch { /* ignore */ }
  return tags;
}

/** 设备语言 → Locale；识别不了返回 null */
export function localeFromDevice(device?: any): Locale | null {
  for (const tag of deviceLanguageTags(device)) {
    const loc = localeFromTag(tag);
    if (loc) return loc;
  }
  return null;
}

/** 规范化偏好值（兼容旧版本存下的 "zh" / "en"） */
export function normalizeLangPref(v: unknown): LangPref {
  if (v === "auto") return "auto";
  if (v === "zh") return "zh-Hans"; // 0.1.x 的旧值
  if (v === "zh-Hans" || v === "zh-Hant" || v === "en" || v === "ja") return v;
  return "auto";
}

/** 最终生效的 Locale：手动指定优先；auto 跟随设备；设备不认识的语言回落英文 */
export function resolveLocale(pref: unknown, device?: any): Locale {
  const p = normalizeLangPref(pref);
  if (p !== "auto") return p;
  return localeFromDevice(device) ?? "en";
}

// ---------------------------------------------------------------------------
// 词典
// ---------------------------------------------------------------------------

/** 画布（组件）用到的文案集合 */
export interface Labels {
  allOk: string;
  abnormalN: (n: number) => string;
  maintenanceN: (n: number) => string;
  updatedAt: (t: string) => string;
  noData: string;
  stale: string;
  demo: string;
  incidentPrefix: string;
  interchange: string;
  legendOk: string;
  legendDegraded: string;
  legendOutage: string;
  legendMaint: string;
  maintenanceWord: string;
  lineAi: string;
  lineDev: string;
}

/** 完整词典：画布文案 + 主脚本页面文案 */
export interface Dict extends Labels {
  // 严重度名称
  sevOk: string;
  sevMinor: string;
  sevMajor: string;
  sevCritical: string;
  sevMaintenance: string;
  sevUnknown: string;
  // 主脚本页面
  refresh: string;
  refreshing: string;
  refreshAll: string;
  refreshed: string;
  refreshedSomeFailed: (n: number) => string;
  refreshFailed: string;
  lastSyncFailed: (err: string) => string;
  language: string;
  langAuto: string;
  lines: string;
  refreshSection: string;
  lastUpdated: (time: string, ago: string) => string;
  noSnapshotHint: string;
  previewWidget: string;
  settingsGeneral: string;
  dataNote: string;
  settingsStations: string;
  about: string;
  aboutText: string;
  previewTitle: string;
  sectionSmall: string;
  sectionMedium: string;
  sectionLarge: string;
  demoNote: string;
  back: string;
  justNow: string;
  minutesAgo: (n: number) => string;
  hoursAgo: (n: number) => string;
  daysAgo: (n: number) => string;
}

const ZH_HANS: Dict = {
  allOk: "全线正常",
  abnormalN: (n) => `${n} 站异常`,
  maintenanceN: (n) => `${n} 站维护`,
  updatedAt: (t) => `更新 ${t}`,
  noData: "暂无数据",
  stale: "离线 · 上次数据",
  demo: "示意数据",
  incidentPrefix: "进行中",
  interchange: "换乘站",
  legendOk: "正常",
  legendDegraded: "降级",
  legendOutage: "重大",
  legendMaint: "维护",
  maintenanceWord: "维护",
  lineAi: "AI 线",
  lineDev: "开发线",

  sevOk: "正常",
  sevMinor: "性能下降",
  sevMajor: "重大故障",
  sevCritical: "严重故障",
  sevMaintenance: "维护",
  sevUnknown: "未知",

  refresh: "刷新",
  refreshing: "刷新中…",
  refreshAll: "立即刷新全部站点",
  refreshed: "已刷新",
  refreshedSomeFailed: (n) => `已刷新 · ${n} 站失败`,
  refreshFailed: "刷新失败",
  lastSyncFailed: (err) => `上次同步失败：${err}`,
  language: "语言",
  langAuto: "自动（跟随系统）",
  lines: "线路状态",
  refreshSection: "刷新",
  lastUpdated: (time, ago) => `最后刷新 ${time}（${ago}）`,
  noSnapshotHint: "还没有数据：点右上角「刷新」开始同步。",
  previewWidget: "预览小组件（示意数据）",
  settingsGeneral: "设置 · 通用",
  dataNote: "数据来自各家 statuspage.io 公开接口，无需 key。小组件显示上次同步的快照。",
  settingsStations: "设置 · 站点开关",
  about: "关于",
  aboutText: "StatusMetro 0.2.0 · 把各家服务画成地铁线路。绿色正常，黄色降级，红色故障，灰色维护。",
  previewTitle: "预览（示意数据）",
  sectionSmall: "小号 · 状态牌",
  sectionMedium: "中号 · 单线",
  sectionLarge: "大号 · 地铁图",
  demoNote: "以上为示例数据（2 站降级、1 站故障），不会写入你的快照。",
  back: "返回",
  justNow: "刚刚",
  minutesAgo: (n) => `${n} 分钟前`,
  hoursAgo: (n) => `${n} 小时前`,
  daysAgo: (n) => `${n} 天前`,
};

const ZH_HANT: Dict = {
  allOk: "全線正常",
  abnormalN: (n) => `${n} 站異常`,
  maintenanceN: (n) => `${n} 站維護`,
  updatedAt: (t) => `更新 ${t}`,
  noData: "暫無資料",
  stale: "離線 · 上次資料",
  demo: "示意資料",
  incidentPrefix: "進行中",
  interchange: "轉乘站",
  legendOk: "正常",
  legendDegraded: "降級",
  legendOutage: "重大",
  legendMaint: "維護",
  maintenanceWord: "維護",
  lineAi: "AI 線",
  lineDev: "開發線",

  sevOk: "正常",
  sevMinor: "效能下降",
  sevMajor: "重大故障",
  sevCritical: "嚴重故障",
  sevMaintenance: "維護",
  sevUnknown: "未知",

  refresh: "重新整理",
  refreshing: "重新整理中…",
  refreshAll: "立即重新整理全部站點",
  refreshed: "已更新",
  refreshedSomeFailed: (n) => `已更新 · ${n} 站失敗`,
  refreshFailed: "重新整理失敗",
  lastSyncFailed: (err) => `上次同步失敗：${err}`,
  language: "語言",
  langAuto: "自動（跟隨系統）",
  lines: "線路狀態",
  refreshSection: "重新整理",
  lastUpdated: (time, ago) => `最後更新 ${time}（${ago}）`,
  noSnapshotHint: "還沒有資料：點右上角「重新整理」開始同步。",
  previewWidget: "預覽小工具（示意資料）",
  settingsGeneral: "設定 · 一般",
  dataNote: "資料來自各家 statuspage.io 公開介面，無需 key。小工具顯示上次同步的快照。",
  settingsStations: "設定 · 站點開關",
  about: "關於",
  aboutText: "StatusMetro 0.2.0 · 把各家服務畫成地鐵線路。綠色正常，黃色降級，紅色故障，灰色維護。",
  previewTitle: "預覽（示意資料）",
  sectionSmall: "小號 · 狀態牌",
  sectionMedium: "中號 · 單線",
  sectionLarge: "大號 · 地鐵圖",
  demoNote: "以上為範例資料（2 站降級、1 站故障），不會寫入你的快照。",
  back: "返回",
  justNow: "剛剛",
  minutesAgo: (n) => `${n} 分鐘前`,
  hoursAgo: (n) => `${n} 小時前`,
  daysAgo: (n) => `${n} 天前`,
};

const EN: Dict = {
  allOk: "All clear",
  abnormalN: (n) => `${n} down`,
  maintenanceN: (n) => `${n} maint.`,
  updatedAt: (t) => `Upd. ${t}`,
  noData: "No data",
  stale: "Offline · cached",
  demo: "DEMO",
  incidentPrefix: "Ongoing",
  interchange: "Interchange",
  legendOk: "OK",
  legendDegraded: "Degraded",
  legendOutage: "Outage",
  legendMaint: "Maint.",
  maintenanceWord: "maintenance",
  lineAi: "AI Line",
  lineDev: "Dev Line",

  sevOk: "Operational",
  sevMinor: "Degraded",
  sevMajor: "Major outage",
  sevCritical: "Critical outage",
  sevMaintenance: "Maintenance",
  sevUnknown: "Unknown",

  refresh: "Refresh",
  refreshing: "Refreshing…",
  refreshAll: "Refresh all now",
  refreshed: "Updated",
  refreshedSomeFailed: (n) => `Updated · ${n} failed`,
  refreshFailed: "Refresh failed",
  lastSyncFailed: (err) => `Last sync failed: ${err}`,
  language: "Language",
  langAuto: "Auto (System)",
  lines: "Lines",
  refreshSection: "Refresh",
  lastUpdated: (time, ago) => `Last updated ${time} (${ago})`,
  noSnapshotHint: "No data yet — tap Refresh to sync.",
  previewWidget: "Preview widget (demo data)",
  settingsGeneral: "Settings · General",
  dataNote: "Data from public statuspage.io endpoints; no key needed. Widgets render the last synced snapshot.",
  settingsStations: "Settings · Stations",
  about: "About",
  aboutText: "StatusMetro 0.2.0 · Services drawn as metro lines. Green OK, amber degraded, red outage, grey maintenance.",
  previewTitle: "Preview (demo)",
  sectionSmall: "Small · Status board",
  sectionMedium: "Medium · Single line",
  sectionLarge: "Large · Metro map",
  demoNote: "Demo data only (2 degraded, 1 outage). Nothing is saved.",
  back: "Back",
  justNow: "just now",
  minutesAgo: (n) => `${n}m ago`,
  hoursAgo: (n) => `${n}h ago`,
  daysAgo: (n) => `${n}d ago`,
};

const JA: Dict = {
  allOk: "全線正常",
  abnormalN: (n) => `${n} 駅異常`,
  maintenanceN: (n) => `${n} 駅保守`,
  updatedAt: (t) => `更新 ${t}`,
  noData: "データなし",
  stale: "オフライン（前回）",
  demo: "サンプル",
  incidentPrefix: "発生中",
  interchange: "乗換駅",
  legendOk: "正常",
  legendDegraded: "低下",
  legendOutage: "障害",
  legendMaint: "保守",
  maintenanceWord: "メンテナンス",
  lineAi: "AI ライン",
  lineDev: "開発ライン",

  sevOk: "正常",
  sevMinor: "パフォーマンス低下",
  sevMajor: "重大障害",
  sevCritical: "深刻な障害",
  sevMaintenance: "メンテナンス",
  sevUnknown: "不明",

  refresh: "更新",
  refreshing: "更新中…",
  refreshAll: "すべてのサイトを更新",
  refreshed: "更新しました",
  refreshedSomeFailed: (n) => `更新しました · ${n} 件失敗`,
  refreshFailed: "更新に失敗しました",
  lastSyncFailed: (err) => `前回の同期に失敗：${err}`,
  language: "言語",
  langAuto: "自動（システム）",
  lines: "路線ステータス",
  refreshSection: "更新",
  lastUpdated: (time, ago) => `最終更新 ${time}（${ago}）`,
  noSnapshotHint: "データがありません：右上の「更新」をタップして同期してください。",
  previewWidget: "ウィジェットをプレビュー（サンプル）",
  settingsGeneral: "設定 · 一般",
  dataNote: "データは各社の statuspage.io 公開 API から取得しています（キー不要）。ウィジェットは前回同期したスナップショットを表示します。",
  settingsStations: "設定 · サイトの表示",
  about: "このアプリについて",
  aboutText: "StatusMetro 0.2.0 · 各サービスを地下鉄路線のように表示。緑＝正常、黄＝低下、赤＝障害、灰＝保守。",
  previewTitle: "プレビュー（サンプルデータ）",
  sectionSmall: "小 · ステータスボード",
  sectionMedium: "中 · 単一路線",
  sectionLarge: "大 · 路線マップ",
  demoNote: "サンプルデータです（2 駅低下、1 駅障害）。スナップショットには保存されません。",
  back: "戻る",
  justNow: "たった今",
  minutesAgo: (n) => `${n} 分前`,
  hoursAgo: (n) => `${n} 時間前`,
  daysAgo: (n) => `${n} 日前`,
};

const DICTS: Record<Locale, Dict> = {
  "zh-Hans": ZH_HANS,
  "zh-Hant": ZH_HANT,
  en: EN,
  ja: JA,
};

/** 完整词典（主脚本页面用） */
export function dictFor(locale: unknown): Dict {
  const loc = resolveLocale(locale, typeof Device !== "undefined" ? Device : null);
  return DICTS[loc] ?? EN;
}

/** 画布 Labels（组件用）；兼容旧写法 "zh" / "en" */
export function labelsFor(locale: unknown): Labels {
  const loc = resolveLocale(locale, typeof Device !== "undefined" ? Device : null);
  return DICTS[loc] ?? EN;
}

/** 严重度 → 本地化名称 */
export function severityName(sev: string, locale: Locale): string {
  const d = DICTS[locale] ?? EN;
  switch (sev) {
    case "ok": return d.sevOk;
    case "minor": return d.sevMinor;
    case "major": return d.sevMajor;
    case "critical": return d.sevCritical;
    case "maintenance": return d.sevMaintenance;
    default: return d.sevUnknown;
  }
}

/** 相对时间（刚刚 / N 分钟前 / N 小时前 / N 天前） */
export function agoText(ms: number, now: number, locale: Locale): string {
  const d = DICTS[locale] ?? EN;
  const diff = Math.max(0, now - ms);
  const m = Math.floor(diff / 60000);
  if (m < 1) return d.justNow;
  if (m < 60) return d.minutesAgo(m);
  const h = Math.floor(m / 60);
  if (h < 24) return d.hoursAgo(h);
  return d.daysAgo(Math.floor(h / 24));
}

// ---------------------------------------------------------------------------
// statuspage 常见 description 的本地化（其它文案原样显示英文）
// ---------------------------------------------------------------------------

const DESC_MAP: Record<string, Partial<Record<Locale, string>>> = {
  "all systems operational": {
    "zh-Hans": "全部系统运行正常",
    "zh-Hant": "所有系統運作正常",
    ja: "すべてのシステムが正常に動作しています",
  },
  "partially degraded service": {
    "zh-Hans": "部分服务性能下降",
    "zh-Hant": "部分服務效能下降",
    ja: "一部のサービスが低下しています",
  },
  "major service outage": {
    "zh-Hans": "重大服务中断",
    "zh-Hant": "重大服務中斷",
    ja: "重大なサービス障害",
  },
  "degraded performance": {
    "zh-Hans": "性能下降",
    "zh-Hant": "效能下降",
    ja: "パフォーマンス低下",
  },
  "scheduled maintenance": {
    "zh-Hans": "计划维护",
    "zh-Hant": "計畫維護",
    ja: "定期メンテナンス",
  },
  "under maintenance": {
    "zh-Hans": "维护中",
    "zh-Hant": "維護中",
    ja: "メンテナンス中",
  },
};

/** 把 statuspage 的标准英文 description 翻成本地语言；没有对应译文时原样返回 */
export function localizeDescription(desc: string, locale: Locale): string {
  if (!desc || locale === "en") return desc;
  const key = desc.trim().toLowerCase().replace(/[.!。]+$/, "");
  const hit = DESC_MAP[key]?.[locale];
  return hit ?? desc;
}
