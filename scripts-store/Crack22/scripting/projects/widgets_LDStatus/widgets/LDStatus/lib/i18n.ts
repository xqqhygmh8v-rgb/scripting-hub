declare const Device: any

// 依次为简体、繁体、英文、日文。标签只用于展示，不更改缓存键。
export function language(): number {
  const tags: string[] = []
  function add(value: unknown) {
    if (typeof value === "string") tags.push(value)
    else if (Array.isArray(value)) value.forEach(add)
  }
  if (typeof Device !== "undefined") {
    try { add(typeof Device.preferredLanguage === "function" ? Device.preferredLanguage() : Device.preferredLanguage) } catch {}
    try { add(Device.preferredLanguages) } catch {}
    try { add(Device.systemLanguageTag); add(Device.systemLocale) } catch {}
  }
  for (const tag of tags) {
    const parts = tag.toLowerCase().trim().split(/[-_]/)
    if (parts[0] === "ja") return 3
    if (parts[0] === "en") return 2
    if (parts[0] === "zh") {
      if (parts.includes("hant")) return 1
      if (parts.includes("hans")) return 0
      return parts.some(p => ["tw", "hk", "mo"].includes(p)) ? 1 : 0
    }
  }
  return 2
}
declare const Storage: any
const key = 'LDStatus.language.v1'
const codes = ['system','zh-Hans','zh-Hant','en','ja']
export function languageChoice(): number {
  try { return Math.max(0, codes.indexOf(Storage.get(key))) } catch { return 0 }
}
let lang = languageChoice() - 1
if (lang < 0) lang = language()
export function setLanguage(choice: number) {
  if (!Number.isInteger(choice) || !codes[choice]) return
  Storage.set(key, codes[choice])
  lang = choice === 0 ? language() : choice - 1
}
export function languageOptions() {
  return [t('systemLanguage'), '简体中文', '繁體中文', 'English', '日本語']
}
const dict = {
  loginExpiredTitle: ["Linux.do 需要重新登录","Linux.do 需要重新登入","Sign in to Linux.do again","Linux.do に再ログイン"],
  loginExpiredBody: ["请打开 LDStatus，登录 Linux.do 后同步。","請開啟 LDStatus，登入 Linux.do 後同步。","Open LDStatus and sign in to Linux.do to sync.","LDStatus を開いて Linux.do にログインしてください。"],
  expired: ["需登录","需登入","Sign in","要ログイン"],
  verify: ["需验证","需驗證","Verify","要認証"],
  stale: ["未更新","未更新","Not updated","未更新"],
  active: ["已登录","已登入","Signed in","ログイン済み"],
  uncertain: ["状态未确认","狀態未確認","Unconfirmed","未確認"],
  checked: ["上次检测","上次檢查","Last check","前回の確認"],
  successTime: ["上次成功同步","上次成功同步","Last successful sync","前回の同期成功"],
  autoSync: ["前台自动刷新","前景自動重新整理","Auto-refresh while open","開いている間は自動更新"],
  notify: ["登录失效提醒","登入失效提醒","Sign-in alerts","ログイン切れの通知"],
  autoHelp: ["首次同步后，打开时自动刷新，前台每 20 分钟重试。需允许 Scripting 通知，后台不持续检测。","首次同步後，開啟時自動更新，前景每 20 分鐘重試。需允許 Scripting 通知，背景不持續檢查。","After the first sync, refresh on launch and every 20 minutes while open. Allow Scripting notifications. No continuous background checks.","初回同期後は起動時と表示中20分ごとに更新。通知を許可してください。バックグラウンドでの常時確認はありません。"],
  blocked: ["未能发送提醒，请检查系统通知权限。","無法傳送提醒，請檢查通知權限。","Could not send alert. Check notification permissions.","通知できません。通知の許可を確認してください。"],
  badgeHelp: ["只改变外观，不改变实际等级。","只變更外觀，不變更實際等級。","Appearance only. Your level stays the same.","見た目のみ変更します。レベルは変わりません。"],
  languageLabel: ["语言 / Language","語言 / Language","Language","言語 / Language"],
  systemLanguage: ["跟随系统","跟隨系統","System default","システム設定"],
  chooseLevel: ["设置当前等级","設定目前等級","Set current level","現在のレベルを設定"],
  levelHelp: ["仅在无法自动读取时使用。请选当前等级，不是升级目标。","僅在無法自動讀取時使用。請選目前等級，不是升級目標。","Choose your current level, not the goal. Only used when automatic detection fails.","自動取得できないときのみ使用します。目標ではなく現在のレベルを選択してください。"],
  manual: ["手动","手動","Manual","手動"],
  connect: ["连接 Linux.do","連接 Linux.do","Connect to Linux.do","Linux.do に接続"],
  intro: ["登录后，等升级指标显示再关闭窗口。","登入後，等升級指標顯示再關閉視窗。","Sign in and wait for the metrics to appear before closing the window.","ログイン後、昇格条件が表示されてから画面を閉じてください。"],
  recent: ["最近记录","最近紀錄","Recent activity","最近の記録"],
  failed: ["同步失败","同步失敗","Sync failed","同期できませんでした"],
  retry: ["未能读取页面，请稍后重试。","無法讀取頁面，請稍後再試。","Couldn’t read the page. Please try again.","ページを読み取れません。もう一度お試しください。"],
  synced: ["已同步","已同步","Synced","同期済み"],
  met: ["已达成","已達成","met","達成"],
  limit: ["最多选择 6 项","最多選擇 6 項","Up to 6 metrics","最大6項目"],
  unpin: ["请先关闭一项再选择。","請先關閉一項再選擇。","Deselect a metric first.","先に項目を1つ解除してください。"],
  previewError: ["无法预览","無法預覽","Preview unavailable","プレビューできません"],
  cleared: ["已清除","已清除","Data cleared","削除しました"],
  clearInfo: ["仅清除本机记录，不会退出登录。","僅清除本機紀錄，不會登出。","Clears local records without signing you out.","端末の記録のみを削除します。ログアウトはしません。"],
  sync: ["同步","同步","Sync","同期"],
  busy: ["正在同步…","正在同步…","Syncing…","同期中…"],
  login: ["登录 Linux.do 并同步","登入 Linux.do 並同步","Sign in to Linux.do & sync","Linux.do にログインして同期"],
  refresh: ["仅刷新数据","僅重新整理資料","Refresh data","データを更新"],
  last: ["上次同步","上次同步","Last sync","最終同期"],
  period: ["近 # 天","近 # 天","Last # days","過去#日間"],
  requirements: ["升级要求","升級要求","Requirements","昇格条件"],
  gaps: ["优先补足","優先補足","Focus next","優先項目"],
  history: ["历史","歷史","History","履歴"],
  select: ["中组件显示","中型小工具顯示","Medium widget","中サイズの表示項目"],
  auto: ["自动","自動","Auto","自動"],
  selectHelp: ["按勾选顺序显示，最多 6 项。全部关闭时优先显示两项未达标指标。","依勾選順序顯示，最多 6 項。全部關閉時優先顯示兩項未達標指標。","Choose up to 6 metrics in display order. Turn all off to prioritize two unmet goals.","選択順に最大6項目を表示します。すべてオフにすると未達成の項目を優先して2件まで表示します。"],
  selectLater: ["同步后可选择指标。","同步後可選擇指標。","Sync first to choose metrics.","同期後に項目を選べます。"],
  preview: ["组件预览","小工具預覽","Widget preview","ウィジェットのプレビュー"],
  small: ["小尺寸","小型","Small","小"], medium: ["中尺寸","中型","Medium","中"], large: ["大尺寸","大型","Large","大"],
  data: ["数据","資料","Data","データ"], clear: ["清除本机数据","清除本機資料","Clear local data","端末のデータを削除"],
  about: ["说明","說明","About","概要"],
  info: ["组件显示最近一次有效记录。请打开脚本同步 Linux.do 的信任等级。","小工具顯示上一次有效紀錄。請開啟腳本同步 Linux.do 的信任等級。","Widgets show the last valid snapshot. Open the script to sync your Linux.do trust level.","直近の有効な記録を表示します。スクリプトを開いて Linux.do の信頼レベルを同期してください。"],
  startup: ["LDStatus 启动失败","LDStatus 啟動失敗","LDStatus failed to start","LDStatus を起動できませんでした"],
  badgeStyle: ["等级徽章样式","等級徽章樣式","Level badge style","レベルバッジのスタイル"],
  badgeClassic: ["海盐青","海鹽青","Sea glass","シーグラス"],
  badgeGold: ["香槟金","香檳金","Champagne","シャンパン"],
  badgeViolet: ["暮光紫","暮光紫","Twilight","トワイライト"],
  badgeBlue: ["冰川蓝","冰川藍","Glacier","氷河ブルー"],
  badgeRose: ["玫瑰石","玫瑰石","Rose quartz","ローズクォーツ"],
  badgeMono: ["极简石墨","極簡石墨","Graphite","グラファイト"],
  done: ["全部达成","全部達成","All met","すべて達成"], left: ["还差 # 项","還差 # 項","# left","残り#項目"],
  max: ["上限","上限","max","上限"], lastN: ["近 # 次","近 # 次","Last #","直近#回"],
  pending: ["待同步","待同步","Sync","未同期"], empty: ["尚未同步","尚未同步","Not synced","未同期"],
  open: ["打开 LDStatus，登录 Linux.do 并同步","開啟 LDStatus，登入 Linux.do 並同步","Open LDStatus to sign in and sync.","LDStatus でログインし、同期してください。"],
  now: ["刚刚","剛剛","Just now","たった今"], min: ["# 分钟前","# 分鐘前","#m ago","#分前"], hour: ["# 小时前","# 小時前","#h ago","#時間前"],
  challenge: ["请在 Linux.do 窗口内完成网页验证。","請在 Linux.do 視窗內完成網頁驗證。","Complete verification in the Linux.do window.","Linux.do の画面で認証を完了してください。"],
  level: ["无法确认当前等级，请重试。","無法確認目前等級，請再試一次。","Current level not found. Try again.","現在のレベルを確認できません。再試行してください。"],
  partial: ["指标不完整，请等页面加载完再试。","指標不完整，請等頁面載入完再試。","Incomplete metrics. Wait for the page to load and retry.","項目が不足しています。読み込み後に再試行してください。"],
  conflict: ["指标与页面记录不一致，请刷新后重试。","指標與頁面紀錄不一致，請重新整理後再試。","Metrics don’t match the page. Refresh and retry.","ページの集計と一致しません。更新して再試行してください。"],
  web: ["当前版本不支持网页容器。","目前版本不支援網頁容器。","WebView is unavailable.","WebView を利用できません。"],
  sign: ["登录 Linux.do","登入 Linux.do","Sign in to Linux.do","Linux.do にログイン"],
} as const
export function t(k: keyof typeof dict, n?: number | string): string {
  return dict[k][lang].replace("#", String(n ?? ""))
}
const labels: Record<string, string[]> = {
  访问天数: ["造訪天數","Days visited","訪問日数"], 浏览话题: ["瀏覽話題","Topics viewed","閲覧トピック"],
  阅读帖子: ["閱讀貼文","Posts read","既読投稿"], 回复话题: ["回覆話題","Topics replied to","返信トピック"],
  点赞: ["按讚","Likes given","いいねした数"], 获赞: ["獲讚","Likes received","獲得いいね"],
  获赞天数: ["獲讚天數","Days liked","獲得日数"], 获赞用户: ["獲讚人數","Unique likers","いいねした人"],
  累计浏览话题: ["累計瀏覽話題","All-time topics","累計トピック"], 累计阅读帖子: ["累計閱讀貼文","All-time reads","累計既読投稿"],
  举报获认可的帖子: ["檢舉成立的貼文","Flagged posts","通報成立投稿"], 举报人数: ["檢舉人數","Flaggers","通報者数"], 阅读时间: ["閱讀時間","Reading time","閲覧時間"],
}
export function metric(name: string, compact = false): string {
  if (compact && lang === 2) {
    const short: Record<string,string> = { 访问天数: "Visits", 浏览话题: "Topics", 阅读帖子: "Reads", 回复话题: "Replies", 点赞: "Given", 获赞: "Liked", 获赞天数: "Like days", 获赞用户: "Likers", 累计浏览话题: "All topics", 累计阅读帖子: "All reads", 举报获认可的帖子: "Flagged", 举报人数: "Flaggers", 阅读时间: "Time" }
    if (short[name]) return short[name]
  }
  if (compact && name === "举报获认可的帖子" && lang < 2) return lang ? "檢舉成立" : "有效举报"
  return labels[name]?.[lang-1] ?? name
}
