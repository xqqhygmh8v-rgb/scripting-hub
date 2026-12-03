export type Lang = 'zh-Hans' | 'zh-Hant' | 'ja' | 'en'

export interface Strings {
  appTitle: string
  appSubtitle: string
  close: string
  statusDemo: string
  statusConnected: string
  statusSignedOut: string
  updatedAt: string
  language: string
  langAuto: string
  langZhHans: string
  langZhHant: string
  langJa: string
  langEn: string
  layoutPreview: string
  sizeSmall: string
  sizeMedium: string
  sizeLarge: string
  refresh: string
  loginDiscord: string
  connectionSettings: string
  signOut: string
  connections: string
  widgetDisplay: string
  connectionsHint: string
  all: string
  clear: string
  noConnections: string
  noPublicConnections: string
  noPublicHint: string
  profileNotLoaded: string
  readonlyFooter: string
  settingsTitle: string
  settingsIntro: string
  appSection: string
  applicationId: string
  applicationIdHint: string
  appIdLocked: string
  openPortal: string
  portalInfo: string
  callbackSection: string
  copy: string
  copying: string
  callbackCopied: string
  callbackHint: string
  privacySection: string
  showPrivate: string
  privateHint: string
  save: string
  saveAuthorize: string
  reauthorize: string
  waitingAuth: string
  saving: string
  opening: string
  signOutConfirmTitle: string
  signOutConfirmMessage: string
  signOutConfirm: string
  cancel: string
  signingOut: string
  signedOut: string
  loginPrompt: string
  yourIdentity: string
  demoBadge: string
  demoFooter: string
  notPublic: string
  registered: string
  verified: string
  unverified: string
  joinedIn: string
  ageLessMonth: string
  ageMonths: string
  ageYears: string
  ageYearsMonths: string
  remaining: string
  appsCount: string
  errorAuth: string
  errorExpired: string
  errorRate: string
  errorDenied: string
  errorStorage: string
  errorConfig: string
  errorResponse: string
  errorNetwork: string
  errorGeneric: string
  errorOpenBrowser: string
  errorModifyId: string
  loadingProfile: string
  refreshing: string
  waitingExitConfirm: string
  widgetLoginNotice: string
  expiredNotice: string
}

export const zhHans: Strings = {
  appTitle: '数字身份',
  appSubtitle: '资料、关联应用与注册时长。',
  close: '关闭',
  statusDemo: '演示模式 · 不是你的账号',
  statusConnected: '已连接 Discord',
  statusSignedOut: '未登录',
  updatedAt: '资料更新',
  language: '语言',
  langAuto: '自动',
  langZhHans: '简',
  langZhHant: '繁',
  langJa: '日',
  langEn: 'EN',
  layoutPreview: '布局预览',
  sizeSmall: '小',
  sizeMedium: '中',
  sizeLarge: '大',
  refresh: '刷新',
  loginDiscord: '登录 Discord',
  connectionSettings: '连接设置',
  signOut: '退出',
  connections: '关联应用',
  widgetDisplay: '组件展示',
  connectionsHint: '勾选会出现在小组件；中组件前 3 个，大组件最多 7 个。',
  all: '全部',
  clear: '清空',
  noConnections: '暂无公开的关联应用',
  noPublicConnections: '暂无公开的关联应用；可以在 Discord 中管理 Connections。',
  noPublicHint: '暂无可显示的关联应用。',
  profileNotLoaded: '资料尚未获取成功，请稍后刷新。',
  readonlyFooter: '只读授权 · 不读取消息与邮箱 · 凭据保存在本机钥匙串',
  settingsTitle: '连接设置',
  settingsIntro: '只需要 Application ID。不要粘贴用户 Token、Bot Token 或 Client Secret。',
  appSection: '应用',
  applicationId: 'Application ID',
  applicationIdHint: '16–22 位数字',
  appIdLocked: '修改 Application ID 前请先退出。',
  openPortal: '打开开发者门户',
  portalInfo: '复制 General Information 中的 Application ID。',
  callbackSection: '回调地址',
  copy: '复制',
  copying: '正在复制…',
  callbackCopied: '回调地址已复制。',
  callbackHint: '需逐字一致；脚本改名后要重新配置。',
  privacySection: '隐私',
  showPrivate: '显示非公开关联账号',
  privateHint: '开启后这些账号会出现在小组件上。关闭会清理本地隐私缓存，但不会修改 Discord 的隐私设置。',
  save: '保存',
  saveAuthorize: '保存并授权',
  reauthorize: '重新授权',
  waitingAuth: '等待 Discord 授权…',
  saving: '正在保存…',
  opening: '正在打开…',
  signOutConfirmTitle: '退出 Discord？',
  signOutConfirmMessage: '将清除本机授权、资料缓存和头像。不会解除 Discord 服务器端授权；可在 Discord「用户设置 → 已授权的应用」撤销。',
  signOutConfirm: '退出并清除',
  cancel: '取消',
  signingOut: '正在退出并清理…',
  signedOut: '已退出并清除本机资料。',
  loginPrompt: '登录 Discord 后查看资料与关联应用',
  yourIdentity: '你的数字身份',
  demoBadge: '演示',
  demoFooter: '演示数据 · 非真实账号',
  notPublic: '未公开',
  registered: '注册',
  verified: '已验证',
  unverified: '未验证',
  joinedIn: '{date} 年加入',
  ageLessMonth: '不足 1 个月',
  ageMonths: '{n} 个月',
  ageYears: '{n} 年',
  ageYearsMonths: '{y} 年 {m} 个月',
  remaining: '查看其余 {n} 个 ›',
  appsCount: '{n} 个关联应用',
  errorAuth: '授权已失效，请重新登录',
  errorExpired: '打开脚本续期',
  errorRate: 'Discord 限流，稍后自动重试',
  errorDenied: '缺少授权，请重新登录',
  errorStorage: '安全存储不可用，请解锁设备后重试',
  errorConfig: '请先填写正确的 Application ID',
  errorResponse: 'Discord 返回资料不完整',
  errorNetwork: '连接失败，保留上次资料',
  errorGeneric: '操作未完成；如取消了授权，可再次登录',
  errorOpenBrowser: '无法打开浏览器，请稍后重试。',
  errorModifyId: '请先退出当前账号，再修改 Application ID。',
  loadingProfile: '正在读取资料…',
  refreshing: '正在刷新…',
  waitingExitConfirm: '等待退出确认…',
  widgetLoginNotice: '点击组件登录 Discord',
  expiredNotice: '打开脚本续期',
}

export const zhHant: Strings = {
  appTitle: '數位身分',
  appSubtitle: '資料、關聯應用與註冊時長。',
  close: '關閉',
  statusDemo: '演示模式 · 不是你的帳號',
  statusConnected: '已連接 Discord',
  statusSignedOut: '未登入',
  updatedAt: '資料更新',
  language: '語言',
  langAuto: '自動',
  langZhHans: '簡',
  langZhHant: '繁',
  langJa: '日',
  langEn: 'EN',
  layoutPreview: '版面預覽',
  sizeSmall: '小',
  sizeMedium: '中',
  sizeLarge: '大',
  refresh: '重新整理',
  loginDiscord: '登入 Discord',
  connectionSettings: '連線設定',
  signOut: '登出',
  connections: '關聯應用',
  widgetDisplay: '元件顯示',
  connectionsHint: '勾選會出現在小工具；中元件前 3 個，大元件最多 7 個。',
  all: '全部',
  clear: '清除',
  noConnections: '暫無公開的關聯應用',
  noPublicConnections: '暫無公開的關聯應用；可以在 Discord 中管理 Connections。',
  noPublicHint: '暫無可顯示的關聯應用。',
  profileNotLoaded: '資料尚未取得成功，請稍後重新整理。',
  readonlyFooter: '唯讀授權 · 不讀取訊息與電子郵件 · 憑證儲存在本機鑰匙圈',
  settingsTitle: '連線設定',
  settingsIntro: '只需要 Application ID。請勿貼上使用者 Token、Bot Token 或 Client Secret。',
  appSection: '應用',
  applicationId: 'Application ID',
  applicationIdHint: '16–22 位數字',
  appIdLocked: '修改 Application ID 前請先登出。',
  openPortal: '開啟開發者入口',
  portalInfo: '複製 General Information 中的 Application ID。',
  callbackSection: '回呼網址',
  copy: '複製',
  copying: '正在複製…',
  callbackCopied: '回呼網址已複製。',
  callbackHint: '需逐字一致；腳本改名後要重新設定。',
  privacySection: '隱私',
  showPrivate: '顯示非公開關聯帳號',
  privateHint: '開啟後這些帳號會出現在小工具上。關閉會清理本機隱私快取，但不會修改 Discord 的隱私設定。',
  save: '儲存',
  saveAuthorize: '儲存並授權',
  reauthorize: '重新授權',
  waitingAuth: '等待 Discord 授權…',
  saving: '正在儲存…',
  opening: '正在開啟…',
  signOutConfirmTitle: '登出 Discord？',
  signOutConfirmMessage: '將清除本機授權、資料快取和頭像。不會解除 Discord 伺服器端授權；可在 Discord「使用者設定 → 已授權的應用程式」撤銷。',
  signOutConfirm: '登出並清除',
  cancel: '取消',
  signingOut: '正在登出並清理…',
  signedOut: '已登出並清除本機資料。',
  loginPrompt: '登入 Discord 後查看資料與關聯應用',
  yourIdentity: '你的數位身分',
  demoBadge: '演示',
  demoFooter: '演示資料 · 非真實帳號',
  notPublic: '未公開',
  registered: '註冊',
  verified: '已驗證',
  unverified: '未驗證',
  joinedIn: '{date} 年加入',
  ageLessMonth: '不足 1 個月',
  ageMonths: '{n} 個月',
  ageYears: '{n} 年',
  ageYearsMonths: '{y} 年 {m} 個月',
  remaining: '查看其餘 {n} 個 ›',
  appsCount: '{n} 個關聯應用',
  errorAuth: '授權已失效，請重新登入',
  errorExpired: '開啟腳本續期',
  errorRate: 'Discord 限流，稍後自動重試',
  errorDenied: '缺少授權，請重新登入',
  errorStorage: '安全儲存不可用，請解鎖裝置後重試',
  errorConfig: '請先填寫正確的 Application ID',
  errorResponse: 'Discord 回傳資料不完整',
  errorNetwork: '連線失敗，保留上次資料',
  errorGeneric: '操作未完成；如取消了授權，可再次登入',
  errorOpenBrowser: '無法開啟瀏覽器，請稍後重試。',
  errorModifyId: '請先登出目前帳號，再修改 Application ID。',
  loadingProfile: '正在讀取資料…',
  refreshing: '正在重新整理…',
  waitingExitConfirm: '等待登出確認…',
  widgetLoginNotice: '點擊元件登入 Discord',
  expiredNotice: '開啟腳本續期',
}

export const ja: Strings = {
  appTitle: 'デジタルID',
  appSubtitle: 'プロフィール、連携アプリ、登録期間。',
  close: '閉じる',
  statusDemo: 'デモモード · 実際のアカウントではありません',
  statusConnected: 'Discord に接続済み',
  statusSignedOut: '未ログイン',
  updatedAt: 'プロフィール更新',
  language: '言語',
  langAuto: '自動',
  langZhHans: '簡',
  langZhHant: '繁',
  langJa: '日',
  langEn: 'EN',
  layoutPreview: 'レイアウトプレビュー',
  sizeSmall: '小',
  sizeMedium: '中',
  sizeLarge: '大',
  refresh: '更新',
  loginDiscord: 'Discord にログイン',
  connectionSettings: '接続設定',
  signOut: 'ログアウト',
  connections: '連携アプリ',
  widgetDisplay: 'ウィジェット表示',
  connectionsHint: 'チェックしたアプリがウィジェットに表示されます。中サイズは先頭3個、大サイズは最大7個。',
  all: 'すべて',
  clear: 'クリア',
  noConnections: '公開されている連携アプリはありません',
  noPublicConnections: '公開されている連携アプリはありません。Discord で Connections を管理できます。',
  noPublicHint: '表示できる連携アプリがありません。',
  profileNotLoaded: 'プロフィールを取得できませんでした。後で更新してください。',
  readonlyFooter: '読み取り専用 · メッセージとメールは読み取りません · 認証情報は本機のキーチェーンに保存',
  settingsTitle: '接続設定',
  settingsIntro: 'Application ID だけで設定できます。ユーザー Token、Bot Token、Client Secret は貼り付けないでください。',
  appSection: 'アプリ',
  applicationId: 'Application ID',
  applicationIdHint: '16～22 桁の数字',
  appIdLocked: 'Application ID を変更する前にログアウトしてください。',
  openPortal: '開発者ポータルを開く',
  portalInfo: 'General Information の Application ID をコピーしてください。',
  callbackSection: 'コールバックURL',
  copy: 'コピー',
  copying: 'コピー中…',
  callbackCopied: 'コールバックURLをコピーしました。',
  callbackHint: '完全に一致させてください。スクリプト名を変更したら再設定が必要です。',
  privacySection: 'プライバシー',
  showPrivate: '非公開の連携アカウントを表示',
  privateHint: '有効にするとウィジェットに表示されます。無効にすると本機のプライバシーキャッシュを削除しますが、Discord のプライバシー設定は変更しません。',
  save: '保存',
  saveAuthorize: '保存して認証',
  reauthorize: '再認証',
  waitingAuth: 'Discord の認証を待っています…',
  saving: '保存中…',
  opening: '開いています…',
  signOutConfirmTitle: 'Discord からログアウトしますか？',
  signOutConfirmMessage: '本機の認証、プロフィールキャッシュ、アバターを削除します。Discord サーバー側の認証は解除されません。Discord「ユーザー設定 → 認証済みアプリ」で取り消せます。',
  signOutConfirm: 'ログアウトして削除',
  cancel: 'キャンセル',
  signingOut: 'ログアウトして削除中…',
  signedOut: '本機のデータを削除しました。',
  loginPrompt: 'Discord にログインするとプロフィールと連携アプリを表示できます',
  yourIdentity: 'あなたのデジタルID',
  demoBadge: 'デモ',
  demoFooter: 'デモデータ · 実際のアカウントではありません',
  notPublic: '非公開',
  registered: '登録',
  verified: '認証済み',
  unverified: '未認証',
  joinedIn: '{date} 年参加',
  ageLessMonth: '1か月未満',
  ageMonths: '{n} か月',
  ageYears: '{n} 年',
  ageYearsMonths: '{y} 年 {m} か月',
  remaining: '残り {n} 個を表示 ›',
  appsCount: '{n} 個の連携アプリ',
  errorAuth: '認証が切れました。もう一度ログインしてください',
  errorExpired: 'スクリプトを開いて更新してください',
  errorRate: 'Discord のレート制限中です。後で自動再試行します',
  errorDenied: '認証が不足しています。もう一度ログインしてください',
  errorStorage: '安全なストレージを利用できません。端末をロック解除して再試行してください',
  errorConfig: '正しい Application ID を入力してください',
  errorResponse: 'Discord のプロフィールデータが不完全です',
  errorNetwork: '接続に失敗しました。前回のプロフィールを表示しています',
  errorGeneric: '操作を完了できませんでした。認証をキャンセルした場合は再度ログインできます',
  errorOpenBrowser: 'ブラウザを開けませんでした。後で再試行してください。',
  errorModifyId: 'Application ID を変更する前にログアウトしてください。',
  loadingProfile: 'プロフィールを読み込み中…',
  refreshing: '更新中…',
  waitingExitConfirm: 'ログアウト確認を待っています…',
  widgetLoginNotice: 'ウィジェットをタップして Discord にログイン',
  expiredNotice: 'スクリプトを開いて更新',
}

export const en: Strings = {
  appTitle: 'Digital Identity',
  appSubtitle: 'Profile, linked apps, and account age.',
  close: 'Close',
  statusDemo: 'Demo mode · not your account',
  statusConnected: 'Connected to Discord',
  statusSignedOut: 'Not signed in',
  updatedAt: 'Updated',
  language: 'Language',
  langAuto: 'Auto',
  langZhHans: '简',
  langZhHant: '繁',
  langJa: '日',
  langEn: 'EN',
  layoutPreview: 'Layout preview',
  sizeSmall: 'Small',
  sizeMedium: 'Medium',
  sizeLarge: 'Large',
  refresh: 'Refresh',
  loginDiscord: 'Sign in to Discord',
  connectionSettings: 'Connection settings',
  signOut: 'Sign out',
  connections: 'Linked apps',
  widgetDisplay: 'Widget display',
  connectionsHint: 'Checked apps appear on the widget; medium shows the first 3, large up to 7.',
  all: 'All',
  clear: 'Clear',
  noConnections: 'No public linked apps',
  noPublicConnections: 'No public linked apps. Manage Connections in Discord.',
  noPublicHint: 'No linked apps to show.',
  profileNotLoaded: "Profile hasn't loaded yet. Refresh later.",
  readonlyFooter: 'Read-only authorization · no messages or email · credentials stay in the local Keychain',
  settingsTitle: 'Connection settings',
  settingsIntro: 'Only an Application ID is needed. Never paste a user token, bot token, or client secret.',
  appSection: 'App',
  applicationId: 'Application ID',
  applicationIdHint: '16–22 digits',
  appIdLocked: 'Sign out before changing the Application ID.',
  openPortal: 'Open Developer Portal',
  portalInfo: 'Copy the Application ID from General Information.',
  callbackSection: 'Callback URL',
  copy: 'Copy',
  copying: 'Copying…',
  callbackCopied: 'Callback URL copied.',
  callbackHint: 'Must match exactly; reconfigure if the script is renamed.',
  privacySection: 'Privacy',
  showPrivate: 'Show private linked accounts',
  privateHint: 'When enabled, these accounts appear on the widget. Turning it off clears the local privacy cache but does not change Discord privacy settings.',
  save: 'Save',
  saveAuthorize: 'Save & authorize',
  reauthorize: 'Re-authorize',
  waitingAuth: 'Waiting for Discord authorization…',
  saving: 'Saving…',
  opening: 'Opening…',
  signOutConfirmTitle: 'Sign out of Discord?',
  signOutConfirmMessage: "This clears the local authorization, profile cache, and avatar. It does not revoke access on Discord's side; revoke it in Discord User Settings → Authorized Apps.",
  signOutConfirm: 'Sign out & clear',
  cancel: 'Cancel',
  signingOut: 'Signing out and clearing…',
  signedOut: 'Local data cleared.',
  loginPrompt: 'Sign in to Discord to view your profile and linked apps',
  yourIdentity: 'Your digital identity',
  demoBadge: 'Demo',
  demoFooter: 'Demo data · not a real account',
  notPublic: 'Not public',
  registered: 'Registered',
  verified: 'Verified',
  unverified: 'Unverified',
  joinedIn: 'Joined {date}',
  ageLessMonth: '<1 month',
  ageMonths: '{n} mo',
  ageYears: '{n} yr',
  ageYearsMonths: '{y} yr {m} mo',
  remaining: 'View {n} more ›',
  appsCount: '{n} linked apps',
  errorAuth: 'Authorization expired, sign in again',
  errorExpired: 'Open the script to renew',
  errorRate: 'Discord rate limited, retrying later',
  errorDenied: 'Missing authorization, sign in again',
  errorStorage: 'Secure storage unavailable; unlock the device and retry',
  errorConfig: 'Enter a valid Application ID first',
  errorResponse: 'Discord returned incomplete data',
  errorNetwork: 'Connection failed; kept the last profile',
  errorGeneric: 'Action not completed; if you cancelled authorization, you can sign in again',
  errorOpenBrowser: "Couldn't open the browser. Try again.",
  errorModifyId: 'Sign out before changing the Application ID.',
  loadingProfile: 'Loading profile…',
  refreshing: 'Refreshing…',
  waitingExitConfirm: 'Waiting for sign-out confirmation…',
  widgetLoginNotice: 'Tap the widget to sign in to Discord',
  expiredNotice: 'Open the script to renew',
}

export const STRINGS: Record<Lang, Strings> = { 'zh-Hans': zhHans, 'zh-Hant': zhHant, ja, en }
