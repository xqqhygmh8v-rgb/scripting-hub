// FlipCal · 多语言（简体中文 / 繁體中文 / English / 日本語）
// 「自动」档根据 Device.preferredLanguages 判断（沿用 StatusMetro 约定）。
// 节假日名称来自数据源（中文），常见假期名做本地化映射，其余保留原文。

export type Locale = "zh-Hans" | "zh-Hant" | "en" | "ja";
export type LangPref = "auto" | Locale;

export const LOCALES: Locale[] = ["zh-Hans", "zh-Hant", "en", "ja"];

export const LOCALE_NAMES: Record<Locale, string> = {
  "zh-Hans": "简体中文",
  "zh-Hant": "繁體中文",
  en: "English",
  ja: "日本語",
};

/** 语言标签 → 受支持的 Locale（zh-Hant/TW/HK/MO → 繁體，其余 zh → 简体） */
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

export function deviceLanguageTags(device?: any): string[] {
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
    if (typeof d.systemLanguageTag === "string" && d.systemLanguageTag && tags.indexOf(d.systemLanguageTag) < 0) {
      tags.push(d.systemLanguageTag);
    }
  } catch { /* ignore */ }
  return tags;
}

export function localeFromDevice(device?: any): Locale | null {
  for (const tag of deviceLanguageTags(device)) {
    const loc = localeFromTag(tag);
    if (loc) return loc;
  }
  return null;
}

export function normalizeLangPref(v: unknown): LangPref {
  if (v === "auto") return "auto";
  if (v === "zh") return "zh-Hans";
  if (v === "zh-Hans" || v === "zh-Hant" || v === "en" || v === "ja") return v;
  return "auto";
}

/** 最终生效的 Locale：手动指定优先；auto 跟随设备；不认识回落英文 */
export function resolveLocale(pref: unknown, device?: any): Locale {
  const p = normalizeLangPref(pref);
  if (p !== "auto") return p;
  return localeFromDevice(device) ?? "en";
}

// ---------------------------------------------------------------------------
// 词典
// ---------------------------------------------------------------------------

export interface Dict {
  /** 星期名，周日为 [0] */
  weekdays: string[];
  /** 星期短名（月历表头，周一为 [0]） */
  weekdaysShortMon: string[];
  /** 月份名，1 月为 [0] */
  months: string[];
  /** 「2026 年 12 月」式标题 */
  yearMonth: (year: number, month: number) => string;
  /** 「12 月 25 日」式日期 */
  monthDay: (month: number, day: number) => string;
  today: string;
  tomorrow: string;
  /** 距 X 还有 N 天（N>=2） */
  inDays: (n: number) => string;
  /** 已过 N 天 */
  daysAgo: (n: number) => string;
  /** 第 N 年 / N 周年 */
  yearsN: (n: number) => string;
  weekN: (n: number) => string;
  yearProgress: (percent: number) => string;
  dayOfYear: (day: number, total: number) => string;
  nextHoliday: string;
  /** 假期进行中，还剩 N 天（含今天） */
  holidayOngoing: (remaining: number) => string;
  /** 连休 N 天 */
  spanDays: (n: number) => string;
  /** 调休警告：M月D日（周X）调休上班 */
  makeupWarn: (monthDay: string, weekday: string) => string;
  makeupToday: string;
  holidayOffline: string;
  restDay: string;
  workday: string;
  weekend: string;
  nextRest: string;
  payday: string;
  paydayToday: string;
  demo: string;
  noEvent: string;
  // 主脚本页
  close: string;
  refreshHoliday: string;
  refreshing: string;
  refreshOk: (years: string) => string;
  refreshPartial: (ok: string, failed: string) => string;
  refreshFail: string;
  holidayCacheInfo: (years: string, when: string) => string;
  holidayNoCache: string;
  language: string;
  langAuto: string;
  theme: string;
  themeAuto: string;
  themeDark: string;
  themeLight: string;
  eventsSection: string;
  addEvent: string;
  editEvent: string;
  eventName: string;
  eventNamePlaceholder: string;
  eventEmoji: string;
  eventDate: string;
  repeatYearly: string;
  repeatOnce: string;
  save: string;
  delete: string;
  cancel: string;
  maxEventsNote: (n: number) => string;
  emptyEvents: string;
  paydaySection: string;
  paydayOff: string;
  paydayDay: (n: number) => string;
  previewWidget: string;
  previewTitle: string;
  sectionSmall: string;
  sectionMedium: string;
  sectionLarge: string;
  demoNote: string;
  back: string;
  settingsSection: string;
  about: string;
  aboutText: string;
  dataNote: string;
}

const ZH_HANS: Dict = {
  weekdays: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  weekdaysShortMon: ["一", "二", "三", "四", "五", "六", "日"],
  months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
  yearMonth: (y, m) => `${y} 年 ${m} 月`,
  monthDay: (m, d) => `${m} 月 ${d} 日`,
  today: "今天",
  tomorrow: "明天",
  inDays: (n) => `还有 ${n} 天`,
  daysAgo: (n) => `已过 ${n} 天`,
  yearsN: (n) => `第 ${n} 年`,
  weekN: (n) => `第 ${n} 周`,
  yearProgress: (p) => `今年已过 ${p}%`,
  dayOfYear: (d, t) => `第 ${d} / ${t} 天`,
  nextHoliday: "下一个假期",
  holidayOngoing: (n) => `假期中 · 还剩 ${n} 天`,
  spanDays: (n) => `连休 ${n} 天`,
  makeupWarn: (md, wd) => `${md}（${wd}）调休上班`,
  makeupToday: "今天调休上班",
  holidayOffline: "节假日数据离线",
  restDay: "休息日",
  workday: "工作日",
  weekend: "周末",
  nextRest: "下一个休息日",
  payday: "发薪日",
  paydayToday: "今天发薪",
  demo: "示意数据",
  noEvent: "暂无倒数日",
  close: "关闭",
  refreshHoliday: "刷新节假日数据",
  refreshing: "刷新中…",
  refreshOk: (y) => `已更新 ${y} 年节假日`,
  refreshPartial: (ok, failed) => `已更新 ${ok} 年；${failed} 年暂未发布或拉取失败`,
  refreshFail: "刷新失败，已沿用本地缓存",
  holidayCacheInfo: (y, when) => `本地缓存：${y} 年 · 更新于 ${when}`,
  holidayNoCache: "尚无节假日缓存，点下方刷新（需联网一次）",
  language: "语言",
  langAuto: "自动（跟随系统）",
  theme: "皮肤",
  themeAuto: "自动（跟随系统）",
  themeDark: "黑胶翻页钟",
  themeLight: "红头撕历纸",
  eventsSection: "我的倒数日",
  addEvent: "添加倒数日",
  editEvent: "编辑倒数日",
  eventName: "名称",
  eventNamePlaceholder: "如：妈妈生日",
  eventEmoji: "Emoji",
  eventDate: "日期",
  repeatYearly: "每年重复",
  repeatOnce: "一次性",
  save: "保存",
  delete: "删除",
  cancel: "取消",
  maxEventsNote: (n) => `最多 ${n} 条，只存本机，不上传`,
  emptyEvents: "还没有倒数日，添加生日、纪念日或重要日子吧",
  paydaySection: "发薪日",
  paydayOff: "不显示",
  paydayDay: (n) => `每月 ${n} 号`,
  previewWidget: "预览小组件（示意数据）",
  previewTitle: "小组件预览",
  sectionSmall: "小号",
  sectionMedium: "中号",
  sectionLarge: "大号",
  demoNote: "以上为示意数据，不会写入你的设置与缓存。",
  back: "返回",
  settingsSection: "设置",
  about: "关于",
  aboutText: "FlipCal · 撕历：今天、下一个假期、你的倒数日与发薪日。节假日数据来自开源项目 NateScarlet/holiday-cn（以政府公告为准），农历为内嵌历法表计算；倒数日只存本机。作者：許諾",
  dataNote: "组件不联网，只读本地缓存；打开主脚本会自动检查节假日缓存是否过期。",
};

const ZH_HANT: Dict = {
  weekdays: ["週日", "週一", "週二", "週三", "週四", "週五", "週六"],
  weekdaysShortMon: ["一", "二", "三", "四", "五", "六", "日"],
  months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
  yearMonth: (y, m) => `${y} 年 ${m} 月`,
  monthDay: (m, d) => `${m} 月 ${d} 日`,
  today: "今天",
  tomorrow: "明天",
  inDays: (n) => `還有 ${n} 天`,
  daysAgo: (n) => `已過 ${n} 天`,
  yearsN: (n) => `第 ${n} 年`,
  weekN: (n) => `第 ${n} 週`,
  yearProgress: (p) => `今年已過 ${p}%`,
  dayOfYear: (d, t) => `第 ${d} / ${t} 天`,
  nextHoliday: "下一個假期",
  holidayOngoing: (n) => `假期中 · 還剩 ${n} 天`,
  spanDays: (n) => `連休 ${n} 天`,
  makeupWarn: (md, wd) => `${md}（${wd}）調休上班`,
  makeupToday: "今天調休上班",
  holidayOffline: "節假日資料離線",
  restDay: "休息日",
  workday: "工作日",
  weekend: "週末",
  nextRest: "下一個休息日",
  payday: "發薪日",
  paydayToday: "今天發薪",
  demo: "示意資料",
  noEvent: "暫無倒數日",
  close: "關閉",
  refreshHoliday: "重新整理節假日資料",
  refreshing: "重新整理中…",
  refreshOk: (y) => `已更新 ${y} 年節假日`,
  refreshPartial: (ok, failed) => `已更新 ${ok} 年；${failed} 年暫未發布或取得失敗`,
  refreshFail: "重新整理失敗，已沿用本機快取",
  holidayCacheInfo: (y, when) => `本機快取：${y} 年 · 更新於 ${when}`,
  holidayNoCache: "尚無節假日快取，點下方重新整理（需連網一次）",
  language: "語言",
  langAuto: "自動（跟隨系統）",
  theme: "皮膚",
  themeAuto: "自動（跟隨系統）",
  themeDark: "黑膠翻頁鐘",
  themeLight: "紅頭撕曆紙",
  eventsSection: "我的倒數日",
  addEvent: "新增倒數日",
  editEvent: "編輯倒數日",
  eventName: "名稱",
  eventNamePlaceholder: "如：媽媽生日",
  eventEmoji: "Emoji",
  eventDate: "日期",
  repeatYearly: "每年重複",
  repeatOnce: "一次性",
  save: "儲存",
  delete: "刪除",
  cancel: "取消",
  maxEventsNote: (n) => `最多 ${n} 條，只存本機，不上傳`,
  emptyEvents: "還沒有倒數日，新增生日、紀念日或重要日子吧",
  paydaySection: "發薪日",
  paydayOff: "不顯示",
  paydayDay: (n) => `每月 ${n} 號`,
  previewWidget: "預覽小組件（示意資料）",
  previewTitle: "小組件預覽",
  sectionSmall: "小號",
  sectionMedium: "中號",
  sectionLarge: "大號",
  demoNote: "以上為示意資料，不會寫入你的設定與快取。",
  back: "返回",
  settingsSection: "設定",
  about: "關於",
  aboutText: "FlipCal · 撕曆：今天、下一個假期、你的倒數日與發薪日。節假日資料來自開源專案 NateScarlet/holiday-cn（以政府公告為準），農曆為內嵌曆法表計算；倒數日只存本機。作者：許諾",
  dataNote: "組件不連網，只讀本機快取；開啟主腳本會自動檢查節假日快取是否過期。",
};

const EN: Dict = {
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  weekdaysShortMon: ["M", "T", "W", "T", "F", "S", "S"],
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  yearMonth: (y, m) => `${EN.months[m - 1]} ${y}`,
  monthDay: (m, d) => `${EN.months[m - 1]} ${d}`,
  today: "Today",
  tomorrow: "Tomorrow",
  inDays: (n) => `in ${n} days`,
  daysAgo: (n) => `${n} days ago`,
  yearsN: (n) => `Year ${n}`,
  weekN: (n) => `Week ${n}`,
  yearProgress: (p) => `${p}% of the year`,
  dayOfYear: (d, t) => `Day ${d} / ${t}`,
  nextHoliday: "Next holiday",
  holidayOngoing: (n) => `On holiday · ${n} left`,
  spanDays: (n) => `${n}-day break`,
  makeupWarn: (md, wd) => `Makeup workday ${md} (${wd})`,
  makeupToday: "Makeup workday today",
  holidayOffline: "Holiday data offline",
  restDay: "Day off",
  workday: "Workday",
  weekend: "Weekend",
  nextRest: "Next day off",
  payday: "Payday",
  paydayToday: "Payday today",
  demo: "Demo data",
  noEvent: "No countdowns yet",
  close: "Close",
  refreshHoliday: "Refresh holiday data",
  refreshing: "Refreshing…",
  refreshOk: (y) => `Updated ${y} holidays`,
  refreshPartial: (ok, failed) => `Updated ${ok}; ${failed} not published yet or failed`,
  refreshFail: "Refresh failed, using local cache",
  holidayCacheInfo: (y, when) => `Cache: ${y} · updated ${when}`,
  holidayNoCache: "No holiday cache yet — refresh below (needs network once)",
  language: "Language",
  langAuto: "Auto (system)",
  theme: "Theme",
  themeAuto: "Auto (system)",
  themeDark: "Flip clock (dark)",
  themeLight: "Tear-off calendar (light)",
  eventsSection: "My countdowns",
  addEvent: "Add countdown",
  editEvent: "Edit countdown",
  eventName: "Name",
  eventNamePlaceholder: "e.g. Mom's birthday",
  eventEmoji: "Emoji",
  eventDate: "Date",
  repeatYearly: "Every year",
  repeatOnce: "One-time",
  save: "Save",
  delete: "Delete",
  cancel: "Cancel",
  maxEventsNote: (n) => `Up to ${n}, stored on device only`,
  emptyEvents: "No countdowns yet — add a birthday or a big day",
  paydaySection: "Payday",
  paydayOff: "Hidden",
  paydayDay: (n) => `Day ${n} monthly`,
  previewWidget: "Preview widget (demo data)",
  previewTitle: "Widget preview",
  sectionSmall: "Small",
  sectionMedium: "Medium",
  sectionLarge: "Large",
  demoNote: "Demo data only — nothing is written to your settings or cache.",
  back: "Back",
  settingsSection: "Settings",
  about: "About",
  aboutText: "FlipCal: today, the next holiday, your countdowns and payday. Holiday data from the open-source NateScarlet/holiday-cn (official announcements prevail); lunar dates computed from an embedded calendar table. Countdowns stay on device. By 許諾",
  dataNote: "The widget never uses the network; it reads the local cache. Opening the main script checks cache freshness.",
};

const JA: Dict = {
  weekdays: ["日曜", "月曜", "火曜", "水曜", "木曜", "金曜", "土曜"],
  weekdaysShortMon: ["月", "火", "水", "木", "金", "土", "日"],
  months: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
  yearMonth: (y, m) => `${y}年${m}月`,
  monthDay: (m, d) => `${m}月${d}日`,
  today: "今日",
  tomorrow: "明日",
  inDays: (n) => `あと${n}日`,
  daysAgo: (n) => `${n}日前`,
  yearsN: (n) => `${n}年目`,
  weekN: (n) => `第${n}週`,
  yearProgress: (p) => `今年 ${p}% 経過`,
  dayOfYear: (d, t) => `${d} / ${t} 日目`,
  nextHoliday: "次の祝日",
  holidayOngoing: (n) => `連休中 · 残り${n}日`,
  spanDays: (n) => `${n}連休`,
  makeupWarn: (md, wd) => `${md}（${wd}）振替出勤`,
  makeupToday: "今日は振替出勤",
  holidayOffline: "祝日データ オフライン",
  restDay: "休日",
  workday: "平日",
  weekend: "週末",
  nextRest: "次の休日",
  payday: "給料日",
  paydayToday: "今日が給料日",
  demo: "サンプル",
  noEvent: "カウントダウンなし",
  close: "閉じる",
  refreshHoliday: "祝日データを更新",
  refreshing: "更新中…",
  refreshOk: (y) => `${y}年の祝日を更新しました`,
  refreshPartial: (ok, failed) => `${ok}年を更新；${failed}年は未公開または失敗`,
  refreshFail: "更新失敗、キャッシュを使用中",
  holidayCacheInfo: (y, when) => `キャッシュ：${y}年 · ${when} 更新`,
  holidayNoCache: "祝日キャッシュがありません。下で更新してください（初回のみ通信）",
  language: "言語",
  langAuto: "自動（システム）",
  theme: "テーマ",
  themeAuto: "自動（システム）",
  themeDark: "フリップ時計（ダーク）",
  themeLight: "日めくり（ライト）",
  eventsSection: "マイカウントダウン",
  addEvent: "追加",
  editEvent: "編集",
  eventName: "名前",
  eventNamePlaceholder: "例：母の誕生日",
  eventEmoji: "絵文字",
  eventDate: "日付",
  repeatYearly: "毎年",
  repeatOnce: "一回限り",
  save: "保存",
  delete: "削除",
  cancel: "キャンセル",
  maxEventsNote: (n) => `最大${n}件、端末内のみに保存`,
  emptyEvents: "まだありません。誕生日や大切な日を追加しましょう",
  paydaySection: "給料日",
  paydayOff: "表示しない",
  paydayDay: (n) => `毎月${n}日`,
  previewWidget: "ウィジェットプレビュー（サンプル）",
  previewTitle: "プレビュー",
  sectionSmall: "小",
  sectionMedium: "中",
  sectionLarge: "大",
  demoNote: "サンプル表示です。設定やキャッシュには書き込みません。",
  back: "戻る",
  settingsSection: "設定",
  about: "について",
  aboutText: "FlipCal：今日、次の祝日、カウントダウンと給料日。祝日データはオープンソース NateScarlet/holiday-cn（公式発表が優先）、旧暦は内蔵暦表で計算。カウントダウンは端末内のみ。作者：許諾",
  dataNote: "ウィジェットは通信せずローカルキャッシュのみ読みます。メインスクリプト起動時に鮮度を確認します。",
};

const DICTS: Record<Locale, Dict> = {
  "zh-Hans": ZH_HANS,
  "zh-Hant": ZH_HANT,
  en: EN,
  ja: JA,
};

export function dictFor(lang: Locale): Dict {
  return DICTS[lang] ?? ZH_HANS;
}

/** 常见法定假期名本地化（数据源为简体中文名，未收录的保留原文） */
const HOLIDAY_NAMES: Record<string, Partial<Record<Locale, string>>> = {
  "元旦": { "zh-Hant": "元旦", en: "New Year's Day", ja: "元日" },
  "春节": { "zh-Hant": "春節", en: "Spring Festival", ja: "春節" },
  "清明节": { "zh-Hant": "清明節", en: "Qingming Festival", ja: "清明節" },
  "劳动节": { "zh-Hant": "勞動節", en: "Labour Day", ja: "労働節" },
  "端午节": { "zh-Hant": "端午節", en: "Dragon Boat Festival", ja: "端午節" },
  "中秋节": { "zh-Hant": "中秋節", en: "Mid-Autumn Festival", ja: "中秋節" },
  "国庆节": { "zh-Hant": "國慶節", en: "National Day", ja: "国慶節" },
};

export function holidayName(name: string, lang: Locale): string {
  if (lang === "zh-Hans") return name;
  return HOLIDAY_NAMES[name]?.[lang] ?? name;
}

/** 倒数天数文案：0 今天 / 1 明天 / N 还有 N 天 / 负数 已过 N 天 */
export function countdownText(daysUntil: number, lang: Locale): string {
  const D = dictFor(lang);
  if (daysUntil === 0) return D.today;
  if (daysUntil === 1) return D.tomorrow;
  if (daysUntil > 1) return D.inDays(daysUntil);
  return D.daysAgo(-daysUntil);
}
