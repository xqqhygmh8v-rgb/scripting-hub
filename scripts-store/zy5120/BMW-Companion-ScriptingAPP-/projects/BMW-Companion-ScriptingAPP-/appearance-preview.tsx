// 相册裁切与外观列表使用相同的尺寸和桌面前景。只读最近一次车况，拖动时不发请求、不生成位图。
import {
  GeometryReader, Image, Picker, Rectangle, Text, VStack, ZStack, useState,
} from "scripting"
import type { CompanionSettings, VehicleSnapshot } from "./domain"
import type { WallpaperVariant } from "./assets"
import { CROP_RATIO, placement, type Crop, type CropTarget } from "./crop-geometry"
import { wallpaperGradient } from "./wallpaper"
import { labSettings, labPresentation } from "./lab-settings"
import { hasHolidaySet, installedItem } from "./lab-remote"
import { holidayMode, isHolidayId } from "./holiday-themes"
import { autoTheme } from "./holiday-window"
import { WidgetForeground } from "./widget-dashboard"

export type PreviewData = {
  snapshot: VehicleSnapshot
  settings: CompanionSettings
  car: UIImage | null
  logo: UIImage | null
  photos: Record<WallpaperVariant, UIImage | null>
  activeTheme?: string
}

export type Layer = { source: UIImage; target: CropTarget; crop: Crop }

// 这层刻意不加底色和圆角。保存车图的透明边距时也使用相同的视图。
export function CroppedLayer({ source, target, crop, width }: Layer & { width: number }) {
  const layout = placement(source, target, crop, width)
  return (
    <ZStack frame={layout.frame} clipped>
      <Image image={source} renderingMode="original" resizable scaleToFit
        frame={layout.shown} offset={layout.offset} />
    </ZStack>
  )
}

// 车身和标志在组件原始画布内排版。车身随车型文字和下方车况占用的余量缩放。
function DraftLayer({ layer, variant }: { layer: Layer; variant: WallpaperVariant }) {
  const small = variant === "small"
  if (layer.target === "logo") return <CroppedLayer {...layer} width={small ? 20 : 22} />
  return (
    <ZStack frame={{ maxWidth: small ? 158 : 338, maxHeight: small ? 108 : 76 }} clipped>
      <GeometryReader>
        {({ size }) => {
          const width = Math.min(size.width, size.height * CROP_RATIO[layer.target])
          if (!(width > 0 && Number.isFinite(width))) return <ZStack />
          return (
            <ZStack frame={size} clipped>
              <CroppedLayer {...layer} width={width} />
            </ZStack>
          )
        }}
      </GeometryReader>
    </ZStack>
  )
}

// 预览和桌面采用相同的优先级。失效的旧偏好不能让已删除的资源重新出现。
export function currentThemePreview(settings: CompanionSettings, selection = "auto") {
  if (selection === "normal") return null
  const lab = labSettings()
  const holiday = hasHolidaySet() ? holidayMode(settings, selection) : null
  const active = holiday === "auto" ? autoTheme(new Date())?.id : holiday
  const day = lab.daily && !isHolidayId(lab.daily) ? lab.daily : ""
  const id = active && installedItem(active) ? active : day && installedItem(day) ? day : ""
  if (!id) return null
  const prefs = labPresentation(id,lab)
  const mode: ReturnType<typeof labSettings>["mode"] = settings.alwaysDarkBackground ? "dark" : prefs.mode
  return { id, mode, layout: prefs.layout }
}

// 裁切预览必须实时显示尚未保存的图片，不能用商店里已保存的图替换草稿。
export function DashboardPreview({ data, variant, width, layer, dim, hideInfo, squareEdges }: {
  data: PreviewData; variant: WallpaperVariant; width: number; layer?: Layer; dim?: number; hideInfo?: boolean; squareEdges?: boolean
}) {
  const { settings, snapshot, car, logo } = data
  const height = width / CROP_RATIO[variant]
  const photo = settings.wallpaperKind === "photo" ? data.photos[variant] : null
  const editingPhoto = layer?.target === variant
  const kind = editingPhoto || photo ? "photo" : settings.wallpaperKind === "color" ? "color" : "none"
  const shade = Math.max(0, Math.min(0.85, dim ?? settings.wallpaperDim ?? 0.35))
  const bg = settings.alwaysDarkBackground ? "#111827" : { light: "#F6F8FC", dark: "#111827" }
  return (
    <ZStack frame={{ width, height }} clipped allowsHitTesting={false}
      clipShape={{ type: "rect", cornerRadius: squareEdges ? 0 : Math.min(width, height) * 0.153, style: "continuous" }}>
      <Rectangle fill={kind === "color" ? wallpaperGradient(settings.wallpaperColorTop, settings.wallpaperColorBottom) : bg}
        frame={{ width, height }} />
      {editingPhoto ? <CroppedLayer {...layer} width={width} /> : photo ? (
        <Image image={photo} resizable scaleToFill frame={{ width, height }} clipped />
      ) : null}
      {kind === "photo" ? <Rectangle fill={`rgba(0,0,0,${shade})` as any} frame={{ width, height }} /> : null}
      {!hideInfo ? (
        <WidgetForeground variant={variant} width={width} height={height} snapshot={snapshot}
          car={car} logo={logo} settings={settings} kind={kind}
          carContent={layer?.target === "car" ? <DraftLayer layer={layer} variant={variant} /> : undefined}
          logoContent={layer?.target === "logo" ? <DraftLayer layer={layer} variant={variant} /> : undefined} />
      ) : null}
    </ZStack>
  )
}

export function SizePicker({ value, onChange }: { value: WallpaperVariant; onChange: (v: WallpaperVariant) => void }) {
  return (
    <Picker value={value} onChanged={(v: string) => onChange(v === "wide" ? "wide" : "small")}
      pickerStyle="segmented" label={<Text>预览尺寸</Text>} labelsHidden>
      <Text tag="small">小号</Text>
      <Text tag="wide" accessibilityLabel="中号与大号上半部">中号与大号</Text>
    </Picker>
  )
}

export function DimPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <Picker title="图片压暗" systemImage="circle.lefthalf.filled" pickerStyle="menu"
      value={String(value)} onChanged={(v: string) => onChange(Number(v))}>
      <Text tag="0">不压暗</Text>
      <Text tag="0.2">轻微</Text>
      <Text tag="0.35">标准</Text>
      <Text tag="0.55">较重</Text>
      <Text tag="0.75">很重</Text>
    </Picker>
  )
}

export function ThemeTip({ title }: { title?: string }) {
  return title ? (
    <Text font="caption" foregroundStyle="secondaryLabel">
      {`桌面当前使用「${title}」。这里预览自定义背景，切回默认外观后可在桌面看到。`}
    </Text>
  ) : null
}

// 列表只提供有限的宽度。先由普通容器确定高度，读取实际可用宽度时不再参与定高。
// 宽屏折叠时，裁切页在外层持有预览尺寸，避免单列与双列互换导致选择丢失。
export function PreviewRow({ data, layer, selection }: {
  data: PreviewData
  layer?: Layer
  selection?: { value: WallpaperVariant; onChange: (v: WallpaperVariant) => void }
}) {
  const [localSize, setLocalSize] = useState<WallpaperVariant>("wide")
  const variant = selection?.value ?? localSize
  const maxWidth = variant === "small" ? 180 : 350
  const height = maxWidth / CROP_RATIO[variant]
  return (
    <VStack spacing={10} frame={{ maxWidth: Infinity }}>
      <VStack frame={{ maxWidth: 390 }}>
        <SizePicker value={variant} onChange={selection?.onChange ?? setLocalSize} />
      </VStack>
      <ZStack frame={{ maxWidth, minHeight: height, maxHeight: height }}>
        <GeometryReader>
          {({ size }) => {
            const width = Math.min(maxWidth, size.width)
            if (!(width > 0 && Number.isFinite(width))) return <ZStack />
            return (
              <ZStack frame={{ width: size.width, height }} clipped>
                <DashboardPreview data={data} variant={variant} width={width} layer={layer} />
              </ZStack>
            )
          }}
        </GeometryReader>
      </ZStack>
      {layer && data.activeTheme ? (
        <Text font="footnote" foregroundStyle="secondaryLabel">这里用普通外观预览裁切草稿，保存后可在组件预览中查看当前主题。</Text>
      ) : <ThemeTip title={data.activeTheme} />}
    </VStack>
  )
}
