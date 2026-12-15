declare const Device: any
declare const Storage: any

// 依次为简体、繁体、英文、日文。
export function detect(): number {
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

const KEY = "github-pulse.language.v1"
const codes = ["system", "zh-Hans", "zh-Hant", "en", "ja"]

export function languageChoice(): number {
  try { return Math.max(0, codes.indexOf(Storage.get(KEY))) } catch { return 0 }
}

let lang = languageChoice() - 1
if (lang < 0) lang = detect()

export function setLanguage(choice: number) {
  if (!Number.isInteger(choice) || !codes[choice]) return
  try { Storage.set(KEY, codes[choice]) } catch {}
  lang = choice === 0 ? detect() : choice - 1
}

export function languageOptions(): string[] {
  return [t("system"), "简体中文", "繁體中文", "English", "日本語"]
}

const dict = {
  today: ["今日提交", "今日提交", "Today", "今日"],
  lastYear: ["近一年贡献", "近一年貢獻", "Last 12 months", "過去1年の貢献"],
  contribShort: ["贡献", "貢獻", "Contribs", "貢献"],
  contributions: ["贡献", "貢獻", "contributions", "貢献"],
  streak: ["连续", "連續", "Streak", "連続"],
  best: ["最长", "最長", "Best", "最長"],
  activeDays: ["活跃天", "活躍天", "Active days", "活動日数"],
  followers: ["关注者", "關注者", "Followers", "フォロワー"],
  following: ["正在关注", "正在關注", "Following", "フォロー中"],
  repos: ["仓库", "儲存庫", "Repos", "リポジトリ"],
  stars: ["星标", "星標", "Stars", "スター"],
  days: ["天", "天", "days", "日"],
  less: ["少", "少", "Less", "少"],
  more: ["多", "多", "More", "多"],
  mon: ["一", "一", "Mon", "月"],
  wed: ["三", "三", "Wed", "水"],
  fri: ["五", "五", "Fri", "金"],
  recentRepos: ["最近活跃仓库", "最近活躍儲存庫", "Recently active", "最近のリポジトリ"],
  noRepos: ["暂无仓库数据", "暫無儲存庫資料", "No repositories", "リポジトリがありません"],
  joined: ["加入于 #", "加入於 #", "Joined #", "# に参加"],

  loginLabel: ["GitHub 用户名", "GitHub 使用者名稱", "GitHub username", "GitHub ユーザー名"],
  loginPlaceholder: ["例如 octocat", "例如 octocat", "e.g. octocat", "例: octocat"],
  loginHelp: ["公开数据无需登录。填用户名即可显示贡献、仓库与关注者。", "公開資料無需登入。填使用者名稱即可顯示貢獻、儲存庫與關注者。", "Public data needs no sign-in. Enter a username to show contributions, repos and followers.", "公開データはログイン不要。ユーザー名を入れると貢献・リポジトリ・フォロワーを表示します。"],
  save: ["保存", "儲存", "Save", "保存"],
  tokenLabel: ["访问令牌（可选）", "存取權杖（選用）", "Access token (optional)", "アクセストークン（任意）"],
  tokenPlaceholder: ["github_pat_… 或 ghp_…", "github_pat_… 或 ghp_…", "github_pat_… or ghp_…", "github_pat_… 或 ghp_…"],
  tokenHelp: ["只读 PAT 可读取私有贡献、精确年度统计，并把接口额度从 60 次/小时提到 5,000 次/小时。令牌存于钥匙串。", "唯讀 PAT 可讀取私有貢獻、精確年度統計，並把 API 額度從 60 次/小時提高到 5,000 次/小時。權杖存於鑰匙圈。", "A read-only PAT unlocks private contributions, exact yearly totals and raises the API limit from 60 to 5,000 requests/hour. Stored in the keychain.", "読み取り専用 PAT でプライベート貢献と正確な年間統計を取得し、API 制限を毎時60回から5,000回に上げます。キーチェーンに保存します。"],
  tokenSet: ["已保存", "已儲存", "Saved", "保存済み"],
  tokenClear: ["移除令牌", "移除權杖", "Remove token", "トークンを削除"],
  tokenVerify: ["验证令牌", "驗證權杖", "Verify token", "トークンを確認"],
  quota: ["配额 #/#", "配額 #/#", "Quota #/#", "クォータ #/#"],
  tokenBad: ["令牌无效或已过期", "權杖無效或已過期", "Token is invalid or expired", "トークンが無効か期限切れです"],
  tokenSaved: ["令牌已保存", "權杖已儲存", "Token saved", "トークンを保存しました"],
  tokenCleared: ["令牌已移除", "權杖已移除", "Token removed", "トークンを削除しました"],

  sync: ["同步", "同步", "Sync", "同期"],
  syncNow: ["同步 GitHub", "同步 GitHub", "Sync GitHub", "GitHub を同期"],
  syncing: ["正在同步…", "正在同步…", "Syncing…", "同期中…"],
  refresh: ["仅刷新数据", "僅重新整理資料", "Refresh data", "データを更新"],
  lastSync: ["上次同步", "上次同步", "Last sync", "最終同期"],
  never: ["尚未同步", "尚未同步", "Never", "未同期"],
  source: ["数据来源", "資料來源", "Source", "データ元"],
  sourceGraphQL: ["GraphQL（令牌）", "GraphQL（權杖）", "GraphQL (token)", "GraphQL（トークン）"],
  sourceOfficial: ["GitHub 网页", "GitHub 網頁", "GitHub web", "GitHub ウェブ"],
  sourceThird: ["公开镜像", "公開鏡像", "Public mirror", "公開ミラー"],
  partial: ["令牌未生效，已退回公开数据", "權杖未生效，已退回公開資料", "Token not used; fell back to public data", "トークン未使用。公開データを使用しました"],
  synced: ["已同步", "已同步", "Synced", "同期済み"],
  failed: ["同步失败", "同步失敗", "Sync failed", "同期できませんでした"],
  notfound: ["找不到这个 GitHub 用户", "找不到這個 GitHub 使用者", "GitHub user not found", "GitHub ユーザーが見つかりません"],
  authFail: ["令牌无权限，请换一个只读 PAT", "權杖無權限，請換一個唯讀 PAT", "Token lacks permission. Use a read-only PAT.", "トークンの権限が不足しています。読み取り専用 PAT を使用してください。"],
  rateLimit: ["接口额度已用完，请稍后再试或填写令牌", "API 額度已用完，請稍後再試或填寫權杖", "API quota exhausted. Try later or add a token.", "API クォータを使い切りました。後で再試行するかトークンを設定してください。"],
  network: ["网络连接失败，请检查网络", "網路連線失敗，請檢查網路", "Network error. Check your connection.", "ネットワークエラー。接続を確認してください。"],
  nodata: ["没读到贡献数据，请稍后重试", "沒讀到貢獻資料，請稍後再試", "No contribution data. Try again later.", "貢献データを取得できません。後で再試行してください。"],
  httpError: ["GitHub 返回异常，请稍后重试", "GitHub 傳回異常，請稍後再試", "GitHub returned an error. Try again later.", "GitHub からエラーが返されました。後で再試行してください。"],
  retry: ["重试", "重試", "Retry", "再試行"],

  settings: ["显示", "顯示", "Display", "表示"],
  accent: ["强调色", "強調色", "Accent", "アクセント"],
  accentGreen: ["森林绿", "森林綠", "Forest", "フォレスト"],
  accentBlue: ["冰川蓝", "冰川藍", "Glacier", "グレイシャー"],
  accentGraphite: ["石墨", "石墨", "Graphite", "グラファイト"],
  showRepos: ["大组件显示最近仓库", "大型小工具顯示最近儲存庫", "Show recent repos in large widget", "大サイズに最近のリポジトリを表示"],
  useAvatar: ["左上角用 GitHub 头像", "左上角用 GitHub 頭像", "GitHub avatar", "GitHub のアバター"],
  useAvatarHelp: ["关闭则显示默认图标。头像在同步时下载到本机，圆形显示。", "關閉則顯示預設圖示。頭像在同步時下載到本機，圓形顯示。", "Turn off to use the default icon. The avatar is downloaded during sync and shown as a circle.", "オフにすると既定のアイコン。アバターは同期時に端末へ保存され、円形で表示されます。"],
  mediumCompact: ["中号用精简版", "中號用精簡版", "Compact medium", "中サイズをコンパクトに"],
  mediumCompactHelp: ["关闭则显示四列统计 + 整年热力图；开启则只留今日、贡献、最长和更大的热力图。", "關閉則顯示四欄統計 + 整年熱力圖；開啟則只留今日、貢獻、最長和更大的熱力圖。", "Off: four stat columns plus the full-year graph. On: just today, total, best, and a larger graph.", "オフ：4列の統計＋一年のヒートマップ。オン：今日・合計・最長と大きめのヒートマップのみ。"],
  showReposHelp: ["关闭后大组件会给热力图更多空间。", "關閉後大型小工具會給熱力圖更多空間。", "Turn off to give the heatmap more room.", "オフにするとヒートマップが広くなります。"],
  language: ["语言 / Language", "語言 / Language", "Language", "言語 / Language"],
  system: ["跟随系统", "跟隨系統", "System default", "システム設定"],

  preview: ["组件预览", "小工具預覽", "Widget preview", "ウィジェットのプレビュー"],
  small: ["小尺寸", "小型", "Small", "小"],
  medium: ["中尺寸", "中型", "Medium", "中"],
  large: ["大尺寸", "大型", "Large", "大"],

  autoRefresh: ["打开时自动刷新", "開啟時自動重新整理", "Refresh on open", "起動時に更新"],
  autoHelp: ["打开脚本时自动同步，前台每 20 分钟检查一次；后台不会持续联网。", "開啟腳本時自動同步，前景每 20 分鐘檢查一次；背景不會持續連網。", "Syncs on launch and every 20 minutes while open. No background networking.", "起動時と表示中20分ごとに更新します。バックグラウンドでは通信しません。"],

  data: ["数据", "資料", "Data", "データ"],
  clear: ["清除本机数据", "清除本機資料", "Clear local data", "端末のデータを削除"],
  cleared: ["已清除", "已清除", "Cleared", "削除しました"],
  clearInfo: ["只清除本机快照与令牌，不影响 GitHub 账号。", "只清除本機快照與權杖，不影響 GitHub 帳號。", "Removes the local snapshot and token. Your GitHub account is untouched.", "端末のスナップショットとトークンだけを削除します。GitHub アカウントには影響しません。"],

  about: ["说明", "說明", "About", "概要"],
  aboutText: ["数据全部来自 GitHub 官方接口；无令牌时使用公开镜像读取贡献日历。组件显示最近一次同步的快照。", "資料全部來自 GitHub 官方介面；無權杖時使用公開鏡像讀取貢獻日曆。小工具顯示最近一次同步的快照。", "Data comes from GitHub's official API. Without a token, a public mirror supplies the contribution calendar. Widgets show the last synced snapshot.", "データは GitHub 公式 API から取得します。トークン未設定時は公開ミラーから貢献カレンダーを取得します。ウィジェットは最後に同期した内容を表示します。"],

  emptyTitle: ["还没绑定 GitHub", "還沒綁定 GitHub", "No GitHub account yet", "GitHub が未設定です"],
  emptyBody: ["填入用户名后同步，组件会显示今日提交、连续天数和一年热力图。", "填入使用者名稱後同步，小工具會顯示今日提交、連續天數和一年熱力圖。", "Enter a username and sync to see today's commits, streaks and a year-long heatmap.", "ユーザー名を入力して同期すると、今日のコミット・連続日数・1年のヒートマップを表示します。"],
  open: ["打开 GitHub Pulse 并同步", "開啟 GitHub Pulse 並同步", "Open GitHub Pulse to sync", "GitHub Pulse を開いて同期"],

  updated: ["更新", "更新", "Updated", "更新"],
  pending: ["待同步", "待同步", "Not synced", "未同期"],
  agoMin: ["# 分钟前", "# 分鐘前", "#m ago", "#分前"],
  agoHour: ["# 小时前", "# 小時前", "#h ago", "#時間前"],
  justNow: ["刚刚", "剛剛", "Just now", "たった今"],
  account: ["账号", "帳號", "Account", "アカウント"],
  publicOnly: ["仅公开贡献", "僅公開貢獻", "Public only", "公開のみ"],
} as const

export type Key = keyof typeof dict

export function t(k: Key, n?: number | string): string {
  const row = dict[k] || dict.aboutText
  return String(row[lang] ?? row[2]).replace("#", String(n ?? ""))
}
