import type { CanvasPreset, StoryLanguage, Wallpaper } from "./types"

const zh = Device.systemLanguageCode === "zh"
const copy = {
  app: ["Wall Gallery", "壁纸画廊"],
  today: ["Today", "今日"],
  explore: ["Explore", "探索"],
  library: ["Library", "画册"],
  gallery: ["Gallery", "画廊"],
  deck: ["Deck", "翻牌"],
  close: ["Close", "关闭"],
  back: ["Back", "返回"],
  ok: ["OK", "好"],
  retry: ["Try again", "重试"],
  next: ["Next image", "下一张"],
  noImages: ["No images found", "暂未找到壁纸"],
  imageFailed: ["This image could not be loaded", "这张壁纸暂时无法加载"],
  loadFailed: ["Could not load the gallery", "画廊暂时无法加载"],
  rateLimit: ["Wallhaven is taking a short break. Try again in a minute.", "Wallhaven 暂时限流，请稍后再试。"],
  search: ["Search wallpapers", "搜索壁纸"],
  clearSearch: ["Clear search", "清空搜索"],
  more: ["Load more", "加载更多"],
  bing: ["Bing daily photography", "必应每日摄影"],
  wallhaven: ["Wallhaven", "Wallhaven"],
  featured: ["Wallhaven picks", "Wallhaven 精选"],
  colors: ["Colors", "主色"],
  anyColor: ["All colors", "不限颜色"],
  filters: ["Filters", "筛选"],
  resolution: ["Resolution", "清晰度"],
  sorting: ["Sort", "排序"],
  categories: ["Categories", "分类"],
  general: ["General", "常规"],
  anime: ["Anime", "动漫"],
  people: ["People", "人物"],
  anyResolution: ["Any resolution", "不限清晰度"],
  curated: ["Top picks", "热门精选"],
  newest: ["Newest", "最新"],
  random: ["Random", "随机"],
  relevance: ["Relevance", "相关度"],
  undo: ["Undo", "撤销"],
  skip: ["Skip", "跳过"],
  favorite: ["Favorite", "收藏"],
  removeFavorite: ["Remove favorite", "取消收藏"],
  favorites: ["Favorites", "收藏"],
  noFavorites: ["Your favorites will appear here", "收藏的壁纸会出现在这里"],
  all: ["All", "全部"],
  portrait: ["Portrait", "竖屏"],
  landscape: ["Landscape", "横屏"],
  portraitVersion: ["Portrait 1080×1920", "竖版 1080×1920"],
  uhd: ["4K landscape", "4K 横版"],
  hint: ["Double-tap to favorite", "双击画面可收藏"],
  preview: ["Preview wallpaper", "预览锁屏"],
  previewHome: ["Preview Home Screen", "预览桌面"],
  previewLocked: ["Close preview", "退出拟真预览"],
  details: ["Details", "详情"],
  origin: ["Open source page", "打开来源"],
  save: ["Save to Photos", "保存到相册"],
  share: ["Share", "分享"],
  photoPermission: ["Photo access is off", "未开启相册写入权限"],
  photoSettings: ["Open iOS Settings → Apps → Scripting → Photos and allow adding photos.", "请前往系统「设置 → App → Scripting → 照片」，允许添加照片。"],
  saveFailed: ["Could not save this wallpaper", "暂时无法保存这张壁纸"],
  shareFailed: ["Could not share this wallpaper", "暂时无法分享这张壁纸"],
  storageFailed: ["Could not update local storage", "暂时无法更新本地数据"],
  linkFailed: ["This wallpaper is no longer available", "暂时找不到这张壁纸"],
  settings: ["Preferences", "偏好设置"],
  defaultCanvas: ["Default canvas", "默认画布"],
  storyLanguage: ["Story language", "故事语言"],
  widgetMode: ["Widget collection", "小组件模式"],
  widgetDaily: ["Bing daily", "必应每日"],
  cleanFrame: ["Clean frame", "纯净画框"],
  widgetButtons: ["Widget buttons", "桌面按钮"],
  cache: ["Image cache", "图片缓存"],
  clearCache: ["Clear cache", "清理缓存"],
  credits: ["Credits", "致谢"],
  creditText: ["Photography from Bing and Wallhaven. Image rights belong to their respective owners.", "摄影与壁纸来自必应和 Wallhaven，图片版权归各自权利人。"],
  shortcuts: ["Change wallpaper with Shortcuts", "快捷指令自动换壁纸"],
  shortcutSetup: [
    "Add Scripting’s Run Script action, choose Wall Gallery, and pass one of the text parameters below. Connect its returned file to Set Wallpaper Photo. To schedule it, use a Time of Day automation.",
    "添加 Scripting 的「运行脚本」动作，选择 Wall Gallery，传入下方任一文本参数。将返回的文件交给「设定墙纸照片」。如需定时换图，可创建「特定时间」自动化。",
  ],
  shortcutBing: ["Bing daily wallpaper in 4K", "必应每日壁纸，4K 横版"],
  shortcutBingPortrait: ["Bing daily wallpaper in portrait", "必应每日壁纸，竖版"],
  shortcutWallhaven: ["Random Wallhaven wallpaper for your canvas", "按默认画布随机选一张 Wallhaven 壁纸"],
  shortcutWallhavenPortrait: ["Random portrait wallpaper", "随机竖版壁纸"],
  shortcutWallhavenDesktop: ["Random 16:9 wallpaper", "随机 16:9 壁纸"],
  shortcutFavorites: ["Random favorite", "随机收藏壁纸"],
} as const

export const t = Object.fromEntries(Object.entries(copy).map(([key, values]) => [key, values[zh ? 1 : 0]])) as Record<keyof typeof copy, string>

export const canvasLabel: Record<CanvasPreset, string> = {
  device: zh ? "本机适配" : "This device", phone: zh ? "手机竖屏" : "Phone portrait",
  desktop: zh ? "电脑 16:9" : "Desktop 16:9", mac: "Mac 16:10", wide: zh ? "带鱼屏" : "Ultrawide",
}
export const languageLabel: Record<StoryLanguage, string> = {
  "zh-CN": "简体中文", "en-US": "English (US)", "ja-JP": "日本語", "en-GB": "English (UK)", "de-DE": "Deutsch",
}
export const categoryLabels = [t.general, t.anime, t.people]
export const colorNames: Record<string, string> = {
  "000000": zh ? "墨黑" : "Ink", "ffffff": zh ? "纯白" : "Chalk", abbcda: zh ? "雾蓝" : "Mist",
  "0066cc": zh ? "海蓝" : "Ocean", "333399": zh ? "靛蓝" : "Indigo", "663399": zh ? "暮紫" : "Dusk",
  "66cccc": zh ? "湖青" : "Lagoon", "336600": zh ? "苔绿" : "Moss", e7d8b1: zh ? "浅砂" : "Sand",
  cc6633: zh ? "陶橙" : "Terracotta", "996633": zh ? "暖棕" : "Umber",
}
export const nameOf = (wallpaper: Wallpaper) => wallpaper.title || (wallpaper.source === "bing" ? t.bing : t.wallhaven)
export function dateText(iso: string, language: StoryLanguage) {
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ""
  try { return date.toLocaleDateString(language, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) }
  catch { return iso.slice(0, 10) }
}
