// ============================================================
// settingsPages — 设置二级页面（阅读 / 条漫 / 文字 / 超分 / 书架 / 更新 /
// 下载 / 翻译 / 通用 / iCloud / 备份 / 高级）
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  Menu,
  NavigationLink,
  Section,
  Spacer,
  Text,
  Toggle,
  VStack,
  ZStack,
  useEffect,
  useState,
} from "scripting"
import type { Color } from "scripting"
import {
  DEFAULT_GENERAL_SETTINGS,
  DEFAULT_READER_SETTINGS,
  GeneralSettings,
  LibraryLayout,
  ReaderSettings,
  ReadingMode,
  TranslationTarget,
  UpscaleModelChoice,
} from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { useExternalSources } from "../utils/storeHooks"
import { clearDiskImageCache } from "../utils/imageLoader"
import {
  deleteUpscaleModel,
  downloadUpscaleModel,
  getUpscaleModelSpec,
  isUpscaleModelInstalled,
} from "../utils/upscaler"
import {
  getICloudSyncMeta,
  ICloudSyncMeta,
  isICloudAvailable,
  subscribeICloudSync,
  syncNow,
} from "../utils/iCloudSync"
import {
  getTranslationLastError,
  subscribeTranslationStatus,
} from "../utils/translator"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { TrackerManager } from "../tracking/tracker"
import {
  BACKUP_CATEGORY_OPTIONS,
  exportBackupFile,
  getAutoBackupMeta,
  pickBackupFile,
  restoreBackupJson,
  runAutoBackup,
} from "../utils/backup"
import { HistoryView } from "./HistoryView"
import { MigrateView } from "./MigrateView"
import { DownloadsView } from "./DownloadsView"
import { SourceManagementView } from "./SourceManagementView"
import { CategoryManagementView } from "./CategoryManagementView"
import { importLocalFontFiles, pickSystemFont } from "../utils/fonts"

// ============ 选项常量 ============

export const MODE_OPTIONS: { value: ReadingMode; label: string; desc: string }[] = [
  { value: ReadingMode.Default, label: "默认", desc: "根据漫画类型自动选择" },
  { value: ReadingMode.Rtl, label: "从右到左", desc: "日漫 / 韩漫翻页" },
  { value: ReadingMode.Ltr, label: "从左到右", desc: "欧美漫画翻页" },
  { value: ReadingMode.Vertical, label: "纵向", desc: "上下翻页" },
  { value: ReadingMode.Webtoon, label: "条漫", desc: "连续纵向滚动" },
  { value: ReadingMode.Continuous, label: "连续", desc: "无缝连续阅读" },
]

export const TAP_OPTIONS = [
  { value: "auto", label: "自动", desc: "根据阅读模式自动选择" },
  { value: "left-right", label: "左 / 右", desc: "左侧上一页，右侧下一页" },
  { value: "l-shaped", label: "L 形", desc: "左侧上部和底部为上一页" },
  { value: "kindle", label: "Kindle", desc: "类似 Kindle 的点击区域" },
  { value: "edge", label: "边缘", desc: "仅边缘可点击翻页" },
  { value: "custom", label: "自定义", desc: "在自定义点击区域页设置九宫格动作" },
] as const

export const BG_OPTIONS = [
  { value: "system", label: "跟随系统" },
  { value: "auto", label: "自动" },
  { value: "white", label: "白色" },
  { value: "black", label: "黑色" },
] as const

export const LIBRARY_LAYOUT_OPTIONS: { value: LibraryLayout; label: string; desc: string }[] = [
  { value: "list", label: "列表", desc: "封面与标题单列展示" },
  { value: "cards", label: "网格", desc: "封面网格排列，一排三个" },
]

export const LIBRARY_SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "alphabetical", label: "标题" },
  { value: "lastRead", label: "最近阅读" },
  { value: "lastOpened", label: "最近打开" },
  { value: "lastUpdated", label: "最后更新" },
  { value: "dateAdded", label: "添加日期" },
  { value: "lastChapter", label: "最新章节" },
  { value: "unreadChapters", label: "未读章节" },
  { value: "totalChapters", label: "总章节数" },
]

export const LIBRARY_PIN_OPTIONS: { value: string; label: string }[] = [
  { value: "none", label: "不置顶" },
  { value: "unread", label: "有未读置顶" },
  { value: "updatedChapters", label: "有更新置顶" },
]

export const LIBRARY_DEFAULT_CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "不指定" },
  { value: "0", label: "未分类" },
  { value: "1", label: "在读" },
  { value: "2", label: "已读完" },
  { value: "3", label: "计划看" },
  { value: "4", label: "搁置" },
  { value: "5", label: "弃坑" },
  { value: "6", label: "重读" },
]

export const SEARCH_LANGUAGE_OPTIONS = [
  { value: "zh", label: "中文" },
  { value: "ja", label: "日文" },
  { value: "en", label: "英文" },
] as const

export function searchLanguageLabel(langs?: string[]): string {
  const list = Array.isArray(langs) ? langs : []
  if (list.length === 0) return "全部语言"
  const labels = SEARCH_LANGUAGE_OPTIONS.filter((o) => list.includes(o.value)).map((o) => o.label)
  return labels.length > 0 ? labels.join(" / ") : "全部语言"
}

export const TRANSLATION_OPTIONS: { value: TranslationTarget; label: string; desc: string }[] = [
  { value: "zh-Hans", label: "简体中文", desc: "漫画名称与简介显示为简体中文" },
  { value: "zh-Hant", label: "繁體中文", desc: "漫画名称与简介显示为繁體中文" },
]

export const UPSCALE_OPTIONS = [
  { value: "off", label: "关闭" },
  { value: "waifu2x", label: "waifu2x（快速）" },
  { value: "real-esrgan", label: "Real-ESRGAN（高质量）" },
]

export const UPSCALE_QUALITY_OPTIONS = [
  { value: "fast", label: "快速（跳过超大页面）" },
  { value: "best", label: "最佳（完整超分）" },
]

export const PRELOAD_OPTIONS = Array.from({ length: 11 }, (_, i) => ({
  value: String(i),
  label: i === 0 ? "关闭" : `${i} 页`,
}))

export const PAGE_LAYOUT_OPTIONS = [
  { value: "single", label: "单页" },
  { value: "double", label: "双页" },
  { value: "auto", label: "自动（横屏/大屏双页）" },
] as const

export const ORIENTATION_OPTIONS = [
  { value: "device", label: "跟随设备" },
  { value: "portrait", label: "竖屏" },
  { value: "landscape", label: "横屏" },
] as const

export const AUTO_SCROLL_POSITION_OPTIONS = [
  { value: "left", label: "左侧" },
  { value: "right", label: "右侧" },
] as const

export const PILLARBOX_ORIENTATION_OPTIONS = [
  { value: "both", label: "横竖屏" },
  { value: "portrait", label: "竖屏" },
  { value: "landscape", label: "横屏" },
] as const

export const TEXT_THEME_OPTIONS = [
  { value: "default", label: "默认" },
  { value: "sepia", label: "护眼（米黄）" },
  { value: "paper", label: "纸张" },
  { value: "gray", label: "灰色" },
] as const

export const TEXT_APPEARANCE_OPTIONS = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
] as const

export const TEXT_FONT_OPTIONS = [
  { value: "", label: "系统默认" },
  { value: "PingFang SC", label: "苹方" },
  { value: "Songti SC", label: "宋体" },
  { value: "Kaiti SC", label: "楷体" },
  { value: "Heiti SC", label: "黑体" },
] as const

export const TEXT_STYLE_OPTIONS = [
  { value: "paged", label: "分页" },
  { value: "scroll", label: "连续滚动" },
] as const

export const AUTO_SCROLL_SPEED_OPTIONS = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1} 档`,
}))

export const PILLARBOX_AMOUNT_OPTIONS = Array.from({ length: 19 }, (_, i) => {
  const v = (i + 1) * 5
  return { value: String(v), label: `${v}%` }
})

export const TEXT_FONT_SIZE_OPTIONS = Array.from({ length: 11 }, (_, i) => {
  const v = 12 + i * 2
  return { value: String(v), label: `${v} pt` }
})

export const TEXT_LINE_SPACING_OPTIONS = Array.from({ length: 13 }, (_, i) => {
  const v = i * 2
  return { value: String(v), label: String(v) }
})

export const TEXT_PADDING_OPTIONS = Array.from({ length: 11 }, (_, i) => {
  const v = 8 + i * 4
  return { value: String(v), label: String(v) }
})

export const UPDATE_INTERVAL_OPTIONS = [
  { value: "1", label: "1 小时" },
  { value: "3", label: "3 小时" },
  { value: "6", label: "6 小时" },
  { value: "12", label: "12 小时" },
  { value: "24", label: "24 小时" },
]

export const AUTO_BACKUP_INTERVAL_OPTIONS = [
  { value: "1", label: "每天" },
  { value: "3", label: "每 3 天" },
  { value: "7", label: "每周" },
  { value: "14", label: "每两周" },
  { value: "30", label: "每月" },
]

export const APPEARANCE_OPTIONS = [
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
]

// ============ 标签工具 ============

export function optionLabel(options: readonly { value: string; label: string }[], value: string): string {
  return options.find((o) => o.value === value)?.label || value
}

export function modeLabel(mode: ReadingMode): string {
  return MODE_OPTIONS.find((m) => m.value === mode)?.label || "默认"
}

export function tapLabel(value: string): string {
  return TAP_OPTIONS.find((t) => t.value === value)?.label || "自动"
}

export function bgLabel(value: string): string {
  return BG_OPTIONS.find((b) => b.value === value)?.label || "跟随系统"
}

export function layoutLabel(value: LibraryLayout): string {
  return LIBRARY_LAYOUT_OPTIONS.find((o) => o.value === value)?.label || "列表"
}

export function translationLabel(value: TranslationTarget): string {
  return value === "zh-Hant" ? "繁體中文" : "简体中文"
}

export function preloadLabel(value: number): string {
  if (!value) return "关闭"
  return `${value} 页`
}

export function upscaleLabel(value: string): string {
  return UPSCALE_OPTIONS.find((o) => o.value === value)?.label || "关闭"
}

export function upscaleQualityLabel(v: string): string {
  return UPSCALE_QUALITY_OPTIONS.find((o) => o.value === v)?.label || "快速"
}

export function updateIntervalLabel(hours: number): string {
  return UPDATE_INTERVAL_OPTIONS.find((o) => o.value === String(hours))?.label || `${hours} 小时`
}

export function appearanceLabel(v: number): string {
  return v === 1 ? "深色" : "浅色"
}

function formatSyncTime(ts?: number): string {
  if (!ts) return ""
  try {
    return new Date(ts).toLocaleString("zh-CN", { hour12: false })
  } catch {
    return new Date(ts).toLocaleString()
  }
}

// ============ 通用行组件 ============

export function MenuOptionRow({
  title,
  valueLabel,
  options,
  selectedValue,
  onSelect,
}: {
  title: string
  valueLabel: string
  options: { value: string; label: string }[]
  selectedValue: string
  onSelect: (value: string) => void
}) {
  return (
    <Menu
      label={
        <HStack
          spacing={8}
          alignment="center"
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          contentShape="rect"
        >
          <Text foregroundStyle="label">{title}</Text>
          <Spacer />
          <Text foregroundStyle="secondaryLabel">{valueLabel}</Text>
          <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="tertiaryLabel" />
        </HStack>
      }
    >
      {options.map((opt) => (
        <Button
          key={opt.value}
          title={opt.label + (selectedValue === opt.value ? " ✓" : "")}
          action={() => onSelect(opt.value)}
        />
      ))}
    </Menu>
  )
}

function pageListProps(navigationTitle: string) {
  return {
    navigationTitle,
    navigationBarTitleDisplayMode: "inline" as const,
    listStyle: "insetGroup" as const,
    toolbarBackgroundVisibility: HIDDEN_NAV_BAR_BG,
    scrollEdgeEffectHidden: HIDDEN_TOP_SCROLL_EDGE,
  }
}

function LinkRow({
  title,
  valueLabel,
  destination,
}: {
  title: string
  valueLabel?: string
  destination: any
}) {
  return (
    <NavigationLink destination={destination}>
      <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
        <Text foregroundStyle="label">{title}</Text>
        <Spacer />
        {valueLabel ? (
          <Text font="caption" foregroundStyle="secondaryLabel">{valueLabel}</Text>
        ) : undefined}
      </HStack>
    </NavigationLink>
  )
}

function ActionRow({
  title,
  subtitle,
  icon,
  color,
  onPress,
  disabled,
}: {
  title: string
  subtitle?: string
  icon: string
  color: Color
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Button buttonStyle="plain" action={onPress} disabled={disabled}>
      <HStack
        spacing={12}
        padding={{ vertical: 3 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        contentShape="rect"
      >
        <ZStack
          frame={{ width: 29, height: 29 }}
          background={color}
          clipShape={{ type: "rect", cornerRadius: 7, style: "continuous" }}
        >
          <Image systemName={icon} font={15} fontWeight="semibold" foregroundStyle="white" />
        </ZStack>
        <VStack alignment="leading" spacing={2}>
          <Text foregroundStyle="label">{title}</Text>
          {subtitle ? (
            <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{subtitle}</Text>
          ) : undefined}
        </VStack>
        <Spacer />
      </HStack>
    </Button>
  )
}

// ============ 状态 hooks ============

function useReaderState(): [ReaderSettings, (patch: Partial<ReaderSettings>) => void] {
  const [settings, setSettings] = useState<ReaderSettings>(() => StorageManager.getReaderSettings())
  useEffect(() => {
    const update = () => {
      const next = StorageManager.getReaderSettings()
      setSettings((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }
    const unsub = StorageManager.subscribe(update)
    update()
    return unsub
  }, [])
  const update = (patch: Partial<ReaderSettings>) => StorageManager.setReaderSettings(patch)
  return [settings, update]
}

function useGeneralState(): [GeneralSettings, (patch: Partial<GeneralSettings>) => void] {
  const [settings, setSettings] = useState<GeneralSettings>(() => StorageManager.getGeneralSettings())
  useEffect(() => {
    const update = () => {
      const next = StorageManager.getGeneralSettings()
      setSettings((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }
    const unsub = StorageManager.subscribe(update)
    update()
    return unsub
  }, [])
  const update = (patch: Partial<GeneralSettings>) => StorageManager.setGeneralSettings(patch)
  return [settings, update]
}

// ============ 阅读设置 ============

export function ReaderSettingsPage() {
  const [reader, updateReader] = useReaderState()
  const [upscaleStatus, setUpscaleStatus] = useState("")
  const [upscaleBusy, setUpscaleBusy] = useState(false)
  const [upscaleInstalled, setUpscaleInstalled] = useState<Record<string, boolean>>(() => ({
    waifu2x: isUpscaleModelInstalled("waifu2x"),
    "real-esrgan": isUpscaleModelInstalled("real-esrgan"),
  }))

  async function handleSelectUpscale(v: string) {
    if (upscaleBusy) return
    const choice = v as UpscaleModelChoice
    updateReader({ upscaleModel: choice })
    if (choice === "off") {
      setUpscaleStatus("")
      return
    }
    const spec = getUpscaleModelSpec(choice)
    if (!spec) return
    if (isUpscaleModelInstalled(choice)) {
      setUpscaleStatus("")
      return
    }
    setUpscaleBusy(true)
    setUpscaleStatus(`正在下载 ${spec.name}（约 ${Math.round((spec.size / 1024 / 1024) * 10) / 10} MB）…`)
    try {
      await downloadUpscaleModel(choice, (stage) => setUpscaleStatus(stage))
      setUpscaleInstalled((prev) => ({ ...prev, [choice]: true }))
      setUpscaleStatus(`${spec.name} 已就绪`)
    } catch (e: any) {
      setUpscaleStatus(`模型下载失败：${String(e?.message || e)}`)
    } finally {
      setUpscaleBusy(false)
    }
  }

  function handleDeleteUpscaleModel() {
    if (upscaleBusy) return
    const current = reader.upscaleModel
    if (!current || current === "off") return
    deleteUpscaleModel(current)
    setUpscaleInstalled((prev) => ({ ...prev, [current]: false }))
    updateReader({ upscaleModel: "off" })
    setUpscaleStatus("已删除超分辨率模型")
  }

  return (
    <List {...pageListProps("阅读设置")}>
      <Section title="布局与翻页">
        <MenuOptionRow
          title="阅读模式"
          valueLabel={modeLabel(reader.readingMode)}
          options={MODE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.readingMode}
          onSelect={(v) => updateReader({ readingMode: v as ReadingMode })}
        />
        <MenuOptionRow
          title="页面布局"
          valueLabel={optionLabel(PAGE_LAYOUT_OPTIONS, reader.pageLayout || "single")}
          options={PAGE_LAYOUT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.pageLayout || "single"}
          onSelect={(v) => updateReader({ pageLayout: v as any })}
        />
        <Toggle
          title="宽图自动拆分"
          value={!!reader.splitWideImages}
          onChanged={(v) => updateReader({ splitWideImages: v })}
        />
        {reader.splitWideImages ? (
          <Toggle
            title="反转拆分顺序"
            value={!!reader.reverseSplitOrder}
            onChanged={(v) => updateReader({ reverseSplitOrder: v })}
          />
        ) : undefined}
        <Toggle
          title="翻页偏移"
          value={!!reader.pagedPageOffset}
          onChanged={(v) => updateReader({ pagedPageOffset: v })}
        />
        <MenuOptionRow
          title="预加载页数"
          valueLabel={preloadLabel(reader.preloadImageCount ?? 2)}
          options={PRELOAD_OPTIONS}
          selectedValue={String(reader.preloadImageCount ?? 2)}
          onSelect={(v) => updateReader({ preloadImageCount: Number(v) || 0 })}
        />
      </Section>

      <Section title="操作与显示">
        <MenuOptionRow
          title="点击区域"
          valueLabel={tapLabel(reader.tapZones)}
          options={TAP_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.tapZones}
          onSelect={(v) => updateReader({ tapZones: v as any })}
        />
        {reader.tapZones === "custom" ? (
          <LinkRow title="编辑自定义点击区域" destination={<TapZonesEditorPage />} />
        ) : undefined}
        <Toggle
          title="反转点击区域"
          value={!!reader.invertTapZones}
          onChanged={(v) => updateReader({ invertTapZones: v })}
        />
        <Toggle
          title="禁用双击缩放"
          value={!!reader.disableDoubleTap}
          onChanged={(v) => updateReader({ disableDoubleTap: v })}
        />
        <Toggle
          title="禁用快捷操作"
          value={!!reader.disableQuickActions}
          onChanged={(v) => updateReader({ disableQuickActions: v })}
        />
        <MenuOptionRow
          title="背景色"
          valueLabel={bgLabel(reader.backgroundColor)}
          options={BG_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.backgroundColor}
          onSelect={(v) => updateReader({ backgroundColor: v as any })}
        />
        <MenuOptionRow
          title="屏幕方向"
          valueLabel={optionLabel(ORIENTATION_OPTIONS, reader.orientation || "device")}
          options={ORIENTATION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.orientation || "device"}
          onSelect={(v) => updateReader({ orientation: v as any })}
        />
        <Toggle
          title="滑动隐藏菜单"
          value={!!reader.hideBarsOnSwipe}
          onChanged={(v) => updateReader({ hideBarsOnSwipe: v })}
        />
        <Toggle
          title="翻页动画"
          value={!!reader.animatePageTransitions}
          onChanged={(v) => updateReader({ animatePageTransitions: v })}
        />
      </Section>

      <Section title="图片与章节">
        <Toggle
          title="降低图片品质"
          value={reader.downSampleImages}
          onChanged={(v) => updateReader({ downSampleImages: v })}
        />
        <Toggle
          title="裁切黑边"
          value={reader.cropBorders}
          onChanged={(v) => updateReader({ cropBorders: v })}
        />
        <Toggle
          title="跳过重复章节"
          value={reader.skipDuplicateChapters}
          onChanged={(v) => updateReader({ skipDuplicateChapters: v })}
        />
        <Toggle
          title="标记重复章节"
          value={reader.markDuplicateChapters}
          onChanged={(v) => updateReader({ markDuplicateChapters: v })}
        />
      </Section>

      <Section title="超分辨率">
        <MenuOptionRow
          title="超分辨率模型"
          valueLabel={upscaleLabel(reader.upscaleModel || "off")}
          options={UPSCALE_OPTIONS}
          selectedValue={reader.upscaleModel || "off"}
          onSelect={(v) => void handleSelectUpscale(v)}
        />
        <MenuOptionRow
          title="超分质量"
          valueLabel={upscaleQualityLabel(reader.upscaleQuality || "fast")}
          options={UPSCALE_QUALITY_OPTIONS}
          selectedValue={reader.upscaleQuality || "fast"}
          onSelect={(v) => updateReader({ upscaleQuality: v as any })}
        />
        {reader.upscaleModel !== "off" && upscaleInstalled[reader.upscaleModel] ? (
          <Button
            buttonStyle="plain"
            title="删除已下载的超分辨率模型"
            action={handleDeleteUpscaleModel}
          />
        ) : undefined}
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          {upscaleStatus ||
            "2 倍超分辨率：waifu2x（约 1 MB，快速）或 Real-ESRGAN（约 34 MB，高质量），首次选择自动下载，处理后缓存到本机。"}
        </Text>
      </Section>

      <Section title="条漫与滚动">
        <Toggle
          title="连续/条漫自动接下一话"
          value={!!reader.verticalInfiniteScroll}
          onChanged={(v) => updateReader({ verticalInfiniteScroll: v })}
        />
        <Toggle
          title="自动滚动"
          value={!!reader.autoScroll}
          onChanged={(v) => updateReader({ autoScroll: v })}
        />
        {reader.autoScroll ? (
          <>
            <MenuOptionRow
              title="自动滚动速度"
              valueLabel={optionLabel(AUTO_SCROLL_SPEED_OPTIONS, String(reader.autoScrollSpeed || 5))}
              options={AUTO_SCROLL_SPEED_OPTIONS}
              selectedValue={String(reader.autoScrollSpeed || 5)}
              onSelect={(v) => updateReader({ autoScrollSpeed: Number(v) || 5 })}
            />
            <MenuOptionRow
              title="自动滚动按钮位置"
              valueLabel={optionLabel(AUTO_SCROLL_POSITION_OPTIONS, reader.autoScrollPosition || "right")}
              options={AUTO_SCROLL_POSITION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              selectedValue={reader.autoScrollPosition || "right"}
              onSelect={(v) => updateReader({ autoScrollPosition: v as any })}
            />
          </>
        ) : undefined}
        <Toggle
          title="启用柱状黑边（Pillarbox）"
          value={!!reader.pillarbox}
          onChanged={(v) => updateReader({ pillarbox: v })}
        />
        {reader.pillarbox ? (
          <>
            <MenuOptionRow
              title="黑边宽度"
              valueLabel={optionLabel(PILLARBOX_AMOUNT_OPTIONS, String(reader.pillarboxAmount || 20))}
              options={PILLARBOX_AMOUNT_OPTIONS}
              selectedValue={String(reader.pillarboxAmount || 20)}
              onSelect={(v) => updateReader({ pillarboxAmount: Number(v) || 20 })}
            />
            <MenuOptionRow
              title="适用方向"
              valueLabel={optionLabel(PILLARBOX_ORIENTATION_OPTIONS, reader.pillarboxOrientation || "both")}
              options={PILLARBOX_ORIENTATION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              selectedValue={reader.pillarboxOrientation || "both"}
              onSelect={(v) => updateReader({ pillarboxOrientation: v as any })}
            />
          </>
        ) : undefined}
      </Section>

      <Section title="文字阅读">
        <MenuOptionRow
          title="阅读样式"
          valueLabel={optionLabel(TEXT_STYLE_OPTIONS, reader.textReaderStyle || "paged")}
          options={TEXT_STYLE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textReaderStyle || "paged"}
          onSelect={(v) => updateReader({ textReaderStyle: v as any })}
        />
        <MenuOptionRow
          title="字体"
          valueLabel={optionLabel(TEXT_FONT_OPTIONS, reader.textFontFamily || "")}
          options={TEXT_FONT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textFontFamily || ""}
          onSelect={(v) => updateReader({ textFontFamily: v })}
        />
        <MenuOptionRow
          title="字号"
          valueLabel={optionLabel(TEXT_FONT_SIZE_OPTIONS, String(reader.textFontSize || 18))}
          options={TEXT_FONT_SIZE_OPTIONS}
          selectedValue={String(reader.textFontSize || 18)}
          onSelect={(v) => updateReader({ textFontSize: Number(v) || 18 })}
        />
        <MenuOptionRow
          title="行距"
          valueLabel={optionLabel(TEXT_LINE_SPACING_OPTIONS, String(reader.textLineSpacing ?? 6))}
          options={TEXT_LINE_SPACING_OPTIONS}
          selectedValue={String(reader.textLineSpacing ?? 6)}
          onSelect={(v) => updateReader({ textLineSpacing: Number(v) || 0 })}
        />
        <MenuOptionRow
          title="左右边距"
          valueLabel={optionLabel(TEXT_PADDING_OPTIONS, String(reader.textHorizontalPadding || 20))}
          options={TEXT_PADDING_OPTIONS}
          selectedValue={String(reader.textHorizontalPadding || 20)}
          onSelect={(v) => updateReader({ textHorizontalPadding: Number(v) || 20 })}
        />
        <MenuOptionRow
          title="颜色主题"
          valueLabel={optionLabel(TEXT_THEME_OPTIONS, reader.textTheme || "default")}
          options={TEXT_THEME_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textTheme || "default"}
          onSelect={(v) => updateReader({ textTheme: v as any })}
        />
        <MenuOptionRow
          title="文字外观"
          valueLabel={optionLabel(TEXT_APPEARANCE_OPTIONS, reader.textAppearance || "system")}
          options={TEXT_APPEARANCE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textAppearance || "system"}
          onSelect={(v) => updateReader({ textAppearance: v as any })}
        />
      </Section>
    </List>
  )
}

// ============ 超分辨率 ============

export function UpscaleSettingsPage() {
  const [reader, updateReader] = useReaderState()
  const [upscaleStatus, setUpscaleStatus] = useState("")
  const [upscaleBusy, setUpscaleBusy] = useState(false)
  const [upscaleInstalled, setUpscaleInstalled] = useState<Record<string, boolean>>(() => ({
    waifu2x: isUpscaleModelInstalled("waifu2x"),
    "real-esrgan": isUpscaleModelInstalled("real-esrgan"),
  }))

  async function handleSelectUpscale(v: string) {
    if (upscaleBusy) return
    const choice = v as UpscaleModelChoice
    updateReader({ upscaleModel: choice })
    if (choice === "off") {
      setUpscaleStatus("")
      return
    }
    const spec = getUpscaleModelSpec(choice)
    if (!spec) return
    if (isUpscaleModelInstalled(choice)) {
      setUpscaleStatus("")
      return
    }
    setUpscaleBusy(true)
    setUpscaleStatus(`正在下载 ${spec.name}（约 ${Math.round((spec.size / 1024 / 1024) * 10) / 10} MB）…`)
    try {
      await downloadUpscaleModel(choice, (stage) => setUpscaleStatus(stage))
      setUpscaleInstalled((prev) => ({ ...prev, [choice]: true }))
      setUpscaleStatus(`${spec.name} 已就绪`)
    } catch (e: any) {
      setUpscaleStatus(`模型下载失败：${String(e?.message || e)}`)
    } finally {
      setUpscaleBusy(false)
    }
  }

  function handleDeleteUpscaleModel() {
    if (upscaleBusy) return
    const current = reader.upscaleModel
    if (!current || current === "off") return
    deleteUpscaleModel(current)
    setUpscaleInstalled((prev) => ({ ...prev, [current]: false }))
    updateReader({ upscaleModel: "off" })
    setUpscaleStatus("已删除超分辨率模型")
  }

  return (
    <List {...pageListProps("超分辨率")}>
      <Section>
        <MenuOptionRow
          title="超分辨率模型"
          valueLabel={upscaleLabel(reader.upscaleModel || "off")}
          options={UPSCALE_OPTIONS}
          selectedValue={reader.upscaleModel || "off"}
          onSelect={(v) => void handleSelectUpscale(v)}
        />
        <MenuOptionRow
          title="超分质量"
          valueLabel={upscaleQualityLabel(reader.upscaleQuality || "fast")}
          options={UPSCALE_QUALITY_OPTIONS}
          selectedValue={reader.upscaleQuality || "fast"}
          onSelect={(v) => updateReader({ upscaleQuality: v as any })}
        />
        {reader.upscaleModel !== "off" && upscaleInstalled[reader.upscaleModel] ? (
          <Button
            buttonStyle="plain"
            title="删除已下载的超分辨率模型"
            action={handleDeleteUpscaleModel}
          />
        ) : undefined}
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          {upscaleStatus ||
            "2 倍超分辨率：waifu2x（约 1 MB，快速）或 Real-ESRGAN（约 34 MB，高质量），首次选择自动下载，处理后缓存到本机。"}
        </Text>
      </Section>
    </List>
  )
}

// ============ 条漫与滚动 ============

export function WebtoonSettingsPage() {
  const [reader, updateReader] = useReaderState()
  return (
    <List {...pageListProps("条漫与滚动")}>
      <Section title="滚动">
        <Toggle
          title="连续/条漫自动接下一话"
          value={!!reader.verticalInfiniteScroll}
          onChanged={(v) => updateReader({ verticalInfiniteScroll: v })}
        />
        <Toggle
          title="自动滚动"
          value={!!reader.autoScroll}
          onChanged={(v) => updateReader({ autoScroll: v })}
        />
        {reader.autoScroll ? (
          <>
            <MenuOptionRow
              title="自动滚动速度"
              valueLabel={optionLabel(AUTO_SCROLL_SPEED_OPTIONS, String(reader.autoScrollSpeed || 5))}
              options={AUTO_SCROLL_SPEED_OPTIONS}
              selectedValue={String(reader.autoScrollSpeed || 5)}
              onSelect={(v) => updateReader({ autoScrollSpeed: Number(v) || 5 })}
            />
            <MenuOptionRow
              title="自动滚动按钮位置"
              valueLabel={optionLabel(AUTO_SCROLL_POSITION_OPTIONS, reader.autoScrollPosition || "right")}
              options={AUTO_SCROLL_POSITION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              selectedValue={reader.autoScrollPosition || "right"}
              onSelect={(v) => updateReader({ autoScrollPosition: v as any })}
            />
          </>
        ) : undefined}
      </Section>
      <Section title="柱状黑边">
        <Toggle
          title="启用柱状黑边（Pillarbox）"
          value={!!reader.pillarbox}
          onChanged={(v) => updateReader({ pillarbox: v })}
        />
        {reader.pillarbox ? (
          <>
            <MenuOptionRow
              title="黑边宽度"
              valueLabel={optionLabel(PILLARBOX_AMOUNT_OPTIONS, String(reader.pillarboxAmount || 20))}
              options={PILLARBOX_AMOUNT_OPTIONS}
              selectedValue={String(reader.pillarboxAmount || 20)}
              onSelect={(v) => updateReader({ pillarboxAmount: Number(v) || 20 })}
            />
            <MenuOptionRow
              title="适用方向"
              valueLabel={optionLabel(PILLARBOX_ORIENTATION_OPTIONS, reader.pillarboxOrientation || "both")}
              options={PILLARBOX_ORIENTATION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              selectedValue={reader.pillarboxOrientation || "both"}
              onSelect={(v) => updateReader({ pillarboxOrientation: v as any })}
            />
          </>
        ) : undefined}
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          在页面左右增加黑边以调整显示宽度，可按横竖屏分别生效。
        </Text>
      </Section>
    </List>
  )
}

// ============ 文字阅读 ============

export function TextReaderSettingsPage() {
  const [reader, updateReader] = useReaderState()
  return (
    <List {...pageListProps("文字阅读")}>
      <Section title="排版">
        <MenuOptionRow
          title="阅读样式"
          valueLabel={optionLabel(TEXT_STYLE_OPTIONS, reader.textReaderStyle || "paged")}
          options={TEXT_STYLE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textReaderStyle || "paged"}
          onSelect={(v) => updateReader({ textReaderStyle: v as any })}
        />
        <MenuOptionRow
          title="字体"
          valueLabel={optionLabel(TEXT_FONT_OPTIONS, reader.textFontFamily || "")}
          options={TEXT_FONT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textFontFamily || ""}
          onSelect={(v) => updateReader({ textFontFamily: v })}
        />
        <MenuOptionRow
          title="字号"
          valueLabel={optionLabel(TEXT_FONT_SIZE_OPTIONS, String(reader.textFontSize || 18))}
          options={TEXT_FONT_SIZE_OPTIONS}
          selectedValue={String(reader.textFontSize || 18)}
          onSelect={(v) => updateReader({ textFontSize: Number(v) || 18 })}
        />
        <MenuOptionRow
          title="行距"
          valueLabel={optionLabel(TEXT_LINE_SPACING_OPTIONS, String(reader.textLineSpacing ?? 6))}
          options={TEXT_LINE_SPACING_OPTIONS}
          selectedValue={String(reader.textLineSpacing ?? 6)}
          onSelect={(v) => updateReader({ textLineSpacing: Number(v) || 0 })}
        />
        <MenuOptionRow
          title="左右边距"
          valueLabel={optionLabel(TEXT_PADDING_OPTIONS, String(reader.textHorizontalPadding || 20))}
          options={TEXT_PADDING_OPTIONS}
          selectedValue={String(reader.textHorizontalPadding || 20)}
          onSelect={(v) => updateReader({ textHorizontalPadding: Number(v) || 20 })}
        />
      </Section>
      <Section title="颜色">
        <MenuOptionRow
          title="颜色主题"
          valueLabel={optionLabel(TEXT_THEME_OPTIONS, reader.textTheme || "default")}
          options={TEXT_THEME_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textTheme || "default"}
          onSelect={(v) => updateReader({ textTheme: v as any })}
        />
        <MenuOptionRow
          title="文字外观"
          valueLabel={optionLabel(TEXT_APPEARANCE_OPTIONS, reader.textAppearance || "system")}
          options={TEXT_APPEARANCE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={reader.textAppearance || "system"}
          onSelect={(v) => updateReader({ textAppearance: v as any })}
        />
      </Section>
    </List>
  )
}

// ============ 书架显示 ============

export function LibrarySettingsPage() {
  const [general, updateGeneral] = useGeneralState()
  const [categories, setCategories] = useState(() => StorageManager.getLibraryCategories())
  useEffect(() => {
    const refresh = () => setCategories(StorageManager.getLibraryCategories())
    refresh()
    return StorageManager.subscribe(refresh)
  }, [])
  const categoryOptions = [
    { value: "", label: "不指定" },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ]
  function toggleSkipTitle(key: string, enabled: boolean) {
    const current = Array.isArray(general.librarySkipTitles) ? general.librarySkipTitles : []
    const next = enabled
      ? Array.from(new Set([...current, key]))
      : current.filter((k) => k !== key)
    updateGeneral({ librarySkipTitles: next })
  }
  return (
    <List {...pageListProps("书架设置")}>
      <Section title="布局">
        <MenuOptionRow
          title="书架样式"
          valueLabel={layoutLabel(general.libraryLayout)}
          options={LIBRARY_LAYOUT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={general.libraryLayout}
          onSelect={(v) => updateGeneral({ libraryLayout: v as LibraryLayout })}
        />
        <MenuOptionRow
          title="置顶方式"
          valueLabel={optionLabel(LIBRARY_PIN_OPTIONS, general.libraryPinTitles || "none")}
          options={LIBRARY_PIN_OPTIONS}
          selectedValue={general.libraryPinTitles || "none"}
          onSelect={(v) => updateGeneral({ libraryPinTitles: v as any })}
        />
      </Section>
      <Section title="排序">
        <MenuOptionRow
          title="排序方式"
          valueLabel={optionLabel(LIBRARY_SORT_OPTIONS, general.librarySortOption || "lastOpened")}
          options={LIBRARY_SORT_OPTIONS}
          selectedValue={general.librarySortOption || "lastOpened"}
          onSelect={(v) => updateGeneral({ librarySortOption: v as any })}
        />
        <Toggle
          title="升序排列"
          value={!!general.librarySortAscending}
          onChanged={(v) => updateGeneral({ librarySortAscending: v })}
        />
      </Section>
      <Section title="角标">
        <Toggle
          title="显示未读角标"
          value={general.libraryUnreadBadges !== false}
          onChanged={(v) => updateGeneral({ libraryUnreadBadges: v })}
        />
        <Toggle
          title="显示下载角标"
          value={general.libraryDownloadedBadges !== false}
          onChanged={(v) => updateGeneral({ libraryDownloadedBadges: v })}
        />
      </Section>
      <Section title="分类">
        <MenuOptionRow
          title="默认分类"
          valueLabel={optionLabel(
            categoryOptions,
            general.libraryDefaultCategory == null ? "" : String(general.libraryDefaultCategory),
          )}
          options={categoryOptions}
          selectedValue={general.libraryDefaultCategory == null ? "" : String(general.libraryDefaultCategory)}
          onSelect={(v) => updateGeneral({ libraryDefaultCategory: v === "" ? null : Number(v) })}
        />
        <LinkRow
          title="分类管理"
          valueLabel={`${categories.length} 个分类`}
          destination={<CategoryManagementView />}
        />
        <Toggle
          title="显示未分类"
          value={general.libraryShowUncategorized !== false}
          onChanged={(v) => updateGeneral({ libraryShowUncategorized: v })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          漫画加入书架时自动使用的分类；可新建、重命名、锁定、排序或删除分类。
        </Text>
      </Section>

      <Section title="更新">
        <MenuOptionRow
          title="检查更新间隔"
          valueLabel={updateIntervalLabel(general.updateInterval || 6)}
          options={UPDATE_INTERVAL_OPTIONS}
          selectedValue={String(general.updateInterval || 6)}
          onSelect={(v) => updateGeneral({ updateInterval: Number(v) || 6 })}
        />
        <Toggle
          title="跳过有未读的漫画"
          value={(general.librarySkipTitles || []).includes("hasUnread")}
          onChanged={(v) => toggleSkipTitle("hasUnread", v)}
        />
        <Toggle
          title="跳过已读完分类"
          value={(general.librarySkipTitles || []).includes("completed")}
          onChanged={(v) => toggleSkipTitle("completed", v)}
        />
        <Toggle
          title="跳过未开始阅读"
          value={(general.librarySkipTitles || []).includes("notStarted")}
          onChanged={(v) => toggleSkipTitle("notStarted", v)}
        />
        <Toggle
          title="仅 Wi-Fi 检查更新"
          value={!!general.updateOnlyOnWifi}
          onChanged={(v) => updateGeneral({ updateOnlyOnWifi: v })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          满足条件的漫画在自动或手动检查更新时会被跳过。
        </Text>
      </Section>

      <Section title="更新排除分类">
        {categories.map((cat) => {
          const excluded = (general.libraryExcludedCategories || []).includes(cat.id)
          return (
            <Toggle
              key={`exclude-${cat.id}`}
              title={cat.name}
              value={excluded}
              onChanged={(v) => {
                const cur = Array.isArray(general.libraryExcludedCategories)
                  ? general.libraryExcludedCategories
                  : []
                const next = v ? Array.from(new Set([...cur, cat.id])) : cur.filter((x) => x !== cat.id)
                updateGeneral({ libraryExcludedCategories: next })
              }}
            />
          )
        })}
      </Section>

      <Section title="管理">
        <LinkRow title="阅读历史" destination={<HistoryView />} />
        <LinkRow title="换源迁移" destination={<MigrateView />} />
      </Section>

      <Section title="安全">
        <Toggle
          title="锁定书架"
          value={!!general.lockLibrary}
          onChanged={(v) => updateGeneral({ lockLibrary: v })}
        />
      </Section>
    </List>
  )
}

// ============ 发现设置 ============

export function BrowseSettingsPage() {
  const sources = useExternalSources()
  const [defaultId, setDefaultId] = useState(() => StorageManager.getDefaultSourceId())
  useEffect(() => {
    const update = () => setDefaultId(StorageManager.getDefaultSourceId())
    return StorageManager.subscribe(update)
  }, [])
  const sourceOptions = [
    { value: "", label: "自动（第一个可用源）" },
    ...sources.map((s) => ({ value: s.id, label: s.name })),
  ]
  const defaultName = sources.find((s) => s.id === defaultId)?.name || "自动"
  return (
    <List {...pageListProps("发现设置")}>
      <Section title="发现">
        <MenuOptionRow
          title="默认发现源"
          valueLabel={defaultName}
          options={sourceOptions}
          selectedValue={defaultId || ""}
          onSelect={(v) => StorageManager.setDefaultSourceId(v)}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          发现页默认展示所选源；源的置顶、禁用与删除在源管理中设置。
        </Text>
      </Section>
      <Section title="源">
        <LinkRow title="源管理" valueLabel={`${sources.length} 个已添加源`} destination={<SourceManagementView />} />
      </Section>
    </List>
  )
}

// ============ 更新设置 ============

export function UpdateSettingsPage() {
  const [general, updateGeneral] = useGeneralState()
  function toggleSkipTitle(key: string, enabled: boolean) {
    const current = Array.isArray(general.librarySkipTitles) ? general.librarySkipTitles : []
    const next = enabled
      ? Array.from(new Set([...current, key]))
      : current.filter((k) => k !== key)
    updateGeneral({ librarySkipTitles: next })
  }
  return (
    <List {...pageListProps("更新")}>
      <Section title="检查更新">
        <MenuOptionRow
          title="检查更新间隔"
          valueLabel={updateIntervalLabel(general.updateInterval || 6)}
          options={UPDATE_INTERVAL_OPTIONS}
          selectedValue={String(general.updateInterval || 6)}
          onSelect={(v) => updateGeneral({ updateInterval: Number(v) || 6 })}
        />
      </Section>
      <Section title="跳过更新条件">
        <Toggle
          title="跳过有未读的漫画"
          value={(general.librarySkipTitles || []).includes("hasUnread")}
          onChanged={(v) => toggleSkipTitle("hasUnread", v)}
        />
        <Toggle
          title="跳过已读完分类"
          value={(general.librarySkipTitles || []).includes("completed")}
          onChanged={(v) => toggleSkipTitle("completed", v)}
        />
        <Toggle
          title="跳过未开始阅读"
          value={(general.librarySkipTitles || []).includes("notStarted")}
          onChanged={(v) => toggleSkipTitle("notStarted", v)}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          满足条件的漫画在自动或手动检查更新时会被跳过。
        </Text>
      </Section>
    </List>
  )
}

// ============ 搜索设置 ============

export function SearchSettingsPage() {
  const [general, updateGeneral] = useGeneralState()
  const selectedLangs = Array.isArray(general.browseLanguages) ? general.browseLanguages : []
  function toggleLang(value: string) {
    const next = selectedLangs.includes(value)
      ? selectedLangs.filter((x) => x !== value)
      : [...selectedLangs, value]
    updateGeneral({ browseLanguages: next })
  }
  return (
    <List {...pageListProps("搜索设置")}>
      <Section title="搜索源筛选">
        <Toggle
          title="显示 NSFW 源"
          value={general.browseShowNsfw !== false}
          onChanged={(v) => updateGeneral({ browseShowNsfw: v })}
        />
        <HStack spacing={8} alignment="center" padding={{ vertical: 4 }}>
          <Text font="caption" foregroundStyle="secondaryLabel">语言筛选</Text>
          <Spacer />
          {SEARCH_LANGUAGE_OPTIONS.map((opt) => {
            const active = selectedLangs.includes(opt.value)
            return (
              <Button
                key={opt.value}
                buttonStyle="plain"
                action={() => toggleLang(opt.value)}
              >
                <Text
                  font="caption"
                  foregroundStyle={active ? "white" : "label"}
                  padding={{ horizontal: 8, vertical: 4 }}
                  background={active ? ACCENT : "rgba(118,118,128,0.16)"}
                  clipShape={{ type: "capsule", style: "continuous" }}
                >
                  {opt.label}
                </Text>
              </Button>
            )
          })}
        </HStack>
        <Text font="caption2" foregroundStyle="tertiaryLabel" padding={{ vertical: 4 }}>
          未选择语言时搜索全部源。筛选同时应用于跨源搜索、发现页与源管理列表。
        </Text>
      </Section>
    </List>
  )
}

// ============ 下载设置 ============

export function DownloadSettingsPage() {
  const [general, updateGeneral] = useGeneralState()
  return (
    <List {...pageListProps("下载设置")}>
      <Section title="下载管理">
        <LinkRow title="下载管理" valueLabel="队列 · 已下载" destination={<DownloadsView />} />
      </Section>
      <Section title="下载">
        <Toggle
          title="仅 Wi-Fi 下载"
          value={!!general.downloadOnlyOnWifi}
          onChanged={(v) => updateGeneral({ downloadOnlyOnWifi: v })}
        />
        <Toggle
          title="压缩已下载章节"
          value={general.downloadCompress !== false}
          onChanged={(v) => updateGeneral({ downloadCompress: v })}
        />
        <Toggle
          title="并行下载章节"
          value={general.downloadParallel !== false}
          onChanged={(v) => updateGeneral({ downloadParallel: v })}
        />
        <Toggle
          title="阅读后自动删除下载"
          value={general.deleteDownloadAfterReading}
          onChanged={(v) => updateGeneral({ deleteDownloadAfterReading: v })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          压缩会把章节图片打包为 zip，首次阅读时自动解压；仅 Wi-Fi 依赖系统网络类型检测。
        </Text>
      </Section>
    </List>
  )
}

// ============ 翻译设置 ============

export function TranslationSettingsPage() {
  const [general, updateGeneral] = useGeneralState()
  const [translationError, setTranslationError] = useState(() => getTranslationLastError())
  useEffect(() => {
    return subscribeTranslationStatus(() => {
      setTranslationError(getTranslationLastError())
    })
  }, [])
  return (
    <List {...pageListProps("翻译")}>
      <Section>
        <MenuOptionRow
          title="翻译目标"
          valueLabel={translationLabel(general.translationTarget)}
          options={TRANSLATION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={general.translationTarget}
          onSelect={(v) => updateGeneral({ translationTarget: v as TranslationTarget })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          {translationError
            ? `上次翻译失败：${translationError}（已尝试系统与网络翻译）`
            : "仅翻译漫画名称与简介，标签和章节名保持原文。"}
        </Text>
      </Section>
    </List>
  )
}

// ============ 通用与外观 ============

export function GeneralSettingsPage() {
  const [general, updateGeneral] = useGeneralState()
  const [translationError, setTranslationError] = useState(() => getTranslationLastError())
  const [fontStatus, setFontStatus] = useState("")
  useEffect(() => {
    return subscribeTranslationStatus(() => {
      setTranslationError(getTranslationLastError())
    })
  }, [])
  const fontOptions = [
    { value: "", label: "系统默认" },
    ...Array.from(new Set(general.importedFonts || [])).map((name) => ({ value: name, label: name })),
    ...(general.scriptFontFamily && !(general.importedFonts || []).includes(general.scriptFontFamily)
      ? [{ value: general.scriptFontFamily, label: general.scriptFontFamily }]
      : []),
  ]
  async function handleImportFont() {
    const imported = await importLocalFontFiles()
    if (imported.length === 0) {
      setFontStatus("未导入字体文件（仅支持 .ttf / .otf / .ttc）")
      return
    }
    const next = Array.from(new Set([...(general.importedFonts || []), ...imported]))
    updateGeneral({ importedFonts: next, scriptFontFamily: imported[0] })
    setFontStatus(`已导入字体：${imported.join("、")}`)
  }
  async function handlePickSystemFont() {
    const name = await pickSystemFont()
    if (!name) return
    updateGeneral({ scriptFontFamily: name })
    setFontStatus(`已选择字体：${name}`)
  }
  return (
    <List {...pageListProps("通用设置")}>
      <Section title="隐私与安全">
        <Toggle
          title="隐身模式"
          value={general.incognitoMode}
          onChanged={(v) => updateGeneral({ incognitoMode: v })}
        />
        <Toggle
          title="锁定阅读历史"
          value={!!general.lockHistoryTab}
          onChanged={(v) => updateGeneral({ lockHistoryTab: v })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          隐身模式下不记录阅读历史与阅读会话；锁定后进入阅读历史需身份验证。
        </Text>
      </Section>
      <Section title="外观">
        <Toggle
          title="跟随系统外观"
          value={general.useSystemAppearance}
          onChanged={(v) => updateGeneral({ useSystemAppearance: v })}
        />
        {!general.useSystemAppearance ? (
          <MenuOptionRow
            title="应用外观"
            valueLabel={appearanceLabel(general.appearance)}
            options={APPEARANCE_OPTIONS}
            selectedValue={general.appearance === 1 ? "dark" : "light"}
            onSelect={(v) => updateGeneral({ appearance: v === "dark" ? 1 : 0 })}
          />
        ) : undefined}
      </Section>
      <Section title="翻译">
        <MenuOptionRow
          title="翻译目标"
          valueLabel={translationLabel(general.translationTarget)}
          options={TRANSLATION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          selectedValue={general.translationTarget}
          onSelect={(v) => updateGeneral({ translationTarget: v as TranslationTarget })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          {translationError
            ? `上次翻译失败：${translationError}（已尝试系统与网络翻译）`
            : "仅翻译漫画名称与简介，标签和章节名保持原文。"}
        </Text>
      </Section>
      <Section title="通知">
        <Toggle
          title="新章节通知"
          value={general.newChapterNotifications !== false}
          onChanged={(v) => updateGeneral({ newChapterNotifications: v })}
        />
        <Text font="caption2" foregroundStyle="tertiaryLabel" padding={{ vertical: 4 }}>
          检查到书架漫画有新章节时发送本地通知。
        </Text>
      </Section>
      <Section title="脚本字体">
        <MenuOptionRow
          title="脚本字体"
          valueLabel={general.scriptFontFamily || "系统默认"}
          options={fontOptions}
          selectedValue={general.scriptFontFamily || ""}
          onSelect={(v) => updateGeneral({ scriptFontFamily: v })}
        />
        <ActionRow
          title="导入本地字体"
          subtitle="从文件选择 .ttf / .otf / .ttc 字体"
          icon="textformat"
          color="#5856D6"
          onPress={() => void handleImportFont()}
        />
        <ActionRow
          title="从系统字体选择"
          subtitle="使用系统字体选择器"
          icon="character.book.closed.fill"
          color="#007AFF"
          onPress={() => void handlePickSystemFont()}
        />
        <Text
          font={general.scriptFontFamily ? { name: general.scriptFontFamily, size: 18 } : 18}
          foregroundStyle="label"
          padding={{ vertical: 6 }}
        >
          {`字体预览 Aa 漫画阅读 ${general.scriptFontFamily || "系统默认"}`}
        </Text>
        {fontStatus ? (
          <Text font="caption2" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
            {fontStatus}
          </Text>
        ) : undefined}
        <Text font="caption2" foregroundStyle="tertiaryLabel" padding={{ vertical: 4 }}>
          脚本字体用于文字阅读等未单独指定字体的场景；本地字体文件保存在脚本目录中。
        </Text>
      </Section>
    </List>
  )
}

// ============ iCloud 同步 ============

export function ICloudSyncPage() {
  const [general, updateGeneral] = useGeneralState()
  const [iCloudAvailable, setICloudAvailable] = useState<boolean | null>(null)
  const [syncMeta, setSyncMeta] = useState<ICloudSyncMeta>(() => getICloudSyncMeta())
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    setICloudAvailable(isICloudAvailable())
    return subscribeICloudSync(() => {
      setSyncMeta(getICloudSyncMeta())
    })
  }, [])

  async function handleSyncNow() {
    if (syncing) return
    setSyncing(true)
    try {
      await syncNow()
    } finally {
      setSyncing(false)
      setSyncMeta(getICloudSyncMeta())
      setICloudAvailable(isICloudAvailable())
    }
  }

  return (
    <List {...pageListProps("iCloud 同步")}>
      <Section>
        <Toggle
          title="启用 iCloud 同步"
          value={general.iCloudSync}
          onChanged={(v) => {
            updateGeneral({ iCloudSync: v })
            if (v) void handleSyncNow()
          }}
        />
        {general.iCloudSync ? (
          <HStack spacing={10} alignment="center" padding={{ vertical: 4 }}>
            <VStack alignment="leading" spacing={2}>
              <Text font="caption" foregroundStyle="secondaryLabel">
                {syncing
                  ? "正在同步…"
                  : syncMeta.lastError
                    ? `上次失败：${syncMeta.lastError}`
                    : syncMeta.lastSyncAt
                      ? `上次同步：${formatSyncTime(syncMeta.lastSyncAt)}`
                      : iCloudAvailable === false
                        ? "未登录 iCloud 或未授权 Scripting 使用 iCloud"
                        : "尚未同步"}
              </Text>
              {syncMeta.lastError && syncMeta.lastSyncAt ? (
                <Text font="caption2" foregroundStyle="tertiaryLabel">
                  上次成功：{formatSyncTime(syncMeta.lastSyncAt)}
                </Text>
              ) : undefined}
            </VStack>
            <Spacer />
            <Button
              title={syncing ? "同步中" : "立即同步"}
              action={handleSyncNow}
              disabled={syncing}
              buttonStyle="bordered"
            />
          </HStack>
        ) : undefined}
        {general.iCloudSync && iCloudAvailable === false ? (
          <Text font="caption2" foregroundStyle="tertiaryLabel">
            请在系统设置登录 iCloud，并允许 Scripting 使用 iCloud Drive。
          </Text>
        ) : undefined}
      </Section>
    </List>
  )
}

// ============ 备份与恢复 ============

export function BackupSettingsPage() {
  const [general, updateGeneral] = useGeneralState()
  const [backupBusy, setBackupBusy] = useState(false)
  const [backupMessage, setBackupMessage] = useState("")
  const [autoBackupMeta, setAutoBackupMeta] = useState(() => getAutoBackupMeta())
  const [autoBackupBusy, setAutoBackupBusy] = useState(false)
  const [autoBackupInfo, setAutoBackupInfo] = useState("")

  async function handleExportBackup() {
    if (backupBusy) return
    setBackupBusy(true)
    setBackupMessage("正在准备备份…")
    try {
      const path = await exportBackupFile()
      setBackupMessage(`已导出：${path.split("/").pop() || path}`)
    } catch (e: any) {
      setBackupMessage(String(e?.message || e || "导出失败"))
    } finally {
      setBackupBusy(false)
    }
  }

  async function handleRestoreBackup() {
    if (backupBusy) return
    setBackupBusy(true)
    setBackupMessage("")
    try {
      const json = await pickBackupFile()
      if (!json) {
        setBackupMessage("已取消恢复")
        return
      }
      const summary = restoreBackupJson(json)
      setBackupMessage(`已恢复 ${summary.entries} 项数据，请重新进入页面查看`)
    } catch (e: any) {
      setBackupMessage(String(e?.message || e || "恢复失败"))
    } finally {
      setBackupBusy(false)
    }
  }

  async function handleAutoBackupNow() {
    if (autoBackupBusy) return
    setAutoBackupBusy(true)
    setAutoBackupInfo("正在备份…")
    try {
      const res = await runAutoBackup(true)
      if (res.ok) {
        setAutoBackupInfo(`已备份：${(res.path || "").split("/").pop() || "完成"}`)
      } else {
        setAutoBackupInfo(res.reason || "备份失败")
      }
    } catch (e: any) {
      setAutoBackupInfo(`备份失败：${String(e?.message || e)}`)
    } finally {
      setAutoBackupBusy(false)
      setAutoBackupMeta(getAutoBackupMeta())
    }
  }

  const currentCategories = Array.isArray(general.autoBackupCategories)
    ? general.autoBackupCategories
    : BACKUP_CATEGORY_OPTIONS.map((o) => o.value as string)

  return (
    <List {...pageListProps("备份与恢复")}>
      <Section title="手动备份">
        <ActionRow
          title={backupBusy ? "处理中…" : "导出备份"}
          subtitle="导出 JSON 备份到文件"
          icon="square.and.arrow.up"
          color="#007AFF"
          onPress={() => void handleExportBackup()}
          disabled={backupBusy}
        />
        <ActionRow
          title="从文件恢复"
          subtitle="选择备份文件并恢复数据"
          icon="square.and.arrow.down"
          color="#34C759"
          onPress={() => void handleRestoreBackup()}
          disabled={backupBusy}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          {backupMessage ||
            "备份包含书架、历史、进度、设置、分类、下载记录与追踪条目（不含下载的图片文件与模型）。"}
        </Text>
      </Section>

      <Section title="自动备份">
        <Toggle
          title="开启自动备份"
          value={general.autoBackupEnabled !== false}
          onChanged={(v) => updateGeneral({ autoBackupEnabled: v })}
        />
        <MenuOptionRow
          title="备份间隔"
          valueLabel={optionLabel(AUTO_BACKUP_INTERVAL_OPTIONS, String(general.autoBackupIntervalDays || 1))}
          options={AUTO_BACKUP_INTERVAL_OPTIONS}
          selectedValue={String(general.autoBackupIntervalDays || 1)}
          onSelect={(v) => updateGeneral({ autoBackupIntervalDays: Number(v) || 1 })}
        />
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          {autoBackupInfo ||
            (autoBackupMeta.lastBackupAt
              ? `上次自动备份：${formatSyncTime(autoBackupMeta.lastBackupAt)}${autoBackupMeta.lastPath ? " · " + (autoBackupMeta.lastPath.split("/").pop() || "") : ""}`
              : "尚未自动备份；保存在 App Group 的 aidoku_backups 目录，保留最近 5 份。")}
        </Text>
        <ActionRow
          title={autoBackupBusy ? "备份中…" : "立即自动备份"}
          subtitle="按所选分类立即生成一份自动备份"
          icon="clock.arrow.circlepath"
          color="#AF52DE"
          onPress={() => void handleAutoBackupNow()}
          disabled={autoBackupBusy}
        />
      </Section>

      <Section title="备份内容">
        {BACKUP_CATEGORY_OPTIONS.map((opt) => (
          <Toggle
            key={opt.value}
            title={opt.label}
            value={currentCategories.includes(opt.value)}
            onChanged={(v) => {
              const next = v
                ? Array.from(new Set([...currentCategories, opt.value]))
                : currentCategories.filter((x) => x !== opt.value)
              updateGeneral({ autoBackupCategories: next })
            }}
          />
        ))}
      </Section>
    </List>
  )
}

// ============ 高级设置 ============

export function AdvancedSettingsPage() {
  const [advancedMessage, setAdvancedMessage] = useState("")
  const [cacheCleared, setCacheCleared] = useState(false)

  function handleClearReadHistory(excludingLibrary: boolean) {
    try {
      if (!excludingLibrary) {
        StorageManager.clearHistory()
        setAdvancedMessage("已清空全部阅读历史")
      } else {
        const lib = StorageManager.getLibrary()
        const keys = new Set(lib.map((m) => `${m.sourceId}::${m.mangaId}`))
        const kept = StorageManager.getHistory().filter((h) => keys.has(`${h.sourceId}::${h.mangaId}`))
        StorageManager.saveHistory(kept)
        setAdvancedMessage("已清除书架外漫画的阅读历史")
      }
    } catch (e: any) {
      setAdvancedMessage(`操作失败：${String(e?.message || e)}`)
    }
  }

  function handleClearTracked() {
    TrackerManager.clearTrackEntries()
    setAdvancedMessage("已清除全部追踪条目")
  }

  function handleClearModels() {
    try {
      deleteUpscaleModel("waifu2x")
      deleteUpscaleModel("real-esrgan")
      setAdvancedMessage("已清除已下载的超分辨率模型")
    } catch (e: any) {
      setAdvancedMessage(`清模失败：${String(e?.message || e)}`)
    }
  }

  function handleResetSettings() {
    StorageManager.setReaderSettings({ ...DEFAULT_READER_SETTINGS })
    StorageManager.setGeneralSettings({ ...DEFAULT_GENERAL_SETTINGS })
    setAdvancedMessage("已重置阅读与通用设置")
  }

  function handleClearImageCache() {
    clearDiskImageCache()
    setCacheCleared(true)
  }

  return (
    <List {...pageListProps("高级设置")}>
      <Section title="数据清理">
        <Button buttonStyle="plain" action={() => handleClearImageCache()}>
          <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="trash" font={15} foregroundStyle="systemRed" />
            <Text foregroundStyle="systemRed">清除图片缓存</Text>
            <Spacer />
            <Text font="caption" foregroundStyle="secondaryLabel">
              {cacheCleared ? "已清除" : "含持久化图片缓存"}
            </Text>
          </HStack>
        </Button>
        <Button buttonStyle="plain" action={() => handleClearReadHistory(false)}>
          <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="clock.arrow.circlepath" font={15} foregroundStyle="systemRed" />
            <Text foregroundStyle="systemRed">清空全部阅读历史</Text>
          </HStack>
        </Button>
        <Button buttonStyle="plain" action={() => handleClearReadHistory(true)}>
          <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="clock.badge.xmark" font={15} foregroundStyle="secondaryLabel" />
            <Text foregroundStyle="label">清除书架外漫画的历史</Text>
          </HStack>
        </Button>
        <Button buttonStyle="plain" action={handleClearTracked}>
          <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="xmark.circle" font={15} foregroundStyle="secondaryLabel" />
            <Text foregroundStyle="label">清除全部追踪条目</Text>
          </HStack>
        </Button>
        <Button buttonStyle="plain" action={handleClearModels}>
          <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="cpu" font={15} foregroundStyle="secondaryLabel" />
            <Text foregroundStyle="label">清除已下载超分模型</Text>
          </HStack>
        </Button>
      </Section>
      <Section title="重置">
        <Button buttonStyle="plain" action={handleResetSettings}>
          <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="arrow.counterclockwise" font={15} foregroundStyle="secondaryLabel" />
            <Text foregroundStyle="label">重置阅读与通用设置</Text>
          </HStack>
        </Button>
        {advancedMessage ? (
          <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
            {advancedMessage}
          </Text>
        ) : undefined}
      </Section>
    </List>
  )
}

// ============ 自定义点击区域 ============

const CUSTOM_ZONE_ACTIONS: { value: string; label: string; color: Color }[] = [
  { value: "prev", label: "上一页", color: "#007AFF" },
  { value: "next", label: "下一页", color: "#34C759" },
  { value: "toggle", label: "菜单", color: "#8E8E93" },
  { value: "none", label: "无操作", color: "#C7C7CC" },
]

export function TapZonesEditorPage() {
  const [reader, updateReader] = useReaderState()
  const defaults = ["prev", "toggle", "next", "prev", "toggle", "next", "prev", "toggle", "next"]
  const zones =
    Array.isArray(reader.customTapZones) && reader.customTapZones.length === 9
      ? reader.customTapZones
      : defaults
  function cycleZone(index: number) {
    const cur = zones[index] || "none"
    const idx = CUSTOM_ZONE_ACTIONS.findIndex((a) => a.value === cur)
    const next = CUSTOM_ZONE_ACTIONS[(idx + 1) % CUSTOM_ZONE_ACTIONS.length]
    const copy = zones.slice()
    copy[index] = next.value
    updateReader({ customTapZones: copy })
  }
  return (
    <List {...pageListProps("自定义点击区域")}>
      <Section title="九宫格点击动作">
        {[0, 1, 2].map((row) => (
          <HStack key={`row-${row}`} spacing={8} alignment="center" padding={{ vertical: 4 }}>
            {[0, 1, 2].map((col) => {
              const index = row * 3 + col
              const value = zones[index] || "none"
              const action = CUSTOM_ZONE_ACTIONS.find((a) => a.value === value) || CUSTOM_ZONE_ACTIONS[3]
              return (
                <Button
                  key={`zone-${index}`}
                  buttonStyle="plain"
                  action={() => cycleZone(index)}
                >
                  <Text
                    font="subheadline"
                    fontWeight="semibold"
                    foregroundStyle="white"
                    padding={{ vertical: 18 }}
                    frame={{ maxWidth: "infinity" }}
                    background={action.color}
                    clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                  >
                    {action.label}
                  </Text>
                </Button>
              )
            })}
          </HStack>
        ))}
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          点击格子切换动作：上一页 / 下一页 / 显示菜单 / 无操作。
        </Text>
      </Section>
      <Section>
        <Button buttonStyle="plain" action={() => updateReader({ customTapZones: defaults }) }>
          <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="arrow.counterclockwise" font={14} foregroundStyle={ACCENT} />
            <Text foregroundStyle={ACCENT}>恢复默认布局</Text>
          </HStack>
        </Button>
      </Section>
    </List>
  )
}

