// ============================================================
// SettingsSearchView — 设置搜索
// 关键字匹配全部设置项（开关 + 下拉菜单），直接在当前页修改
// 分组与名称与设置总览/二级页面保持一致
// ============================================================

import {
  List,
  Section,
  Toggle,
  useEffect,
  useMemo,
  useState,
} from "scripting"
import { GeneralSettings, ReaderSettings } from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { EmptyState } from "../components/UI"
import { HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import {
  APPEARANCE_OPTIONS,
  AUTO_BACKUP_INTERVAL_OPTIONS,
  AUTO_SCROLL_POSITION_OPTIONS,
  AUTO_SCROLL_SPEED_OPTIONS,
  BG_OPTIONS,
  LIBRARY_DEFAULT_CATEGORY_OPTIONS,
  LIBRARY_LAYOUT_OPTIONS,
  LIBRARY_PIN_OPTIONS,
  LIBRARY_SORT_OPTIONS,
  MODE_OPTIONS,
  MenuOptionRow,
  ORIENTATION_OPTIONS,
  PAGE_LAYOUT_OPTIONS,
  PILLARBOX_AMOUNT_OPTIONS,
  PILLARBOX_ORIENTATION_OPTIONS,
  PRELOAD_OPTIONS,
  SEARCH_LANGUAGE_OPTIONS,
  TAP_OPTIONS,
  TEXT_APPEARANCE_OPTIONS,
  TEXT_FONT_OPTIONS,
  TEXT_FONT_SIZE_OPTIONS,
  TEXT_LINE_SPACING_OPTIONS,
  TEXT_PADDING_OPTIONS,
  TEXT_STYLE_OPTIONS,
  TEXT_THEME_OPTIONS,
  TRANSLATION_OPTIONS,
  UPDATE_INTERVAL_OPTIONS,
  UPSCALE_OPTIONS,
  UPSCALE_QUALITY_OPTIONS,
  appearanceLabel,
  bgLabel,
  layoutLabel,
  modeLabel,
  optionLabel,
  preloadLabel,
  searchLanguageLabel,
  tapLabel,
  translationLabel,
  updateIntervalLabel,
  upscaleLabel,
  upscaleQualityLabel,
} from "./settingsPages"

type Opt = { value: string; label: string }

function toOpts(arr: readonly { value: string; label: string }[]): Opt[] {
  return arr.map((o) => ({ value: o.value, label: o.label }))
}

type SearchEntry =
  | {
      kind: "toggle"
      title: string
      section: string
      keywords: string
      value: boolean
      onToggle: () => void
    }
  | {
      kind: "menu"
      title: string
      section: string
      keywords: string
      valueLabel: string
      options: Opt[]
      selectedValue: string
      onSelect: (value: string) => void
    }

// 搜索条目按二级页面内部的类型细分，避免同一大类混在一起
const READING_LAYOUT_TITLES = [
  "阅读模式",
  "页面布局",
  "宽图自动拆分",
  "反转拆分顺序",
  "翻页偏移",
  "预加载页数",
]
const READING_DISPLAY_TITLES = [
  "点击区域",
  "反转点击区域",
  "背景色",
  "屏幕方向",
  "滑动隐藏菜单",
  "翻页动画",
]
const READING_IMAGE_TITLES = ["降低图片品质", "裁切黑边", "跳过重复章节", "标记重复章节"]
const READING_UPSCALE_TITLES = ["超分辨率模型", "超分质量"]
const READING_WEBTOON_TITLES = [
  "连续/条漫自动接下一话",
  "自动滚动",
  "自动滚动速度",
  "自动滚动按钮位置",
  "启用柱状黑边（Pillarbox）",
  "黑边宽度",
  "适用方向",
]
const READING_TEXT_TITLES = [
  "阅读样式（文字）",
  "字体",
  "字号",
  "行距",
  "左右边距",
  "颜色主题",
  "文字外观",
]
const LIBRARY_LAYOUT_TITLES = ["书架样式", "排序方式", "升序排列", "置顶方式"]
const LIBRARY_BADGE_TITLES = ["显示未读角标", "显示下载角标"]
const LIBRARY_CATEGORY_TITLES = ["默认分类"]
const LIBRARY_UPDATE_TITLES = [
  "检查更新间隔",
  "跳过有未读的漫画",
  "跳过已读完分类",
  "跳过未开始阅读",
]
const SEARCH_TITLES = ["显示 NSFW 源", "搜索语言筛选"]
const DOWNLOAD_TITLES = ["仅 Wi-Fi 下载", "压缩已下载章节", "并行下载章节", "阅读后自动删除下载"]
const TRACKING_TITLES = ["阅读后自动更新进度", "从追踪服务回读进度"]
const GENERAL_PRIVACY_TITLES = ["隐身模式", "锁定阅读历史"]
const GENERAL_APPEARANCE_TITLES = ["跟随系统外观", "应用外观"]

const SECTION_BY_TITLE: Record<string, string> = {}
function registerTitles(titles: string[], section: string) {
  for (const t of titles) SECTION_BY_TITLE[t] = section
}
registerTitles(READING_LAYOUT_TITLES, "阅读设置 · 布局与翻页")
registerTitles(READING_DISPLAY_TITLES, "阅读设置 · 操作与显示")
registerTitles(READING_IMAGE_TITLES, "阅读设置 · 图片与章节")
registerTitles(READING_UPSCALE_TITLES, "阅读设置 · 超分辨率")
registerTitles(READING_WEBTOON_TITLES, "阅读设置 · 条漫与滚动")
registerTitles(READING_TEXT_TITLES, "阅读设置 · 文字阅读")
registerTitles(LIBRARY_LAYOUT_TITLES, "书架与发现 · 书架显示")
registerTitles(LIBRARY_BADGE_TITLES, "书架与发现 · 角标")
registerTitles(LIBRARY_CATEGORY_TITLES, "书架与发现 · 分类")
registerTitles(LIBRARY_UPDATE_TITLES, "书架与发现 · 更新")
registerTitles(SEARCH_TITLES, "搜索")
registerTitles(DOWNLOAD_TITLES, "下载设置")
registerTitles(TRACKING_TITLES, "追踪服务")
registerTitles(GENERAL_PRIVACY_TITLES, "通用与外观 · 隐私与安全")
registerTitles(GENERAL_APPEARANCE_TITLES, "通用与外观 · 外观")
registerTitles(["启用 iCloud 同步"], "iCloud 同步")
registerTitles(["翻译目标"], "翻译")

const SECTION_ORDER = [
  "阅读设置 · 布局与翻页",
  "阅读设置 · 操作与显示",
  "阅读设置 · 图片与章节",
  "阅读设置 · 超分辨率",
  "阅读设置 · 条漫与滚动",
  "阅读设置 · 文字阅读",
  "搜索",
  "书架与发现 · 书架显示",
  "书架与发现 · 角标",
  "书架与发现 · 分类",
  "书架与发现 · 更新",
  "下载设置",
  "追踪服务",
  "通用与外观 · 隐私与安全",
  "通用与外观 · 外观",
  "iCloud 同步",
  "翻译",
  "备份与恢复",
]

function refinedSection(section: string, title: string): string {
  return SECTION_BY_TITLE[title] || section
}

export function SettingsSearchView() {
  const [query, setQuery] = useState("")
  const [general, setGeneralState] = useState<GeneralSettings>(() => StorageManager.getGeneralSettings())
  const [reader, setReaderState] = useState<ReaderSettings>(() => StorageManager.getReaderSettings())

  useEffect(() => {
    const refresh = () => {
      const g = StorageManager.getGeneralSettings()
      const r = StorageManager.getReaderSettings()
      setGeneralState((prev) => (JSON.stringify(prev) === JSON.stringify(g) ? prev : g))
      setReaderState((prev) => (JSON.stringify(prev) === JSON.stringify(r) ? prev : r))
    }
    refresh()
    return StorageManager.subscribe(refresh)
  }, [])

  function setGeneral(patch: Partial<GeneralSettings>) {
    StorageManager.setGeneralSettings(patch)
    const next = StorageManager.getGeneralSettings()
    setGeneralState(next)
  }

  function setReader(patch: Partial<ReaderSettings>) {
    StorageManager.setReaderSettings(patch)
    const next = StorageManager.getReaderSettings()
    setReaderState(next)
  }

  const allEntries = useMemo<SearchEntry[]>(() => {
    const toggle = (
      title: string,
      section: string,
      keywords: string,
      value: boolean,
      onToggle: () => void,
    ): SearchEntry => ({ kind: "toggle", title, section, keywords, value, onToggle })

    const menu = (
      title: string,
      section: string,
      keywords: string,
      valueLabel: string,
      options: Opt[],
      selectedValue: string,
      onSelect: (value: string) => void,
    ): SearchEntry => ({
      kind: "menu",
      title,
      section,
      keywords,
      valueLabel,
      options,
      selectedValue,
      onSelect,
    })

    const entries: SearchEntry[] = []

    // ---- 通用与外观 ----
    entries.push(
      toggle("隐身模式", "通用", "incognito 隐私 隐身 记录", !!general.incognitoMode, () =>
        setGeneral({ incognitoMode: !general.incognitoMode }),
      ),
      toggle("锁定阅读历史", "通用", "history lock 锁定 历史 隐私 密码 面容", !!general.lockHistoryTab, () =>
        setGeneral({ lockHistoryTab: !general.lockHistoryTab }),
      ),
      toggle("跟随系统外观", "通用", "system appearance 外观 深色 浅色 跟随系统", !!general.useSystemAppearance, () =>
        setGeneral({ useSystemAppearance: !general.useSystemAppearance }),
      ),
      toggle("新章节通知", "通用", "notification 通知 新章节 更新", general.newChapterNotifications !== false, () =>
        setGeneral({ newChapterNotifications: !(general.newChapterNotifications !== false) }),
      ),
      menu(
        "脚本字体",
        "通用",
        "font family 字体 脚本字体 本地字体",
        general.scriptFontFamily || "系统默认",
        [
          { value: "", label: "系统默认" },
          ...Array.from(new Set(general.importedFonts || [])).map((n) => ({ value: n, label: n })),
        ],
        general.scriptFontFamily || "",
        (v) => setGeneral({ scriptFontFamily: v }),
      ),
      menu(
        "应用外观",
        "通用",
        "appearance 外观 深色 浅色 主题",
        appearanceLabel(general.appearance),
        toOpts(APPEARANCE_OPTIONS),
        general.appearance === 1 ? "dark" : "light",
        (v) => setGeneral({ appearance: v === "dark" ? 1 : 0 }),
      ),
    )

    // ---- 阅读设置 ----
    entries.push(
      menu(
        "阅读模式",
        "阅读设置",
        "reading mode 阅读模式 从右到左 从左到右 纵向 条漫 连续 默认",
        modeLabel(reader.readingMode),
        MODE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
        reader.readingMode,
        (v) => setReader({ readingMode: v as any }),
      ),
      menu(
        "页面布局",
        "阅读设置",
        "page layout 页面布局 单页 双页 自动 双页显示",
        optionLabel(PAGE_LAYOUT_OPTIONS, reader.pageLayout || "single"),
        toOpts(PAGE_LAYOUT_OPTIONS),
        reader.pageLayout || "single",
        (v) => setReader({ pageLayout: v as any }),
      ),
      toggle("宽图自动拆分", "阅读设置", "split wide 宽图 拆分 双页 跨页", !!reader.splitWideImages, () =>
        setReader({ splitWideImages: !reader.splitWideImages }),
      ),
      toggle("反转拆分顺序", "阅读设置", "reverse split 拆分 顺序 宽图", !!reader.reverseSplitOrder, () =>
        setReader({ reverseSplitOrder: !reader.reverseSplitOrder }),
      ),
      toggle("翻页偏移", "阅读设置", "page offset 偏移 双页 配对", !!reader.pagedPageOffset, () =>
        setReader({ pagedPageOffset: !reader.pagedPageOffset }),
      ),
      menu(
        "预加载页数",
        "阅读设置",
        "preload 预加载 页数 缓存",
        preloadLabel(reader.preloadImageCount ?? 2),
        PRELOAD_OPTIONS,
        String(reader.preloadImageCount ?? 2),
        (v) => setReader({ preloadImageCount: Number(v) || 0 }),
      ),
      menu(
        "点击区域",
        "阅读设置",
        "tap zone 点击区域 点击翻页 kindle 边缘 L 形",
        tapLabel(reader.tapZones),
        toOpts(TAP_OPTIONS),
        reader.tapZones,
        (v) => setReader({ tapZones: v as any }),
      ),
      toggle("反转点击区域", "阅读设置", "invert tap 点击区域 反转", !!reader.invertTapZones, () =>
        setReader({ invertTapZones: !reader.invertTapZones }),
      ),
      menu(
        "背景色",
        "阅读设置",
        "background 背景色 黑色 白色 跟随系统 自动",
        bgLabel(reader.backgroundColor),
        toOpts(BG_OPTIONS),
        reader.backgroundColor,
        (v) => setReader({ backgroundColor: v as any }),
      ),
      menu(
        "屏幕方向",
        "阅读设置",
        "orientation 屏幕方向 竖屏 横屏 锁定",
        optionLabel(ORIENTATION_OPTIONS, reader.orientation || "device"),
        toOpts(ORIENTATION_OPTIONS),
        reader.orientation || "device",
        (v) => setReader({ orientation: v as any }),
      ),
      toggle("滑动隐藏菜单", "阅读设置", "hide bars swipe 滑动 隐藏 菜单 工具栏", !!reader.hideBarsOnSwipe, () =>
        setReader({ hideBarsOnSwipe: !reader.hideBarsOnSwipe }),
      ),
      toggle("翻页动画", "阅读设置", "animate transition 翻页 动画 过渡", !!reader.animatePageTransitions, () =>
        setReader({ animatePageTransitions: !reader.animatePageTransitions }),
      ),
      toggle("降低图片品质", "阅读设置", "downsample 图片 品质 降采样", !!reader.downSampleImages, () =>
        setReader({ downSampleImages: !reader.downSampleImages }),
      ),
      toggle("裁切黑边", "阅读设置", "crop borders 黑边 裁切 去边", !!reader.cropBorders, () =>
        setReader({ cropBorders: !reader.cropBorders }),
      ),
      toggle("跳过重复章节", "阅读设置", "duplicate skip 重复 章节 跳过", !!reader.skipDuplicateChapters, () =>
        setReader({ skipDuplicateChapters: !reader.skipDuplicateChapters }),
      ),
      toggle("标记重复章节", "阅读设置", "duplicate mark 重复 标记 章节", !!reader.markDuplicateChapters, () =>
        setReader({ markDuplicateChapters: !reader.markDuplicateChapters }),
      ),
    )

    // ---- 超分辨率 ----
    entries.push(
      menu(
        "超分辨率模型",
        "阅读设置",
        "upscale 超分 超分辨率 waifu2x esrgan 放大 模型",
        upscaleLabel(reader.upscaleModel || "off"),
        UPSCALE_OPTIONS,
        reader.upscaleModel || "off",
        (v) => setReader({ upscaleModel: v as any }),
      ),
      menu(
        "超分质量",
        "阅读设置",
        "upscale quality 超分 质量 快速 最佳",
        upscaleQualityLabel(reader.upscaleQuality || "fast"),
        UPSCALE_QUALITY_OPTIONS,
        reader.upscaleQuality || "fast",
        (v) => setReader({ upscaleQuality: v as any }),
      ),
    )

    // ---- 条漫与滚动 ----
    entries.push(
      toggle(
        "连续/条漫自动接下一话",
        "阅读设置",
        "infinite scroll 条漫 连续 下一话 自动",
        !!reader.verticalInfiniteScroll,
        () => setReader({ verticalInfiniteScroll: !reader.verticalInfiniteScroll }),
      ),
      toggle("自动滚动", "阅读设置", "auto scroll 自动滚动 条漫", !!reader.autoScroll, () =>
        setReader({ autoScroll: !reader.autoScroll }),
      ),
      menu(
        "自动滚动速度",
        "阅读设置",
        "auto scroll speed 自动滚动 速度",
        optionLabel(AUTO_SCROLL_SPEED_OPTIONS, String(reader.autoScrollSpeed || 5)),
        AUTO_SCROLL_SPEED_OPTIONS,
        String(reader.autoScrollSpeed || 5),
        (v) => setReader({ autoScrollSpeed: Number(v) || 5 }),
      ),
      menu(
        "自动滚动按钮位置",
        "阅读设置",
        "auto scroll position 自动滚动 按钮 位置 左 右",
        optionLabel(AUTO_SCROLL_POSITION_OPTIONS, reader.autoScrollPosition || "right"),
        toOpts(AUTO_SCROLL_POSITION_OPTIONS),
        reader.autoScrollPosition || "right",
        (v) => setReader({ autoScrollPosition: v as any }),
      ),
      toggle("启用柱状黑边（Pillarbox）", "阅读设置", "pillarbox 黑边 条漫 柱状黑边", !!reader.pillarbox, () =>
        setReader({ pillarbox: !reader.pillarbox }),
      ),
      menu(
        "黑边宽度",
        "阅读设置",
        "pillarbox amount 柱状黑边 宽度 百分比",
        optionLabel(PILLARBOX_AMOUNT_OPTIONS, String(reader.pillarboxAmount || 20)),
        PILLARBOX_AMOUNT_OPTIONS,
        String(reader.pillarboxAmount || 20),
        (v) => setReader({ pillarboxAmount: Number(v) || 20 }),
      ),
      menu(
        "适用方向",
        "阅读设置",
        "pillarbox orientation 柱状黑边 方向 横屏 竖屏",
        optionLabel(PILLARBOX_ORIENTATION_OPTIONS, reader.pillarboxOrientation || "both"),
        toOpts(PILLARBOX_ORIENTATION_OPTIONS),
        reader.pillarboxOrientation || "both",
        (v) => setReader({ pillarboxOrientation: v as any }),
      ),
    )

    // ---- 文字阅读 ----
    entries.push(
      menu(
        "阅读样式（文字）",
        "阅读设置",
        "text reader style 文字阅读 样式 分页 连续滚动",
        optionLabel(TEXT_STYLE_OPTIONS, reader.textReaderStyle || "paged"),
        toOpts(TEXT_STYLE_OPTIONS),
        reader.textReaderStyle || "paged",
        (v) => setReader({ textReaderStyle: v as any }),
      ),
      menu(
        "字体",
        "阅读设置",
        "text font family 字体 苹方 宋体 楷体 黑体",
        optionLabel(TEXT_FONT_OPTIONS, reader.textFontFamily || ""),
        toOpts(TEXT_FONT_OPTIONS),
        reader.textFontFamily || "",
        (v) => setReader({ textFontFamily: v }),
      ),
      menu(
        "字号",
        "阅读设置",
        "text font size 字号 字体大小",
        optionLabel(TEXT_FONT_SIZE_OPTIONS, String(reader.textFontSize || 18)),
        TEXT_FONT_SIZE_OPTIONS,
        String(reader.textFontSize || 18),
        (v) => setReader({ textFontSize: Number(v) || 18 }),
      ),
      menu(
        "行距",
        "阅读设置",
        "text line spacing 行距 行间隔",
        optionLabel(TEXT_LINE_SPACING_OPTIONS, String(reader.textLineSpacing ?? 6)),
        TEXT_LINE_SPACING_OPTIONS,
        String(reader.textLineSpacing ?? 6),
        (v) => setReader({ textLineSpacing: Number(v) || 0 }),
      ),
      menu(
        "左右边距",
        "阅读设置",
        "text padding 边距 左右边距",
        optionLabel(TEXT_PADDING_OPTIONS, String(reader.textHorizontalPadding || 20)),
        TEXT_PADDING_OPTIONS,
        String(reader.textHorizontalPadding || 20),
        (v) => setReader({ textHorizontalPadding: Number(v) || 20 }),
      ),
      menu(
        "颜色主题",
        "阅读设置",
        "text theme 颜色主题 护眼 米黄 纸张 灰色 文字阅读",
        optionLabel(TEXT_THEME_OPTIONS, reader.textTheme || "default"),
        toOpts(TEXT_THEME_OPTIONS),
        reader.textTheme || "default",
        (v) => setReader({ textTheme: v as any }),
      ),
      menu(
        "文字外观",
        "阅读设置",
        "text appearance 文字外观 浅色 深色 跟随系统",
        optionLabel(TEXT_APPEARANCE_OPTIONS, reader.textAppearance || "system"),
        toOpts(TEXT_APPEARANCE_OPTIONS),
        reader.textAppearance || "system",
        (v) => setReader({ textAppearance: v as any }),
      ),
    )

    // ---- 书架显示 ----
    entries.push(
      menu(
        "书架样式",
        "书架与发现",
        "library layout 书架样式 列表 卡片 网格",
        layoutLabel(general.libraryLayout),
        LIBRARY_LAYOUT_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
        general.libraryLayout,
        (v) => setGeneral({ libraryLayout: v as any }),
      ),
      menu(
        "排序方式",
        "书架与发现",
        "library sort 排序 标题 最近阅读 最近打开 最后更新 添加日期 最新章节 未读章节 总章节数",
        optionLabel(LIBRARY_SORT_OPTIONS, general.librarySortOption || "lastOpened"),
        LIBRARY_SORT_OPTIONS,
        general.librarySortOption || "lastOpened",
        (v) => setGeneral({ librarySortOption: v as any }),
      ),
      toggle("升序排列", "书架与发现", "sort ascending 升序 排序 书架", !!general.librarySortAscending, () =>
        setGeneral({ librarySortAscending: !general.librarySortAscending }),
      ),
      menu(
        "置顶方式",
        "书架与发现",
        "library pin 置顶 未读 更新 书架",
        optionLabel(LIBRARY_PIN_OPTIONS, general.libraryPinTitles || "none"),
        LIBRARY_PIN_OPTIONS,
        general.libraryPinTitles || "none",
        (v) => setGeneral({ libraryPinTitles: v as any }),
      ),
      toggle("显示未读角标", "书架与发现", "unread badge 未读 角标", general.libraryUnreadBadges !== false, () =>
        setGeneral({ libraryUnreadBadges: !(general.libraryUnreadBadges !== false) }),
      ),
      toggle("显示下载角标", "书架与发现", "download badge 下载 角标", general.libraryDownloadedBadges !== false, () =>
        setGeneral({ libraryDownloadedBadges: !(general.libraryDownloadedBadges !== false) }),
      ),
      menu(
        "默认分类",
        "书架与发现",
        "default category 默认分类 加入书架 分类",
        optionLabel(
          (() => {
            const cats = StorageManager.getLibraryCategories()
            return [
              { value: "", label: "不指定" },
              ...cats.map((c) => ({ value: String(c.id), label: c.name })),
            ]
          })(),
          general.libraryDefaultCategory == null ? "" : String(general.libraryDefaultCategory),
        ),
        (() => {
          const cats = StorageManager.getLibraryCategories()
          return [
            { value: "", label: "不指定" },
            ...cats.map((c) => ({ value: String(c.id), label: c.name })),
          ]
        })(),
        general.libraryDefaultCategory == null ? "" : String(general.libraryDefaultCategory),
        (v) => setGeneral({ libraryDefaultCategory: v === "" ? null : Number(v) }),
      ),
    )

    // ---- 更新 ----
    const skipTitles = Array.isArray(general.librarySkipTitles) ? general.librarySkipTitles : []
    const toggleSkip = (key: string, enabled: boolean) => {
      const next = enabled
        ? Array.from(new Set([...skipTitles, key]))
        : skipTitles.filter((k) => k !== key)
      setGeneral({ librarySkipTitles: next })
    }
    entries.push(
      menu(
        "检查更新间隔",
        "书架与发现",
        "update interval 检查更新 间隔 自动更新",
        updateIntervalLabel(general.updateInterval || 6),
        UPDATE_INTERVAL_OPTIONS,
        String(general.updateInterval || 6),
        (v) => setGeneral({ updateInterval: Number(v) || 6 }),
      ),
      toggle("跳过有未读的漫画", "书架与发现", "skip unread 更新 跳过 未读", skipTitles.includes("hasUnread"), () =>
        toggleSkip("hasUnread", !skipTitles.includes("hasUnread")),
      ),
      toggle("跳过已读完分类", "书架与发现", "skip completed 更新 跳过 已读完", skipTitles.includes("completed"), () =>
        toggleSkip("completed", !skipTitles.includes("completed")),
      ),
      toggle("跳过未开始阅读", "书架与发现", "skip not started 更新 跳过 未开始", skipTitles.includes("notStarted"), () =>
        toggleSkip("notStarted", !skipTitles.includes("notStarted")),
      ),
    )

    // ---- 下载设置 ----
    entries.push(
      toggle("仅 Wi-Fi 下载", "下载", "wifi 下载 流量 仅无线", !!general.downloadOnlyOnWifi, () =>
        setGeneral({ downloadOnlyOnWifi: !general.downloadOnlyOnWifi }),
      ),
      toggle("压缩已下载章节", "下载", "compress zip 压缩 下载", general.downloadCompress !== false, () =>
        setGeneral({ downloadCompress: !(general.downloadCompress !== false) }),
      ),
      toggle("并行下载章节", "下载", "parallel 并行 下载 队列", general.downloadParallel !== false, () =>
        setGeneral({ downloadParallel: !(general.downloadParallel !== false) }),
      ),
      toggle(
        "阅读后自动删除下载",
        "下载",
        "delete download 自动删除 下载 阅读后",
        !!general.deleteDownloadAfterReading,
        () => setGeneral({ deleteDownloadAfterReading: !general.deleteDownloadAfterReading }),
      ),
    )

    // ---- 追踪服务 ----
    entries.push(
      toggle(
        "阅读后自动更新进度",
        "追踪",
        "tracker 追踪 anilist mal 自动更新",
        general.trackerUpdateAfterReading !== false,
        () => setGeneral({ trackerUpdateAfterReading: !(general.trackerUpdateAfterReading !== false) }),
      ),
      toggle(
        "从追踪服务回读进度",
        "追踪",
        "tracker 追踪 同步 回读 auto sync",
        !!general.trackerAutoSyncFromTracker,
        () => setGeneral({ trackerAutoSyncFromTracker: !general.trackerAutoSyncFromTracker }),
      ),
    )

    // ---- iCloud 同步 ----
    entries.push(
      toggle("启用 iCloud 同步", "通用", "icloud sync 同步 云 跨设备", !!general.iCloudSync, () =>
        setGeneral({ iCloudSync: !general.iCloudSync }),
      ),
    )

    // ---- 备份与恢复 ----
    entries.push(
      toggle("开启自动备份", "备份与恢复", "backup 自动备份 备份", general.autoBackupEnabled !== false, () =>
        setGeneral({ autoBackupEnabled: !(general.autoBackupEnabled !== false) }),
      ),
      menu(
        "备份间隔",
        "备份与恢复",
        "backup interval 备份 间隔 每天 每周",
        optionLabel(AUTO_BACKUP_INTERVAL_OPTIONS, String(general.autoBackupIntervalDays || 1)),
        AUTO_BACKUP_INTERVAL_OPTIONS,
        String(general.autoBackupIntervalDays || 1),
        (v) => setGeneral({ autoBackupIntervalDays: Number(v) || 1 }),
      ),
    )

    // ---- 翻译 ----
    entries.push(
      menu(
        "翻译目标",
        "通用",
        "translation 翻译 目标 简体 繁体",
        translationLabel(general.translationTarget),
        TRANSLATION_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
        general.translationTarget,
        (v) => setGeneral({ translationTarget: v as any }),
      ),
    )

    // ---- 搜索设置 ----
    entries.push(
      toggle("显示 NSFW 源", "搜索", "nsfw 成人 内容分级 源 显示 搜索", general.browseShowNsfw !== false, () =>
        setGeneral({ browseShowNsfw: !(general.browseShowNsfw !== false) }),
      ),
      menu(
        "搜索语言筛选",
        "搜索",
        "search language 搜索 语言 筛选 中文 日文 英文",
        searchLanguageLabel(general.browseLanguages),
        [{ value: "", label: "全部语言" }, ...toOpts(SEARCH_LANGUAGE_OPTIONS)],
        Array.isArray(general.browseLanguages) && general.browseLanguages.length === 1
          ? general.browseLanguages[0]
          : "",
        (v) => setGeneral({ browseLanguages: v ? [v] : [] }),
      ),
    )

    return entries
  }, [general, reader])

  const refinedEntries = useMemo<SearchEntry[]>(
    () => allEntries.map((e) => ({ ...e, section: refinedSection(e.section, e.title) })),
    [allEntries],
  )

  const matched = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return refinedEntries
    return refinedEntries.filter((e) =>
      `${e.section} ${e.title} ${e.keywords}`.toLowerCase().includes(q),
    )
  }, [refinedEntries, query])

  const groups = useMemo(() => {
    const map = new Map<string, SearchEntry[]>()
    for (const entry of matched) {
      const list = map.get(entry.section)
      if (list) list.push(entry)
      else map.set(entry.section, [entry])
    }
    return Array.from(map.entries()).sort((a, b) => {
      const ia = SECTION_ORDER.indexOf(a[0])
      const ib = SECTION_ORDER.indexOf(b[0])
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib)
    })
  }, [matched])

  return (
    <List
      navigationTitle="设置搜索"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      searchable={{
        value: query,
        onChanged: setQuery,
        prompt: "搜索设置项，例如：双页、Wi-Fi、角标、字号",
      }}
    >
      {matched.length === 0 ? (
        <Section>
          <EmptyState
            systemImage="magnifyingglass"
            title="没有匹配的设置"
            subtitle="换个关键词试试，例如：双页、Wi-Fi、角标、字号、追踪"
          />
        </Section>
      ) : (
        groups.map(([section, entries]) => (
          <Section key={section} title={section}>
            {entries.map((entry) =>
              entry.kind === "toggle" ? (
                <Toggle
                  key={`${entry.section}-${entry.title}`}
                  title={entry.title}
                  value={entry.value}
                  onChanged={() => entry.onToggle()}
                />
              ) : (
                <MenuOptionRow
                  key={`${entry.section}-${entry.title}`}
                  title={entry.title}
                  valueLabel={entry.valueLabel}
                  options={entry.options}
                  selectedValue={entry.selectedValue}
                  onSelect={entry.onSelect}
                />
              ),
            )}
          </Section>
        ))
      )}
    </List>
  )
}
