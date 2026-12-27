import { parseName } from "./name-color"
import { nameText } from "./name-text"
import { FormList, useFormLayout, Glyph, GroupTitle, SectionSurface, useLook } from "./lab-visual"
// 外观与组件：当前效果和常用开关始终可见，按需展开车辆和背景编辑器。
import { prepareWidgetImages } from "./widget-images"
import {
  Button,
  ColorPicker,
  DisclosureGroup,
  HStack,
  Image,
  NavigationLink,
  Picker,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  Widget,
  useMemo,
  useRef,
  useState,
} from "scripting"
import {
  downloadCustomCarImage,
  hasCustomWallpaper,
  hasWallpaperSource,
  loadCustomCarImage,
  loadCustomLogo,
  loadVehicleSource,
  restoreBrandLogo,
  saveCarPreference,
  type VehicleAsset,
  loadCustomWallpaper,
  loadWallpaperSource,
  pickCarImageFromLibrary,
  pickWallpaperSource,
  removeCustomWallpaper,
} from "./assets"
import {
  DEFAULT_GRADIENT_BOTTOM,
  DEFAULT_GRADIENT_TOP,
  colorToHex,
  resolveWallpaperKind,
} from "./wallpaper"
import { customCarImageConfig, customDisplayNameFor, loadSettings, loadSnapshot, saveSettings, widgetImageQuality } from "./storage"
import { formatSyncTime } from "./formatters"
import { WidgetPreview } from "./widget-preview-page"
import { CropSheet, type EditRequest } from "./wallpaper-crop-sheet"
import { currentThemePreview, DimPicker, PreviewRow, type PreviewData } from "./appearance-preview"
import { BrandLogo } from "./brand-logo"
import { cachedOfficialImage } from "./official-image"
import { notifyCarImageChanged } from "./appearance-events"
import type { CompanionSettings, WallpaperKind } from "./domain"
import { getHoliday } from "./holiday-calendar"
import { requestReload, traceFailure } from "./widget-sync"
import { prepareToday } from "./holiday-window"
import { savedSchedules } from "./holiday-sync"
import { DEFAULT_FIXED_THEME, HOLIDAY_IDS, holidayLabel, holidayMode, isHolidayId } from "./holiday-themes"
import { labThemeLabel } from "./lab-settings"
import { openThemeShop, useThemeUpdate } from "./lab-shop"
import { LocalThemesPage } from "./local-themes"
import { hasHolidaySet } from "./lab-remote"

declare const Dialog: {
  confirm(options: { title: string; message: string; cancelLabel: string; confirmLabel: string }): Promise<boolean>
}

type Panel = VehicleAsset | "wallpaper" | "labels"

function AppearanceRow({ symbol, title, value }: { symbol: string; title: string; value?: string }) {
  const ui = useLook()
  return (
    <HStack spacing={10} frame={{ maxWidth: Infinity, minHeight: 34, alignment: "leading" }}>
      <Glyph name={symbol} />
      <Text foregroundStyle={ui.ink} font="body" fontWeight="medium" layoutPriority={1}>{title}</Text>
      {value ? <Spacer minLength={3} /> : null}
      {value ? <Text font="subheadline" foregroundStyle={ui.muted} lineLimit={2}>{value}</Text> : null}
    </HStack>
  )
}

// 口令校验由商店根视图统一处理。关闭后只回读，不用旧状态覆盖新设置。
export function ThemeShopEntry({ label, themeId, revision, preventOpen = false, beforeOpen, onReturn }: {
  label: string
  themeId?: string
  revision: number
  preventOpen?: boolean
  beforeOpen?: () => void
  onReturn: () => void
}) {
  const ui = useLook()
  const presenting = useRef(false)
  const [failed, setFailed] = useState(false)
  const update = useThemeUpdate(themeId, revision) && !failed
  const open = async () => {
    if (preventOpen || presenting.current) return
    presenting.current = true
    setFailed(false)
    try {
      beforeOpen?.()
      await openThemeShop()
    } catch {
      setFailed(true)
    } finally {
      presenting.current = false
      onReturn()
    }
  }
  const detail = failed ? "打开失败，轻点重试" : label
  return (
    <Button buttonStyle="plain" action={open} disabled={preventOpen}
      accessibilityLabel={`主题商店，${detail}${update ? "，可更新" : ""}`}>
      <HStack spacing={10} contentShape="rect"
        frame={{ maxWidth: Infinity, minHeight: 44, alignment: "leading" }}>
        <Glyph name="storefront.fill" />
        <Text font="headline" foregroundStyle={ui.ink} layoutPriority={1}>主题商店</Text>
        <Spacer />
        <HStack spacing={5}>
          {update ? <Image systemName="circle.fill" font={8} foregroundStyle="systemRed" accessibilityHidden /> : null}
          <Text font="subheadline" foregroundStyle={failed ? ui.warning : ui.muted} lineLimit={2}>{detail}</Text>
        </HStack>
        <Image systemName="chevron.right" font="caption" foregroundStyle="tertiaryLabel" />
      </HStack>
    </Button>
  )
}

type AssetSource = "official" | "library" | "url"

function savedAssetSource(image: UIImage | null, url: string): AssetSource {
  return !image ? "official" : url ? "url" : "library"
}

type AppearanceSettings = Pick<CompanionSettings,
  "alwaysDarkBackground" | "holidayThemesEnabled" | "holidayThemesAutomatic" | "fixedHolidayTheme" | "imageQuality">

// 首页调色盘和设置指向同一页。只写入本次改动，返回时重新读取共享设置。
function useWidgetAppearanceSettings(initial: AppearanceSettings, notify: () => void) {
  const [appearance, setAppearance] = useState<AppearanceSettings>(initial)
  const syncAppearance = () => setAppearance(loadSettings())
  const persist = (patch: Partial<AppearanceSettings>) => {
    const saved = saveSettings({ ...loadSettings(), ...patch })
    if (hasHolidaySet() && holidayMode(saved) === "auto") prepareToday()
    setAppearance(saved)
    notify()
  }
  const setAutomatic = (value: boolean) => {
    if (!hasHolidaySet()) { syncAppearance(); return }
    const patch: Partial<AppearanceSettings> = { holidayThemesAutomatic: value }
    // 只在首次进入手动模式时选定一套主题，之后切换模式都沿用上次的选择。
    if (!value && !isHolidayId(loadSettings().fixedHolidayTheme)) {
      const now = new Date()
      patch.fixedHolidayTheme = getHoliday(now, savedSchedules(now.getFullYear())) ?? DEFAULT_FIXED_THEME
    }
    persist(patch)
  }
  return { appearance, persist, setAutomatic, syncAppearance }
}

export function CustomizePage() {
  const ui = useLook()
  const settings0 = loadSettings()
  // 色盘拖动和文字输入在本页立即更新，合并短时间内反复交给系统的重绘请求。
  const pendingReload = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flushReload = () => {
    if (pendingReload.current == null) return
    clearTimeout(pendingReload.current)
    pendingReload.current = null
    try { requestReload("appearance") } catch (error) { traceFailure("appearance", error) }
  }
  const scheduleReload = () => {
    if (pendingReload.current != null) clearTimeout(pendingReload.current)
    pendingReload.current = setTimeout(flushReload, 550)
  }

  const { appearance, persist, setAutomatic, syncAppearance } = useWidgetAppearanceSettings(settings0, scheduleReload)
  // 日常主题可独立切换，即使节假日开关相同也要读取新名称。
  const [panel, setPanel] = useState<Panel | null>(null)
  const expand = (name: Panel) => (visible: boolean) => {
    setPanel(old => visible ? name : old === name ? null : old)
  }
  const themeLabel = labThemeLabel()
  const holidayInstalled = hasHolidaySet()
  const theme = holidayInstalled ? holidayMode(appearance) : null
  const openingHolidayShop = useRef(false)
  const [opening, setOpening] = useState(false)
  const [shopError, setShopError] = useState("")
  const changeHoliday = async (enabled: boolean) => {
    if (openingHolidayShop.current) return
    setShopError("")
    if (!enabled || hasHolidaySet()) {
      persist({ holidayThemesEnabled: enabled })
      return
    }
    openingHolidayShop.current = true
    setOpening(true)
    try {
      // 旧版可能仍保存着“已开启”。弹窗关闭或下载中断时不应恢复该值。
      if (loadSettings().holidayThemesEnabled !== false) persist({ holidayThemesEnabled: false })
      flushReload()
      const confirmed = await Dialog.confirm({
        title: "节假日主题",
        message: "本机还没有节假日主题，是否前往主题商店下载？",
        cancelLabel: "取消", confirmLabel: "前往主题商店",
      })
      if (!confirmed) return
      await openThemeShop("holiday")
      // 只接受商店实际保存的选择，不能把下载前的旧模式写回。
      if (!hasHolidaySet() && loadSettings().holidayThemesEnabled !== false) persist({ holidayThemesEnabled: false })
    } catch {
      setShopError("暂时无法打开主题商店，请稍后重试。")
    } finally {
      openingHolidayShop.current = false
      setOpening(false)
      syncAppearancePage()
    }
  }
  // ---------- 无胎压占位文案 ----------
  const [noTiresLine1, setNoTiresLine1] = useState(settings0.noTiresLine1 ?? "")
  const [noTiresLine2, setNoTiresLine2] = useState(settings0.noTiresLine2 ?? "")
  const persistNoTiresLine1 = (value: string) => {
    setNoTiresLine1(value)
    saveSettings({ ...loadSettings(), noTiresLine1: value })
    scheduleReload()
  }
  const persistNoTiresLine2 = (value: string) => {
    setNoTiresLine2(value)
    saveSettings({ ...loadSettings(), noTiresLine2: value })
    scheduleReload()
  }

  // ---------- 当前车辆（按 VIN 分别保存自定义名称/车辆图）----------
  const snapshot = loadSnapshot()
  const currentVin = (snapshot.vin ?? "").trim()
  const vinKey = currentVin.toUpperCase()

  // ---------- 车辆名称 ----------
  const [displayName, setDisplayName] = useState(() => customDisplayNameFor(currentVin || undefined))
  const paintedName = parseName(displayName)
  const persistDisplayName = (value: string) => {
    setDisplayName(value)
    const s = loadSettings()
    if (vinKey) saveSettings({ ...s, customDisplayNames: { ...(s.customDisplayNames ?? {}), [vinKey]: value } })
    else saveSettings({ ...s, customDisplayName: value })
    scheduleReload()
  }
  // 是否显示车牌（默认开启）
  const [showPlate, setShowPlate] = useState(settings0.showPlate !== false)
  const persistShowPlate = (value: boolean) => {
    setShowPlate(value)
    saveSettings({ ...loadSettings(), showPlate: value })
    Widget.reloadAll()
  }

  // ---------- 图片草稿和本地预览 ----------
  const vin = currentVin || undefined
  const carCfg0 = customCarImageConfig(vin)
  const [revision, setRevision] = useState(0)
  const localThemes = useMemo(() => <LocalThemesPage afterChange={() => setRevision(n => n + 1)} />, [])
  const [carUrl, setCarUrl] = useState(carCfg0.url)
  const savedLogoUrl = settings0.customLogoUrlByVin?.[vinKey || "demo"] ?? ""
  const [logoUrl, setLogoUrl] = useState(savedLogoUrl)
  const [pendingImage, setPendingImage] = useState<EditRequest["kind"] | null>(null)
  const imageBusy = pendingImage !== null
  const choosingImage = useRef(false)
  const [carMessage, setCarMessage] = useState("")
  const [logoMessage, setLogoMessage] = useState("")
  const [wallpaperMessage, setWallpaperMessage] = useState("")
  const [draft, setDraft] = useState<EditRequest | null>(null)
  const [cropToken, setCropToken] = useState(0)
  const activeDraft = useRef<EditRequest | null>(null)
  const carPreview = useMemo(() => loadCustomCarImage(vin), [vinKey, revision])
  const logo = useMemo(() => loadCustomLogo(vin), [vinKey, revision])
  const car = useMemo(() => carPreview ?? cachedOfficialImage(vin), [vinKey, revision, carPreview])
  const [carSource, setCarSource] = useState<AssetSource>(() => savedAssetSource(carPreview, carCfg0.url))
  const [logoSource, setLogoSource] = useState<AssetSource>(() => savedAssetSource(logo, savedLogoUrl))
  const [wallpaperKind, setWallpaperKind] = useState<WallpaperKind>(() => resolveWallpaperKind(settings0))
  const [wallpaperDim, setWallpaperDim] = useState(settings0.wallpaperDim ?? 0.35)
  const [gradientTop, setGradientTop] = useState(settings0.wallpaperColorTop ?? DEFAULT_GRADIENT_TOP)
  const [gradientBottom, setGradientBottom] = useState(settings0.wallpaperColorBottom ?? DEFAULT_GRADIENT_BOTTOM)
  const photos = useMemo(() => wallpaperKind === "photo" ? {
    small: loadCustomWallpaper("small"), wide: loadCustomWallpaper("wide"),
  } : { small: null, wide: null }, [revision, wallpaperKind])
  const currentTheme = currentThemePreview(settings0)
  const preview: PreviewData = {
    snapshot, car, logo, photos,
    settings: { ...settings0, wallpaperKind, wallpaperDim, wallpaperColorTop: gradientTop, wallpaperColorBottom: gradientBottom },
    activeTheme: currentTheme ? themeLabel : undefined,
  }
  const syncAppearancePage = () => {
    if (imageBusy || activeDraft.current) return
    syncAppearance()
    const config = loadSettings()
    const activeVin = loadSnapshot().vin
    const url = customCarImageConfig(activeVin).url
    setRevision(n => n + 1)
    setCarSource(savedAssetSource(loadCustomCarImage(activeVin), url))
    setCarUrl(url)
    const localLogoUrl = config.customLogoUrlByVin?.[activeVin?.trim().toUpperCase() || "demo"] ?? ""
    setLogoSource(savedAssetSource(loadCustomLogo(activeVin), localLogoUrl))
    setLogoUrl(localLogoUrl)
    setCarMessage("")
    setLogoMessage("")
    setWallpaperMessage("")
    setDisplayName(customDisplayNameFor(activeVin))
    setNoTiresLine1(config.noTiresLine1 ?? "")
    setNoTiresLine2(config.noTiresLine2 ?? "")
    setShowPlate(config.showPlate !== false)
    setWallpaperKind(resolveWallpaperKind(config))
    setWallpaperDim(config.wallpaperDim ?? 0.35)
    setGradientTop(config.wallpaperColorTop ?? DEFAULT_GRADIENT_TOP)
    setGradientBottom(config.wallpaperColorBottom ?? DEFAULT_GRADIENT_BOTTOM)
  }
  const openCrop = (request: EditRequest) => {
    if (!(request.source.width > 0 && request.source.height > 0)) throw new Error("IMAGE_SIZE")
    activeDraft.current = request
    setDraft(request)
    setCropToken(token => token + 1)
  }
  const closeCrop = () => {
    activeDraft.current = null
    setDraft(null)
  }
  const resetImageDraft = (kind: VehicleAsset) => {
    if (kind === "logo") {
      setLogoSource(savedAssetSource(logo, savedLogoUrl))
      setLogoUrl(savedLogoUrl)
      setLogoMessage("")
    } else {
      setCarSource(savedAssetSource(carPreview, carCfg0.url))
      setCarUrl(carCfg0.url)
      setCarMessage("")
    }
  }
  const cancelCrop = () => {
    if (!draft || activeDraft.current !== draft) return
    if (draft.kind !== "wallpaper") resetImageDraft(draft.kind)
    closeCrop()
  }
  const refreshAsset = (kind: EditRequest["kind"], changedVin?: string) => {
    setRevision(n => n + 1)
    if (kind !== "wallpaper") notifyCarImageChanged(changedVin)
    Widget.reloadAll()
  }
  const applied = (kind: EditRequest["kind"], changedVin?: string) => {
    if (kind === "wallpaper") {
      setWallpaperDim(loadSettings().wallpaperDim ?? 0.35)
      setWallpaperKind("photo")
      setWallpaperMessage("已保存小号和中大号两种背景。")
    } else if (kind === "car") {
      const url = draft?.url ?? ""
      setCarUrl(url)
      setCarSource(url ? "url" : "library")
      setCarMessage("车况页和桌面组件已使用这张图片。")
    } else {
      const url = draft?.url ?? ""
      setLogoUrl(url)
      setLogoSource(url ? "url" : "library")
      setLogoMessage("已为当前车辆更换标志。")
    }
    closeCrop()
    refreshAsset(kind, changedVin)
  }
  const messageFor = (kind: EditRequest["kind"]) =>
    kind === "logo" ? setLogoMessage : kind === "car" ? setCarMessage : setWallpaperMessage

  const chooseImage = async (kind: EditRequest["kind"], fromUrl = false) => {
    if (imageBusy || choosingImage.current || activeDraft.current) return
    choosingImage.current = true
    const showMessage = messageFor(kind)
    const url = fromUrl ? (kind === "logo" ? logoUrl : carUrl).trim() : ""
    setPendingImage(kind)
    showMessage("")
    try {
      const source = fromUrl ? await downloadCustomCarImage(url)
        : kind === "wallpaper" ? await pickWallpaperSource() : await pickCarImageFromLibrary()
      if (kind !== "wallpaper" && (loadSnapshot().vin ?? "").trim().toUpperCase() !== vinKey) {
        syncAppearancePage()
        showMessage("当前车辆已切换，请重新选择。")
        return
      }
      if (!source) {
        if (kind !== "wallpaper") resetImageDraft(kind)
        return
      }
      openCrop({ kind, source, vin, url })
    } catch (error) {
      if (kind !== "wallpaper" && (loadSnapshot().vin ?? "").trim().toUpperCase() !== vinKey) {
        syncAppearancePage()
        showMessage("当前车辆已切换，请重新选择。")
        return
      }
      showMessage(error instanceof Error && error.message === "URL_INVALID"
        ? "请填写以 http:// 或 https:// 开头的图片链接。"
        : fromUrl ? "下载失败，请确认链接可以直接打开图片。" : "无法读取这张照片，请重新选择。")
    } finally {
      choosingImage.current = false
      setPendingImage(null)
    }
  }
  const recropVehicle = (kind: VehicleAsset) => {
    const original = loadVehicleSource(kind, vin)
    // 旧版图没有独立源文件，第一次调整时将当前图片当成源图保留。
    const source = original ?? (kind === "logo" ? logo : carPreview)
    if (!source) return messageFor(kind)("没有可用的原图，请重新选择。")
    const crops = kind === "car" ? settings0.customCarCrops : settings0.customLogoCrops
    openCrop({ kind, source, vin, url: kind === "car" ? carCfg0.url : savedLogoUrl,
      reusingSource: !!original, saved: original ? crops?.[vinKey || "demo"] : undefined })
  }
  const restoreLogo = async () => {
    if (imageBusy || choosingImage.current || activeDraft.current) return
    choosingImage.current = true
    try {
      if (!await Dialog.confirm({
        title: "恢复品牌标志？", message: "将删除这辆车的自定义标志和保存在本机的裁切原图。",
        confirmLabel: "恢复默认", cancelLabel: "取消",
      })) return
      if ((loadSnapshot().vin ?? "").trim().toUpperCase() !== vinKey) {
        syncAppearancePage()
        setLogoMessage("当前车辆已切换，请重新确认。")
        return
      }
      restoreBrandLogo(vin)
      setLogoSource("official")
      setLogoUrl("")
      refreshAsset("logo", vin)
      setLogoMessage("已恢复默认品牌标志。")
    } catch { setLogoMessage("恢复失败，请重试。") }
    finally { choosingImage.current = false }
  }
  const changeAssetSource = (kind: VehicleAsset, value: string) => {
    if (imageBusy || choosingImage.current || activeDraft.current ||
      (value !== "official" && value !== "library" && value !== "url")) return
    messageFor(kind)("")
    if (value !== "official") {
      if (kind === "logo") setLogoSource(value)
      else setCarSource(value)
      return
    }
    // 从输入中的链接切回默认时，只有实际存在自定义标志才会触发删除确认。
    if (kind === "logo") {
      if (logo) void restoreLogo()
      else resetImageDraft(kind)
      return
    }
    if (!carPreview && !carCfg0.enabled) { resetImageDraft(kind); return }
    try {
      saveCarPreference(vin, "")
      prepareWidgetImages(vin)
      setCarUrl("")
      setCarSource("official")
      setCarMessage("已切回官方车图。")
      refreshAsset("car", vin)
    } catch { setCarMessage("恢复失败，请重试。") }
  }
  const recropWallpaper = () => {
    const source = loadWallpaperSource()
    if (!source) return setWallpaperMessage("没有可用的原图，请重新选择。")
    openCrop({ kind: "wallpaper", source, reusingSource: true, backgrounds: settings0.wallpaperCrops })
  }
  const persistWallpaperKind = (value: WallpaperKind) => {
    setWallpaperMessage("")
    if (value === "photo" && !loadCustomWallpaper("wide")) {
      // 第一次选图前保留当前背景，取消后不改变用户的渐变或默认外观。
      void chooseImage("wallpaper")
      return
    }
    setWallpaperKind(value)
    saveSettings({ ...loadSettings(), wallpaperKind: value })
    Widget.reloadAll()
  }
  const persistWallpaperDim = (value: number) => {
    setWallpaperDim(value)
    saveSettings({ ...loadSettings(), wallpaperDim: value })
    Widget.reloadAll()
  }
  const persistGradient = (top: string, bottom: string) => {
    setGradientTop(top)
    setGradientBottom(bottom)
    saveSettings({
      ...loadSettings(),
      wallpaperKind: "color",
      wallpaperColorTop: top,
      wallpaperColorBottom: bottom,
    })
    scheduleReload()
  }
  // 选择默认背景本身不删除任何原图。只有明确移除照片才清理文件。
  const clearWallpaper = async () => {
    if (imageBusy || activeDraft.current) return
    try {
      if (!await Dialog.confirm({
        title: "删除已存的背景照片？", message: "将从本机移除原图和两种裁切尺寸，相册不受影响。",
        confirmLabel: "删除照片", cancelLabel: "取消",
      })) return
      const current = loadSettings()
      const kind = resolveWallpaperKind(current)
      const nextKind = kind === "photo" ? "none" : kind
      saveSettings({ ...current, wallpaperKind: nextKind, customWallpaperEnabled: false, wallpaperCrops: undefined }, true)
      setWallpaperKind(nextKind)
      removeCustomWallpaper()
      setWallpaperMessage(hasCustomWallpaper() ? "仍有照片未能删除，请重试。" : "已删除背景照片。")
      refreshAsset("wallpaper")
    } catch {
      setWallpaperMessage("删除失败，请重试。")
    }
  }

  const busy = opening || imageBusy || draft != null
  const inputStyle = {
    textFieldStyle: "plain",
    font: "subheadline",
    frame: { maxWidth: Infinity, minHeight: 44 },
    padding: { horizontal: 12 },
    background: { light: "#F1F4F8", dark: "#28313E" },
    clipShape: { type: "rect", cornerRadius: 11, style: "continuous" },
  } as const
  const assetPanel = (kind: VehicleAsset) => {
    const isLogo = kind === "logo"
    const title = isLogo ? "品牌标志" : "车辆图片"
    const noun = isLogo ? "标志" : "车图"
    const custom = isLogo ? logo : carPreview
    const saved = savedAssetSource(custom, isLogo ? savedLogoUrl : carCfg0.url)
    const current = saved === "url" ? "网络链接" : saved === "library" ? "相册" : isLogo ? "默认标志" : "官方车图"
    const selected = isLogo ? logoSource : carSource
    const url = isLogo ? logoUrl : carUrl
    const message = isLogo ? logoMessage : carMessage
    const download = () => { if (!busy && url.trim()) void chooseImage(kind, true) }
    const edit = (value: string) => {
      if (isLogo) setLogoUrl(value)
      else setCarUrl(value)
      messageFor(kind)("")
    }
    return <DisclosureGroup key={kind} isExpanded={panel === kind} onChanged={expand(kind)}
      label={<AppearanceRow symbol={isLogo ? "seal" : "car.side"} title={title} value={current} />}>
      {panel === kind ? <VStack alignment="leading" spacing={12} frame={{maxWidth:Infinity}}>
        <HStack spacing={10} frame={{maxWidth:Infinity,alignment:"leading"}}>
          {isLogo ? <BrandLogo size={46} brand={snapshot.identity.brand} custom={logo} onDark="system" />
            : car ? <Image image={car} resizable scaleToFit frame={{maxWidth:86,maxHeight:54}} /> : null}
          <VStack alignment="leading" spacing={3} frame={{maxWidth:Infinity,alignment:"leading"}}>
            <Text font="subheadline" fontWeight="semibold" lineLimit={2}>{snapshot.identity.displayName || "当前车辆"}</Text>
            <Text font="footnote" foregroundStyle={ui.muted}>{isLogo ? "建议使用透明 PNG"
              : carPreview && carCfg0.updatedAt ? formatSyncTime(carCfg0.updatedAt) + " 保存" : "仅用于当前车辆"}</Text>
          </VStack>
        </HStack>
        <Picker title={noun + "来源"} value={selected} onChanged={(v:string) => changeAssetSource(kind,v)}
          disabled={busy} pickerStyle="segmented" labelsHidden>
          <Text tag="official">默认</Text>
          <Text tag="library">相册</Text>
          <Text tag="url">网络链接</Text>
        </Picker>
        {selected === "library" ? <Button title={"从相册选择" + noun} systemImage="photo.on.rectangle"
          buttonStyle="borderless" disabled={busy} action={() => void chooseImage(kind)}/> : null}
        {selected === "url" ? <TextField {...inputStyle} title={noun + "链接"} prompt="https://…" value={url} onChanged={edit}
          keyboardType="URL" textInputAutocapitalization="never" autocorrectionDisabled disabled={busy}
          submitLabel="go" onSubmit={download}/> : null}
        {selected === "url" ? <Button title={pendingImage === kind ? "正在下载…" : "下载并预览"} systemImage="arrow.down.circle"
          buttonStyle="borderless" disabled={busy || !url.trim()} action={download}/> : null}
        {custom && selected === saved ? <Button title={"重新裁切" + noun} systemImage="crop" buttonStyle="borderless"
          disabled={busy} action={() => recropVehicle(kind)}/> : null}
        {message ? <Text font="footnote" foregroundStyle={ui.muted}>{message}</Text> : null}
      </VStack> : null}
    </DisclosureGroup>
  }
  const backgroundName = wallpaperKind === "photo" ? "照片" : wallpaperKind === "color" ? "渐变" : "默认"
  const form=useFormLayout()
  return (
    <FormList pageProps={{
      ...ui.page, ...form.props,
      navigationTitle: "外观与组件", navigationBarTitleDisplayMode: "inline",
      scrollDismissesKeyboard: "interactively", onAppear: syncAppearancePage, onDisappear: flushReload,
      sheet: draft ? {
        isPresented: true,
        onChanged: visible => { if (!visible) cancelCrop() },
        content: <CropSheet key={cropToken} request={draft} data={preview} onCancel={cancelCrop} onSaved={applied} />,
      } : undefined,
    }}>
      <Section>
        <VStack spacing={10} listRowBackground={<SectionSurface />} listRowInsets={{leading:14,trailing:14,top:6,bottom:12}}>
          <ThemeShopEntry label={themeLabel} themeId={currentTheme?.id} revision={revision}
            preventOpen={busy} beforeOpen={flushReload} onReturn={syncAppearancePage} />
          <WidgetPreview availableWidth={form.rowWidth} data={preview} active={currentTheme} onLayoutSaved={()=>{
            // 预览立即更新。共享设置写入后再一起通知桌面，离开页面提前提交。
            setRevision(n=>n+1)
            scheduleReload()
          }} />
        </VStack>
        <NavigationLink destination={localThemes} disabled={busy}>
          <AppearanceRow symbol="folder" title="本地主题" value="导入与管理" />
        </NavigationLink>
        <HStack spacing={10} frame={{ maxWidth: Infinity, minHeight: 34, alignment: "leading" }}>
          <Glyph name="calendar" />
          <Toggle title="节日优先" toggleStyle="switch" font="body" fontWeight="medium"
            value={theme !== null} disabled={busy} onChanged={(enabled: boolean) => { void changeHoliday(enabled) }} />
        </HStack>
        {shopError ? <Text font="footnote" foregroundStyle={ui.warning}>{shopError}</Text> : null}
        {theme !== null ? <Toggle title="按日期自动切换" value={theme === "auto"} onChanged={setAutomatic} /> : null}
        {theme !== null && theme !== "auto" ? (
          <Picker title="固定节日" pickerStyle="menu" value={theme}
            onChanged={(value: string) => { if (hasHolidaySet() && isHolidayId(value)) persist({ fixedHolidayTheme: value }) }}>
            {HOLIDAY_IDS.map(id => <Text key={id} tag={id}>{holidayLabel(id)}</Text>)}
          </Picker>
        ) : null}
        {theme === "auto" ? (
          <Text font="footnote" foregroundStyle={ui.muted}>节日前 3 天切换，节后自动恢复。</Text>
        ) : null}
      </Section>

      <Section header={<GroupTitle title="图像" />}>
        {assetPanel("car")}
        {assetPanel("logo")}

        <DisclosureGroup isExpanded={panel === "wallpaper"} onChanged={expand("wallpaper")}
          label={<AppearanceRow symbol="photo" title="组件背景" value={backgroundName} />}>
          {panel === "wallpaper" ? (
            <VStack alignment="leading" spacing={14} frame={{ maxWidth: Infinity }}>
              <Picker value={wallpaperKind} disabled={busy} pickerStyle="segmented" title="背景类型" labelsHidden
                onChanged={(value: string) => {
                  if (value === "photo" || value === "color" || value === "none") persistWallpaperKind(value)
                }}>
                <Text tag="none">默认</Text>
                <Text tag="photo">照片</Text>
                <Text tag="color">渐变</Text>
              </Picker>
              {wallpaperKind === "photo" ? <Button title={photos.wide ? "更换背景照片" : "从相册选择背景"}
                systemImage="photo.on.rectangle" buttonStyle="borderless" disabled={busy} action={() => void chooseImage("wallpaper")} /> : null}
              {wallpaperKind === "photo" && hasWallpaperSource() ? <Button title="重新裁切背景" systemImage="crop"
                buttonStyle="borderless" disabled={busy} action={recropWallpaper} /> : null}
              {wallpaperKind === "photo" ? <DimPicker value={wallpaperDim} onChange={persistWallpaperDim} /> : null}
              {wallpaperKind === "color" ? <ColorPicker title="顶部颜色" value={gradientTop as any} supportsOpacity={false}
                onChanged={value => {
                  const next = colorToHex(value) || (typeof value === "string" ? value : "")
                  if (next) persistGradient(next, gradientBottom)
                }} /> : null}
              {wallpaperKind === "color" ? <ColorPicker title="底部颜色" value={gradientBottom as any} supportsOpacity={false}
                onChanged={value => {
                  const next = colorToHex(value) || (typeof value === "string" ? value : "")
                  if (next) persistGradient(gradientTop, next)
                }} /> : null}
              {wallpaperKind !== "none" ? <PreviewRow data={preview} /> : null}
              {wallpaperMessage ? <Text font="footnote" foregroundStyle={ui.muted}>{wallpaperMessage}</Text> : null}
              {hasCustomWallpaper() ? <Button title="删除已存的背景照片" systemImage="trash" role="destructive"
                buttonStyle="borderless" disabled={busy} action={() => void clearWallpaper()} /> : null}
            </VStack>
          ) : null}
        </DisclosureGroup>
      </Section>

      <Section header={<GroupTitle title="显示" />}>
        <Picker label={<AppearanceRow symbol="square.stack.3d.up" title="图片清晰度" />}
          pickerStyle="menu" value={widgetImageQuality(appearance)} disabled={busy}
          onChanged={(value: string) => {
            if (value !== "compact" && value !== "clear" && value !== "original") return
            persist({ imageQuality: value })
            prepareWidgetImages(vin, true, value)
          }}>
          <Text tag="compact">轻量</Text>
          <Text tag="clear">清晰</Text>
          <Text tag="original">原画</Text>
        </Picker>
        <HStack spacing={10} frame={{ maxWidth: Infinity, minHeight: 34, alignment: "leading" }}>
          <Glyph name="moon" />
          <Toggle title="始终使用深色背景" toggleStyle="switch" font="body" fontWeight="medium"
            value={appearance.alwaysDarkBackground === true} onChanged={(value: boolean) => persist({ alwaysDarkBackground: value })} />
        </HStack>
        <DisclosureGroup isExpanded={panel === "labels"} onChanged={expand("labels")}
          label={<AppearanceRow symbol="info.circle" title="车辆信息" value="名称、车牌、胎压" />}>
          {panel === "labels" ? (
            <VStack alignment="leading" spacing={16} frame={{ maxWidth: Infinity }} padding={{vertical:6}}>
              <VStack alignment="leading" spacing={7}>
                <GroupTitle title="车辆名称" />
                <TextField {...inputStyle} title="车辆名称" prompt="留空使用官方名称" value={displayName} onChanged={persistDisplayName} />
                {paintedName.runs ? nameText({value:paintedName.text,paint:paintedName.runs,font:"headline",lineLimit:2}) : null}
                <Text font="footnote" foregroundStyle={ui.muted}>{"可分段配色，如 [红]小白[/红] 或 [ffffff]宝马[/ffffff]。个人配色优先，去掉标签即可跟随主题。"}</Text>
              </VStack>
              <VStack alignment="leading" spacing={4}>
                <Toggle title="显示车牌" value={showPlate} onChanged={persistShowPlate} />
                <Text font="footnote" foregroundStyle={ui.muted}>锁屏不显示车牌或地址。</Text>
              </VStack>
              <VStack alignment="leading" spacing={7}>
                <GroupTitle title="缺少胎压时的提示" />
                <TextField {...inputStyle} title="第一行" prompt="第一行（选填）" value={noTiresLine1} onChanged={persistNoTiresLine1} />
                <TextField {...inputStyle} title="第二行" prompt="第二行（选填）" value={noTiresLine2} onChanged={persistNoTiresLine2} />
              </VStack>
            </VStack>
          ) : null}
        </DisclosureGroup>
      </Section>
    </FormList>
  )
}
