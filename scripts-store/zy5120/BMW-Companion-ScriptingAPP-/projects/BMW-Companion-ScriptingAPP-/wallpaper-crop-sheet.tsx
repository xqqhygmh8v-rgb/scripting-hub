import { GroupTitle, useLook } from "./lab-visual"
// 车图、车标和背景共用一套取景手势。只有按下保存才生成成品，原图不会被反复裁切。
import {
  Button, DragGesture, GeometryReader, HStack, Image, ImageRenderer, MagnifyGesture, ScrollView,
  Slider, Spacer, Text, VStack, ZStack, useRef, useState,
} from "scripting"
import {
  saveVehicleCrop, saveWallpaperCrops, type VehicleAsset, type WallpaperVariant,
} from "./assets"
import {
  CENTER, CROP_RATIO, MAX_ZOOM, cropRect, fitZoom, initialCrop, limitCrop, minZoom, zoomCrop,
  type Crop, type CropTarget,
} from "./crop-geometry"
import {
  CroppedLayer, DashboardPreview, DimPicker, PreviewRow, SizePicker, ThemeTip,
  type Layer, type PreviewData,
} from "./appearance-preview"
import { loadSnapshot } from "./storage"

export type EditRequest = {
  kind: VehicleAsset | "wallpaper"
  vin?: string
  source: UIImage
  url?: string
  reusingSource?: boolean
  saved?: Crop
  backgrounds?: { small: Crop; wide: Crop }
}

// 缩到小于画框时用透明画布，避免裁掉车头、车尾或横版车标。组件不导入这段代码。
async function exportAsset(source: UIImage, kind: VehicleAsset, crop: Crop): Promise<UIImage> {
  if (crop.zoom >= 1) {
    const result = source.croppedTo(cropRect(source, kind, crop))
    if (result) return result
  }
  const width = kind === "logo" ? 192 : 946
  return ImageRenderer.toUIImage(<CroppedLayer source={source} target={kind} crop={crop} width={width} />,
    { opaque: false, scale: 1 })
}

function CropStage({ layer, width, children, onEdit }: {
  layer: Layer
  width: number
  children: import("scripting").VirtualNode
  onEdit: (value: Crop) => void
}) {
  const { source, target, crop } = layer
  const height = width / CROP_RATIO[target]
  const drag = useRef({ x: 0, y: 0 })
  const pinch = useRef(1)
  // 同时捏合和平移时，各手势只累加本次增量，不重放另一手势的旧坐标。
  const current = useRef(crop)
  current.current = crop
  const update = (next: Crop) => {
    current.current = next
    onEdit(next)
  }
  const pan = ({ translation }: { translation: { width: number; height: number } }) => {
    const prev = current.current
    const x = prev.x + (translation.width - drag.current.x) / width
    const y = prev.y + (translation.height - drag.current.y) / height
    drag.current = { x: translation.width, y: translation.height }
    update(limitCrop(source, target, { zoom: prev.zoom, x, y }))
  }
  const magnify = ({ magnification, startAnchor }: { magnification: number; startAnchor: { x: number; y: number } }) => {
    if (!(magnification > 0)) return
    const prev = current.current
    update(zoomCrop(source, target, prev, prev.zoom * magnification / pinch.current, startAnchor))
    pinch.current = magnification
  }
  return (
    <ZStack frame={{ width, height }} contentShape="rect" clipped
      highPriorityGesture={DragGesture({ minDistance: 2 }).onChanged(pan).onEnded(e => {
        pan(e)
        drag.current = { x: 0, y: 0 }
      })}
      simultaneousGesture={typeof MagnifyGesture === "function" ? MagnifyGesture().onChanged(magnify).onEnded(e => {
        magnify(e)
        pinch.current = 1
      }) : undefined}>
      {children}
    </ZStack>
  )
}

export function CropSheet({ request, data, onCancel, onSaved }: {
  request: EditRequest
  data: PreviewData
  onCancel: () => void
  onSaved: (kind: EditRequest["kind"], vin?: string) => void
}) {
  const ui = useLook()
  const { source, kind, vin, saved, backgrounds, reusingSource } = request
  const wall = kind === "wallpaper"
  const [variant, setVariant] = useState<WallpaperVariant>("wide")
  const [previewSize, setPreviewSize] = useState<WallpaperVariant>("wide")
  const target: CropTarget = wall ? variant : kind
  const [crops, setCrops] = useState(() => ({
    small: limitCrop(source, "small", backgrounds?.small ?? CENTER),
    wide: limitCrop(source, "wide", backgrounds?.wide ?? CENTER),
    car: limitCrop(source, "car", saved ?? initialCrop(source, "car")),
    logo: limitCrop(source, "logo", saved ?? initialCrop(source, "logo")),
  }))
  const [dim, setDim] = useState(data.settings.wallpaperDim ?? 0.35)
  const [hideInfo, setHideInfo] = useState(false)
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const [error, setError] = useState("")
  const crop = crops[target]
  const edit = (next: Crop) => setCrops(prev => ({ ...prev, [target]: next }))
  const layer = { source, target, crop }
  const save = async () => {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setError("")
    try {
      if (wall) {
        const small = source.croppedTo(cropRect(source, "small", crops.small))
        const wide = source.croppedTo(cropRect(source, "wide", crops.wide))
        if (!small || !wide) throw new Error("CROP_FAILED")
        saveWallpaperCrops(source, small, wide, { small: crops.small, wide: crops.wide }, dim, reusingSource)
      } else {
        const image = await exportAsset(source, kind, crop)
        if (!image) throw new Error("CROP_FAILED")
        if ((loadSnapshot().vin ?? "").trim().toUpperCase() !== (vin ?? "").trim().toUpperCase()) {
          throw new Error("VEHICLE_CHANGED")
        }
        saveVehicleCrop(kind, vin, source, image, crop, request.url, reusingSource)
      }
    } catch (e) {
      setError(e instanceof Error && e.message === "VEHICLE_CHANGED"
        ? "当前车辆已切换，请取消后重新选择。" : "图片保存失败，请调整取景或换一张图片再试。")
      saving.current = false
      setBusy(false)
      return
    }
    onSaved(kind, vin)
  }
  const title = wall ? "组件背景" : kind === "car" ? "车辆图片" : "品牌标志"
  const maxWidth = target === "logo" ? 196 : target === "small" ? 258 : 382
  return (
    <VStack spacing={0} frame={{ maxWidth: Infinity, maxHeight: Infinity }} presentationBackground={ui.background} tint={ui.accent}
      presentationDetents={["large"]} presentationDragIndicator="visible" interactiveDismissDisabled={busy}>
      <HStack spacing={6} padding={{ horizontal: 14, top: 10, bottom: 6 }} frame={{ maxWidth: 900 }}>
        <Button title="取消" action={onCancel} disabled={busy} frame={{ minWidth: 44, minHeight: 44 }} />
        <Spacer minLength={2} />
        <Text font="headline" lineLimit={1} minScaleFactor={0.72}>{title}</Text>
        <Spacer minLength={2} />
        <Button title={busy ? "保存中" : "保存"} action={() => void save()} fontWeight="semibold"
          disabled={busy} buttonStyle="borderedProminent" />
      </HStack>
      {error ? <Text font="footnote" foregroundStyle={ui.warning}
        padding={{ horizontal: 16, bottom: 8 }}>{error}</Text> : null}
      {/* 标题与主操作保持可见。测量滚动容器外、扣除标题后的可用空间。 */}
      <ZStack frame={{ maxWidth: Infinity, maxHeight: Infinity }}>
        <GeometryReader>
          {({ size }) => {
            if (!(Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 32 && size.height > 0)) {
              return <VStack />
            }
            const split = size.width >= 680
            const pageWidth = Math.min(size.width - 32, split ? 868 : 520)
            const paneWidth = split ? (pageWidth - 20) / 2 : pageWidth
            const compact = paneWidth < 290
            const maxHeight = Math.max(100, size.height * (split ? 0.75 : 0.65))
            const width = Math.min(paneWidth, maxWidth, maxHeight * CROP_RATIO[target])
            const height = width / CROP_RATIO[target]
            const canvas = (
              <VStack spacing={12} frame={{ width: paneWidth }}>
                {wall ? <VStack frame={{ maxWidth: 390 }}>
                  <SizePicker value={variant} onChange={setVariant} />
                </VStack> : null}
                <CropStage key={target} layer={layer} width={width} onEdit={edit}>
                  {wall ? (
                    <DashboardPreview data={data} variant={variant} width={width} layer={layer} dim={dim} hideInfo={hideInfo} />
                  ) : (
                    <ZStack frame={{ width, height }} background={ui.hero}
                      clipShape={ui.insetShape} allowsHitTesting={false}>
                      <CroppedLayer {...layer} width={width} />
                    </ZStack>
                  )}
                </CropStage>
                <Text font="footnote" foregroundStyle={ui.muted} multilineTextAlignment="center">
                  {wall ? "拖动或捏合调整，两种尺寸一起保存。" : "拖动或捏合调整，留白区域导出时透明。"}
                </Text>
              </VStack>
            )
            const controls = (
              <VStack spacing={14} frame={{ width: paneWidth }}>
                <VStack spacing={6} padding={{ horizontal: compact ? 10 : 16, vertical: 12 }}
                  frame={{ maxWidth: Infinity }} background={ui.panel} clipShape={ui.shape}>
                  <HStack spacing={compact ? 5 : 8}>
                    <Image systemName="minus.magnifyingglass" foregroundStyle={ui.muted} />
                    <Slider min={minZoom(source, target)} max={MAX_ZOOM} step={0.01} value={crop.zoom}
                      label={<Text>图片缩放</Text>} labelsHidden
                      onChanged={value => edit(zoomCrop(source, target, crop, value))} />
                    <Image systemName="plus.magnifyingglass" foregroundStyle={ui.muted} />
                    <Text font="footnote" fontWeight="medium" monospacedDigit lineLimit={1}
                      minScaleFactor={0.7} frame={{ width: 48 }}>{`${Math.round(crop.zoom * 100)}%`}</Text>
                  </HStack>
                  <HStack spacing={compact ? 3 : 10} font={compact ? "footnote" : "subheadline"} buttonStyle="borderless" frame={{ minHeight: 44 }}>
                    {wall ? (
                      <Button title={hideInfo ? "显示车况" : "只看背景"} action={() => setHideInfo(value => !value)} />
                    ) : (
                      <Button title="完整显示" action={() => edit({ ...CENTER, zoom: fitZoom(source, target) })} />
                    )}
                    <Spacer minLength={2} />
                    {!wall ? <Button title="填满画框" action={() => edit(CENTER)} /> : null}
                    {!wall ? <Spacer minLength={2} /> : null}
                    <Button title="重置" action={() => edit(initialCrop(source, target))} />
                  </HStack>
                  {wall ? <DimPicker value={dim} onChange={setDim} /> : null}
                </VStack>
                {wall ? <ThemeTip title={data.activeTheme} /> : (
                  <VStack spacing={12} alignment="leading" frame={{ maxWidth: Infinity }}
                    padding={compact ? 10 : 14} background={ui.panel} clipShape={ui.shape}>
                    <GroupTitle title="组件预览" />
                    <PreviewRow data={data} layer={layer} selection={{ value: previewSize, onChange: setPreviewSize }} />
                  </VStack>
                )}
              </VStack>
            )
            return (
              <ScrollView frame={size}>
                <VStack spacing={0} frame={{ maxWidth: Infinity }} padding={{ top: 4, bottom: 28 }} disabled={busy}>
                  {split ? (
                    <HStack alignment="top" spacing={20} frame={{ width: pageWidth }}>
                      {canvas}
                      {controls}
                    </HStack>
                  ) : (
                    <VStack spacing={15} frame={{ width: pageWidth }}>
                      {canvas}
                      {controls}
                    </VStack>
                  )}
                </VStack>
              </ScrollView>
            )
          }}
        </GeometryReader>
      </ZStack>
    </VStack>
  )
}
