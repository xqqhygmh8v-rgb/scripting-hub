// 三语文案（自动 / 简体 / 繁体 / English）。
// 语言选择存在 Storage 里，主脚本与组件都读同一份。

import { DEFAULT_PREFS } from "./model"

declare const Storage: any
declare const Device: any

const LANG_KEY = "steam-pulse.lang.v1"

const en = {
  appName: "Steam Pulse",
  emptyTitle: "No Steam account yet",
  emptyBody: "Enter your SteamID or profile link to get started.",
  sync: "Sync",
  syncNow: "Sync now",
  syncing: "Syncing…",
  synced: "Synced",
  failed: "Sync failed",
  never: "never",
  lastSync: "Last sync",
  justNow: "just now",
  agoMin: "{0} min ago",
  agoHour: "{0} h ago",
  agoDay: "{0} d ago",
  account: "Account",
  idLabel: "SteamID / profile link",
  idPlaceholder: "7656119… or steamcommunity.com/id/name",
  idHelp: "Accepts a 17-digit SteamID64, a custom URL name, or a full profile link.",
  save: "Save & sync",
  cancel: "Cancel",
  keyLabel: "Web API key (optional)",
  keyPlaceholder: "32-character hex key",
  keyHelp: "The key is optional: without it Steam Pulse reads your public profile and wishlist. With it you also get recently played games and per-game two-week playtime.",
  keySet: "Saved",
  keyClear: "Remove key",
  keyVerify: "Verify key",
  keySaved: "Key saved",
  keyBad: "This key was rejected",
  keyCleared: "Key removed",
  region: "Price region",
  regionHelp: "Store region and currency used for wishlist prices.",
  settings: "Settings",
  autoRefresh: "Refresh on open",
  autoHelp: "Only refreshes when the last sync is more than 20 minutes old.",
  notifyDeals: "Notify me about wishlist sales",
  notifyHelp: "Sends one local notification when a sync finds new discounted items (needs notification permission).",
  notifyTest: "Send a test notification",
  notifyOk: "Test notification sent",
  notifyFail: "Could not send the notification. Check notification permission in Settings.",
  checkCount: "Items to price-check",
  checkHelp: "Checks the first {0} wishlist items on every sync — more items, slower sync.",
  language: "Language",
  preview: "Preview",
  small: "Small",
  medium: "Medium",
  large: "Large",
  about: "About",
  aboutText: "Steam Pulse 0.1.0 · Data from the Steam Web API and the Steam Store, read-only. Not affiliated with Valve.",
  clear: "Clear data and key",
  cleared: "Cleared",
  clearInfo: "The cached snapshot, key and settings were removed.",
  lastTwoWeeks: "2 weeks",
  recentPlay: "Recently played",
  mostPlayed: "Most played",
  wishlistDeals: "Wishlist deals",
  noDeals: "No wishlist sales right now",
  noRecent: "Nothing played in two weeks",
  needKey: "Add a key for playtime",
  offline: "Offline",
  online: "Online",
  ingame: "In game",
  privateProfile: "Private profile",
  statusAway: "Away",
  statusBusy: "Busy",
  statusSnooze: "Snooze",
  wishTotal: "Wishlist",
  open: "Open Steam Pulse to sync",
  pending: "Syncing…",
  dealsCount: "{0} on sale",
  noKeyHint: "Public profile only",
  checked: "checked {0}",
  errAuth: "The API key was rejected",
  errNotFound: "Account not found",
  errPrivate: "This profile is private",
  errNetwork: "Network request failed",
  errRateLimit: "Too many requests, try later",
  errHttp: "Steam returned an error",
  errNoData: "No data received",
  dealNote: "{0} · {1} off",
  regionLabel: "Region",
  localOnly: "Synced locally",
  connectTitle: "Connect Steam",
  connectBody: "Enter a SteamID64, custom ID or profile link. Read-only public data; the API key is optional.",
  openMyProfile: "Open my profile",
  openMyProfileDetail: "Signed in on Steam, the /profiles/7656… in the address bar is your ID",
  pasteClipboard: "Paste from clipboard",
  pasteClipboardDetail: "A profile link works too",
  findSteamId: "SteamID lookup site",
  findSteamIdDetail: "Paste a profile link to get the 17-digit SteamID64",
  pasteEmpty: "No SteamID or profile link on the clipboard",
  myUrlHint: "“/my/” is a shortcut, not an account. Open the page and copy the /profiles/… part of the address.",
  addKeyOptional: "Have a Web API key? Tap to add (optional)",
  getApiKey: "Get a Web API key",
  theme: "Widget theme",
  themeAuto: "Follow system",
  themeLight: "Light",
  themeDark: "Dark",
  showWishlist: "Show wishlist deals",
  gamesCount: "{0} games",
  showWishlistHelp: "Turn it off for a games-only widget: medium shows 3, large 7, small 2 recently played titles and no prices.",
  viewProfile: "View profile",
}

export type Key = keyof typeof en

const zhHans: Record<Key, string> = {
  appName: "Steam Pulse",
  emptyTitle: "还没有连接 Steam",
  emptyBody: "填一下 SteamID 或主页链接就能开始。",
  sync: "同步",
  syncNow: "立即同步",
  syncing: "同步中…",
  synced: "已同步",
  failed: "同步失败",
  never: "从未",
  lastSync: "上次同步",
  justNow: "刚刚",
  agoMin: "{0} 分钟前",
  agoHour: "{0} 小时前",
  agoDay: "{0} 天前",
  account: "账号",
  idLabel: "SteamID / 主页链接",
  idPlaceholder: "7656119… 或 steamcommunity.com/id/name",
  idHelp: "支持 17 位 SteamID64、自定义 ID 或完整主页链接。",
  save: "保存并同步",
  cancel: "取消",
  keyLabel: "Web API Key（可选）",
  keyPlaceholder: "32 位十六进制 key",
  keyHelp: "key 是可选的：不填也能读公开资料和愿望单；填了才能看到「最近在玩」和每款游戏的两周时长。",
  keySet: "已保存",
  keyClear: "移除 key",
  keyVerify: "验证 key",
  keySaved: "key 已保存",
  keyBad: "这个 key 不可用",
  keyCleared: "已移除 key",
  region: "价格区域",
  regionHelp: "决定愿望单价格用的商店区域与货币。",
  settings: "设置",
  autoRefresh: "打开时自动刷新",
  autoHelp: "距上次同步超过 20 分钟才会自动刷新。",
  notifyDeals: "心愿单打折时通知我",
  notifyHelp: "同步时发现新的打折条目就发一条本地通知（需要通知权限）。",
  notifyTest: "发一条测试通知",
  notifyOk: "测试通知已发送",
  notifyFail: "通知发送失败，请到系统设置里检查通知权限。",
  checkCount: "检查条目数",
  checkHelp: "每次同步检查愿望单前 {0} 项的价格，越多越慢。",
  language: "语言",
  preview: "预览",
  small: "小号",
  medium: "中号",
  large: "大号",
  about: "关于",
  aboutText: "Steam Pulse 0.1.0 · 数据来自 Steam Web API 与 Steam 商店，只读。与 Valve 无关。",
  clear: "清除数据与 key",
  cleared: "已清除",
  clearInfo: "本地缓存的快照、key 与设置都已删除。",
  lastTwoWeeks: "近两周",
  recentPlay: "最近在玩",
  mostPlayed: "最常玩",
  wishlistDeals: "愿望单打折",
  noDeals: "愿望单暂无打折",
  noRecent: "近两周没在玩",
  needKey: "填 key 看最近在玩",
  offline: "离线",
  online: "在线",
  ingame: "游戏中",
  privateProfile: "私密资料",
  statusAway: "离开",
  statusBusy: "忙碌",
  statusSnooze: "打盹",
  wishTotal: "愿望单",
  open: "打开 Steam Pulse 同步",
  pending: "同步中…",
  dealsCount: "{0} 个打折",
  noKeyHint: "仅公开资料",
  checked: "已查 {0}",
  errAuth: "key 无效或被拒绝",
  errNotFound: "找不到这个账号",
  errPrivate: "这个资料是私密的",
  errNetwork: "网络连接失败",
  errRateLimit: "请求太频繁，稍后再试",
  errHttp: "Steam 返回了错误",
  errNoData: "没有拿到数据",
  dealNote: "{0} · 省 {1}",
  regionLabel: "区域",
  localOnly: "本地同步",
  connectTitle: "连接 Steam",
  connectBody: "填 SteamID64、自定义 ID 或主页链接。只读公开数据，key 可选。",
  openMyProfile: "打开我的主页",
  openMyProfileDetail: "登录 Steam 后，地址栏里的 /profiles/7656… 就是你的 ID",
  pasteClipboard: "从剪贴板粘贴",
  pasteClipboardDetail: "主页链接也能识别",
  findSteamId: "SteamID 查询网站",
  findSteamIdDetail: "粘贴主页链接，换算成 17 位 SteamID64",
  pasteEmpty: "剪贴板里没有可用的 SteamID 或链接",
  myUrlHint: "「/my/」只是快捷入口，不是账号。请打开主页后复制地址栏里 /profiles/… 那一段。",
  addKeyOptional: "有 Web API Key？点这里填写（可选）",
  getApiKey: "申请 Web API Key",
  theme: "组件主题",
  themeAuto: "跟随系统",
  themeLight: "浅色",
  themeDark: "深色",
  showWishlist: "显示愿望单打折",
  gamesCount: "{0} 款游戏",
  showWishlistHelp: "关掉后组件只显示最近在玩的游戏：中号 3 款、大号 7 款、小号 2 款，不显示任何价格。",
  viewProfile: "查看主页",
}

const zhHant: Record<Key, string> = {
  ...zhHans,
  emptyTitle: "還沒有連接 Steam",
  emptyBody: "填一下 SteamID 或個人檔案連結就能開始。",
  sync: "同步",
  syncNow: "立即同步",
  syncing: "同步中…",
  synced: "已同步",
  failed: "同步失敗",
  never: "從未",
  lastSync: "上次同步",
  justNow: "剛剛",
  agoMin: "{0} 分鐘前",
  agoHour: "{0} 小時前",
  agoDay: "{0} 天前",
  account: "帳號",
  idLabel: "SteamID / 個人檔案連結",
  idPlaceholder: "7656119… 或 steamcommunity.com/id/name",
  idHelp: "支援 17 位 SteamID64、自訂 ID 或完整個人檔案連結。",
  save: "儲存並同步",
  cancel: "取消",
  keyLabel: "Web API Key（可選）",
  keyPlaceholder: "32 位十六進位 key",
  keyHelp: "key 是可選的：不填也能讀公開資料和願望清單；填了才能看到「最近在玩」和每款遊戲的兩週時數。",
  keySet: "已儲存",
  keyClear: "移除 key",
  keyVerify: "驗證 key",
  keySaved: "key 已儲存",
  keyBad: "這個 key 無法使用",
  keyCleared: "已移除 key",
  region: "價格區域",
  regionHelp: "決定願望清單價格用的商店區域與貨幣。",
  settings: "設定",
  autoRefresh: "開啟時自動重新整理",
  autoHelp: "距上次同步超過 20 分鐘才會自動重新整理。",
  notifyDeals: "願望清單特價時通知我",
  notifyHelp: "同步時發現新的特價項目就發一則本機通知（需要通知權限）。",
  notifyTest: "發一則測試通知",
  notifyOk: "測試通知已送出",
  notifyFail: "通知傳送失敗，請到系統設定檢查通知權限。",
  checkCount: "檢查項目數",
  checkHelp: "每次同步檢查願望清單前 {0} 項的價格，越多越慢。",
  language: "語言",
  preview: "預覽",
  small: "小號",
  medium: "中號",
  large: "大號",
  about: "關於",
  aboutText: "Steam Pulse 0.1.0 · 資料來自 Steam Web API 與 Steam 商店，唯讀。與 Valve 無關。",
  clear: "清除資料與 key",
  cleared: "已清除",
  clearInfo: "本機快照、key 與設定都已刪除。",
  lastTwoWeeks: "近兩週",
  recentPlay: "最近在玩",
  mostPlayed: "最常玩",
  wishlistDeals: "願望清單特價",
  noDeals: "願望清單暫無特價",
  noRecent: "近兩週沒在玩",
  needKey: "填 key 看最近在玩",
  offline: "離線",
  online: "線上",
  ingame: "遊戲中",
  privateProfile: "私人檔案",
  statusAway: "離開",
  statusBusy: "忙碌",
  statusSnooze: "打盹",
  wishTotal: "願望清單",
  open: "打開 Steam Pulse 同步",
  pending: "同步中…",
  dealsCount: "{0} 個特價",
  noKeyHint: "僅公開資料",
  checked: "已查 {0}",
  errAuth: "key 無效或被拒絕",
  errNotFound: "找不到這個帳號",
  errPrivate: "這個檔案是私人的",
  errNetwork: "網路連線失敗",
  errRateLimit: "請求太頻繁，稍後再試",
  errHttp: "Steam 回傳了錯誤",
  errNoData: "沒有取得資料",
  dealNote: "{0} · 省 {1}",
  regionLabel: "區域",
  localOnly: "本機同步",
  connectTitle: "連接 Steam",
  connectBody: "填 SteamID64、自訂 ID 或個人檔案連結。唯讀公開資料，key 可選。",
  openMyProfile: "開啟我的個人檔案",
  openMyProfileDetail: "登入 Steam 後，網址列裡的 /profiles/7656… 就是你的 ID",
  pasteClipboard: "從剪貼簿貼上",
  pasteClipboardDetail: "個人檔案連結也能辨識",
  findSteamId: "SteamID 查詢網站",
  findSteamIdDetail: "貼上個人檔案連結，換算成 17 位 SteamID64",
  pasteEmpty: "剪貼簿裡沒有可用的 SteamID 或連結",
  myUrlHint: "「/my/」只是捷徑，不是帳號。請開啟個人檔案後複製網址列裡 /profiles/… 那一段。",
  addKeyOptional: "有 Web API Key？點這裡填寫（可選）",
  getApiKey: "申請 Web API Key",
  theme: "組件主題",
  themeAuto: "跟隨系統",
  themeLight: "淺色",
  themeDark: "深色",
  showWishlist: "顯示願望清單特價",
  gamesCount: "{0} 款遊戲",
  showWishlistHelp: "關掉後組件只顯示最近在玩的遊戲：中號 3 款、大號 7 款、小號 2 款，不顯示任何價格。",
  viewProfile: "查看個人檔案",
}

const DICTS: Record<number, Record<Key, string>> = { 1: zhHans, 2: zhHant, 3: en }

export function languageOptions(): string[] {
  return ["自动 / Auto", "简体中文", "繁體中文", "English"]
}

function deviceLang(): number {
  try {
    const codes: string[] = []
    const p = typeof Device !== "undefined" ? Device : null
    if (p && typeof p.preferredLanguage === "string") codes.push(p.preferredLanguage)
    if (p && Array.isArray(p.preferredLanguages)) codes.push(...p.preferredLanguages)
    const first = (codes[0] || "").toLowerCase()
    if (first.startsWith("zh")) return /hant|tw|hk|mo/.test(first) ? 2 : 1
    if (first.startsWith("en")) return 3
    return 3
  } catch {
    return 3
  }
}

function hasStorage(): boolean {
  return typeof Storage !== "undefined" && !!Storage
}

export function languageChoice(): number {
  if (!hasStorage()) return DEFAULT_PREFS.language
  const v = Storage.get(LANG_KEY)
  return Number.isInteger(v) && Number(v) >= 0 && Number(v) <= 3 ? Number(v) : 0
}

export function setLanguage(choice: number): void {
  if (hasStorage()) Storage.set(LANG_KEY, choice)
}

export function activeLang(): number {
  const c = languageChoice()
  return c === 0 ? deviceLang() : c
}

export function t(key: Key, ...args: (string | number)[]): string {
  const dict = DICTS[activeLang()] || en
  let s = dict[key] || en[key] || key
  args.forEach((a, i) => {
    s = s.split(`{${i}}`).join(String(a))
  })
  return s
}

/** 商店接口的 l= 参数 */
export function storeLang(): string {
  const l = activeLang()
  if (l === 1) return "schinese"
  if (l === 2) return "tchinese"
  return "english"
}
