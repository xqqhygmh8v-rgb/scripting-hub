// 桌面与 App 内实时预览共用这套车况布局。此模块不启动组件、不刷新车况、不读取车图。
import {
  type CommonViewProps,
  type VirtualNode,
  HStack,
  Image,
  Spacer,
  Text,
  VStack,
  ZStack,
} from "scripting"
import type { CompanionSettings, VehicleSnapshot, WallpaperKind, WidgetAppearance } from "./domain"
import type { WallpaperVariant } from "./assets"
import { widgetUpdateTime, WidgetTimeLabel } from "./widget-time"
import { BrandLogo } from "./brand-logo"
import { vehicleColors } from "./name-color"
import { nameText } from "./name-text"
import { readingText } from "./widget-units"
import { batteryPercentOf, consumptionDisplay, doorWindowStatus, fuelPercentOf, lockInfo, primaryEnergyPercent, displaySafety } from "./formatters"
import { widgetAppearance } from "./storage"
import { isLightGradient } from "./wallpaper"

const ACCENT = "#166DFF"

// 深色背景（图片壁纸 / 深色渐变）下的文字颜色
function whiteText(name: string): any {
  switch (name) {
    case "label": return "#FFFFFF"
    case "secondaryLabel": return "rgba(255,255,255,0.78)"
    case "tertiaryLabel": return "rgba(255,255,255,0.55)"
    case "secondarySystemBackground": return "rgba(0,0,0,0.28)"
    case "tertiarySystemBackground": return "rgba(0,0,0,0.34)"
    default: return name
  }
}

// 浅色渐变背景下的文字颜色（固定深色，不跟随系统深浅色）
function darkText(name: string): any {
  switch (name) {
    case "label": return "#111827"
    case "secondaryLabel": return "rgba(17,24,39,0.62)"
    case "tertiaryLabel": return "rgba(17,24,39,0.45)"
    case "secondarySystemBackground": return "rgba(255,255,255,0.45)"
    case "tertiarySystemBackground": return "rgba(255,255,255,0.55)"
    default: return name
  }
}

interface DashboardOptions {
  settings: CompanionSettings
  kind: WallpaperKind
  appearance: WidgetAppearance
  failed?: boolean
  widgetURL?: string
  widgetBackground?: CommonViewProps["widgetBackground"]
}

// 每个预览都有自己的配色。设置页、裁切页和桌面可独立渲染，不依赖最后一次写入的全局变量。
export function dashboardStyle({
  settings, kind, appearance, failed = false, widgetURL, widgetBackground,
}: DashboardOptions) {
  const lightGradient = kind === "color" && isLightGradient(settings.wallpaperColorTop, settings.wallpaperColorBottom)
  function widgetAccent(): typeof ACCENT {
    return ACCENT
  }

  function stateColors() {
    return { driving: "#0A84FF", locked: "#30D158", unknown: "#8E8E93", unlocked: "#FF453A" }
  }

  function warningColor() {
    return "#FF9F0A"
  }

  function lockTint(info: ReturnType<typeof lockInfo>) {
    const colors = stateColors()
    return info.driving ? colors.driving : info.unknown ? colors.unknown : info.locked ? colors.locked : colors.unlocked
  }

  // 当前组件是否处于深色背景上（决定 MINI 字标是否反白）
  function onDarkSurface(): boolean | "system" {
    if (kind !== "none") return !lightGradient
    return appearance === "system" ? "system" : appearance === "dark"
  }

  function darkColor(name: string): any {
    if (kind === "photo") return whiteText(name)
    if (kind === "color") return lightGradient ? darkText(name) : whiteText(name)
    if (appearance === "system") return name
    if (appearance === "light") return darkText(name)
    switch (name) {
      case "label": return "#FFFFFF"
      case "secondaryLabel": return "rgba(235,235,245,0.6)"
      case "tertiaryLabel": return "rgba(235,235,245,0.3)"
      case "secondarySystemBackground": return "#1C1C1E"
      case "tertiarySystemBackground": return "#2C2C2E"
      default: return name
    }
  }

  function tirePairColor(status?: string): any {
    if (status === "warning") return warningColor()
    if (status === "unknown") return stateColors().unknown
    return darkColor("label")
  }

  return {
    settings, failed, widgetURL, widgetBackground,
    widgetAccent, stateColors, warningColor, lockTint,
    onDarkSurface, darkColor, tirePairColor,
  }
}

type DashboardStyle = ReturnType<typeof dashboardStyle>

interface BoardProps {
  style: DashboardStyle
  snapshot: VehicleSnapshot
  car: UIImage | null
  // 编辑车图时在原本的车图位置呈现裁切草稿，不必在拖动过程中编码或写入新图片。
  carContent?: VirtualNode
  logo?: UIImage | null
  logoContent?: VirtualNode
}

function consumptionText(snapshot: VehicleSnapshot, settings: CompanionSettings): string | undefined {
  // 按设置选择类别：上次行程 / 本月平均（实际数据来自哪个周期就显示哪个，与主程序一致）
  const mode = settings.fuelConsumptionMode ?? "lastTrip"
  const display = consumptionDisplay(snapshot, mode)
  return display?.text
}

// 按车型返回“油量/电量”文本：燃油车→%，纯电车→%，混动车→L/%。
function energySecondaryText(snapshot: VehicleSnapshot): string {
  const e = snapshot.energy
  const liters = e.remainingLiters != null ? `${Math.round(e.remainingLiters)}L` : ""
  const pctValue = e.type === "electric" ? batteryPercentOf(snapshot)
    : e.type === "fuel" ? fuelPercentOf(snapshot)
    : primaryEnergyPercent(snapshot)
  const percent = pctValue != null ? `${Math.round(pctValue)}%` : ""
  switch (e.type) {
    case "electric": return percent || "—"
    case "hybrid": return liters && percent ? `${liters}/${percent}` : liters || percent || "—"
    // 燃油车剩余油量显示百分比（宝马接口升数不一定返回，百分比总能取到），升数仅作兜底
    case "fuel": return percent || liters || "—"
    default: return liters || percent || "—"
  }
}

// 按车型返回能源图标：纯电→闪电，燃油/混动→加油机。
function energyIcon(snapshot: VehicleSnapshot): string {
  return snapshot.energy.type === "electric" ? "bolt.fill" : "fuelpump.fill"
}

// ---------- 通用小部件 ----------

// 车标对齐车型行的中心。小号留 20pt，其余布局为 22pt。
function LogoView({ style, snapshot, logo, logoContent, size }: Pick<BoardProps, "style" | "snapshot" | "logo" | "logoContent"> & { size: number }) {
  if (logoContent) {
    return <ZStack frame={{ width: size, height: size }} clipped>{logoContent}</ZStack>
  }
  return <BrandLogo brand={snapshot.identity.brand} size={size} onDark={style.onDarkSurface()} vin={snapshot.vin} custom={logo} />
}

function CarView({ style, car, carContent, maxHeight = 108 }: Pick<BoardProps, "style" | "car" | "carContent"> & { maxHeight?: number }) {
  return (
    <ZStack frame={{ maxWidth: Infinity, maxHeight }}>
      {carContent ?? (car ? (
        // iOS 会单独给桌面组件着色。仅保留车图的原色和透明通道，背景仍由系统处理。
        <Image image={car} renderingMode="original" widgetAccentedRenderingMode="fullColor"
          resizable scaleToFit frame={{ maxWidth: Infinity, maxHeight }} />
      ) : (
        <Image systemName="car.side.fill" font={46} foregroundStyle={style.widgetAccent()} />
      ))}
    </ZStack>
  )
}

function TirePair({ style, label, tire }: { style: DashboardStyle; label: string; tire?: { pressureBar?: number; status?: string } }) {
  return (
    <HStack spacing={3} frame={{ maxWidth: Infinity, alignment: "leading" }}>
      <Text font={9} foregroundStyle={style.darkColor("secondaryLabel")}>{label}</Text>
      <Spacer minLength={0} />
      {readingText({field:"tire0", value:tire?.pressureBar != null && Number.isFinite(tire.pressureBar) && tire.pressureBar>=0 ? tire.pressureBar.toFixed(1) : "—",
        font:10,fontWeight:"semibold",lineLimit:1,foregroundStyle:style.tirePairColor(tire?.status)})}
    </HStack>
  )
}

// ---------- 小号 ----------

export function SmallWidget({ style, snapshot, car, carContent, logo, logoContent }: BoardProps) {
  const info = lockInfo(snapshot)
  // 与中/大号保持一致：优先用显示名称（自定义名称已由 loadWidgetSnapshot 覆盖到 displayName）
  const model = snapshot.identity.displayName
  const rangeText = snapshot.energy.rangeKm != null ? `${snapshot.energy.rangeKm}km` : "—km"
  const fuelText = energySecondaryText(snapshot)
  return (
    <VStack
      alignment="leading"
      spacing={6}
      padding={10}
      frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }}
      widgetURL={style.widgetURL}
      widgetBackground={style.widgetBackground}
      foregroundStyle={style.darkColor("label")}
    >
      {/* 右上角保留品牌标志，行驶时下方不再重复显示汽车图标。 */}
      <HStack spacing={4}>
        {nameText({ value: model, paint: vehicleColors(style.settings, snapshot.vin),
          font: "title3", fontWeight: "bold", lineLimit: 1, minScaleFactor: 0.5 })}
        <Spacer minLength={0} />
        <LogoView size={20} style={style} snapshot={snapshot} logo={logo} logoContent={logoContent} />
      </HStack>
      <HStack alignment="top" spacing={2}>
        <HStack spacing={4}>
          <Image systemName={energyIcon(snapshot)} font={9} foregroundStyle={style.widgetAccent()} />
          <Text font="caption" foregroundStyle={style.darkColor("secondaryLabel")} lineLimit={1} minScaleFactor={0.7}>
            {`${rangeText}/${fuelText}`}
          </Text>
        </HStack>
        <Spacer minLength={0} />
        {!info.driving ? (
          <ZStack frame={{ width: 20, height: 16 }}>
            <Image systemName={info.locked ? "lock.shield.fill" : "xmark.shield.fill"}
              font={12} frame={{ width: 16, height: 16 }}
              foregroundStyle={style.lockTint(info) as any}
              background="clear" clipShape="circle" accessibilityLabel={info.text} />
          </ZStack>
        ) : null}
      </HStack>
      <Spacer minLength={0} />
      <CarView style={style} car={car} carContent={carContent} />
      <HStack spacing={3}>
        <Spacer minLength={0} />
        <WidgetTimeLabel time={widgetUpdateTime(snapshot)} size={9} color={style.darkColor("secondaryLabel")} />
      </HStack>
    </VStack>
  )
}

// ---------- 中号 ----------

// 车况行：图标靠左、数值靠右（无文字标签，图标即可示意）
function StatCard({ style, icon, value, tone }: { style: DashboardStyle; icon: string; value: string; tone?: string }) {
  return (
    <HStack spacing={3} frame={{ maxWidth: Infinity, alignment: "leading" }}>
      <Image systemName={icon} font={9} foregroundStyle={style.widgetAccent()} frame={{ width: 13 }} />
      <Spacer minLength={0} />
      {readingText({field:icon==="flame.fill"?"cons":undefined,value,font:10,fontWeight:"semibold",lineLimit:1,minScaleFactor:.6,foregroundStyle:style.darkColor(tone ?? "label")})}
    </HStack>
  )
}

// 状态胶囊：绿=正常 / 橙=异常
function StatusPill({ style, safe, text }: { style: DashboardStyle; safe: boolean; text: string }) {
  const color = safe ? style.stateColors().locked : style.warningColor()
  const icon = safe ? "checkmark.shield.fill" : "exclamationmark.triangle.fill"
  return (
    <HStack spacing={3} padding={{ horizontal: 7, vertical: 3 }} background={`${color}1A` as any} clipShape={{ type: "capsule", style: "continuous" }}>
      <Image systemName={icon} font={9} foregroundStyle={color as any} />
      <Text font={9} fontWeight="semibold" foregroundStyle={color as any} lineLimit={1} minScaleFactor={0.72}>{text.length > 12 && text.includes("车门") && text.includes("车窗") ? "车门和车窗未关闭" : text}</Text>
    </HStack>
  )
}

// 中号与大号上半部分共用。
export function StatusBoard({ style, snapshot, car, carContent, logo, logoContent, privacy, height, stretch = false }: BoardProps & {
  privacy: boolean
  // 固定整体高度（大号用：与中号可用高度一致）
  height?: number
  // 不固定高度但需要撑满可用空间（中号用）
  stretch?: boolean
}) {
  const { settings, failed } = style
  const dw = doorWindowStatus(snapshot)
  const consumption = consumptionText(snapshot, settings)
  const safety = displaySafety(snapshot, settings.refreshIntervalMinutes ?? 30, failed)
  const expand = height != null || stretch
  const heightLimit = expand ? { maxHeight: Infinity } : {}
  return (
    <VStack
      spacing={3}
      frame={height != null
        ? { maxWidth: Infinity, minHeight: height, maxHeight: height, alignment: "topLeading" }
        : { maxWidth: Infinity, alignment: "topLeading" }}
    >
      {/* 头部：车型 + 车牌 + logo（整行） */}
      <HStack spacing={6} frame={{ maxWidth: Infinity, alignment: "leading" }}>
        {nameText({ value: snapshot.identity.displayName, paint: vehicleColors(settings, snapshot.vin),
          font: "title3", fontWeight: "bold", lineLimit: 1, minScaleFactor: 0.6 })}
        <Spacer minLength={0} />
        {settings.showPlate !== false && (snapshot.identity.plate || snapshot.identity.plateMasked) ? (
          <Text font={8} foregroundStyle={style.darkColor("secondaryLabel")} lineLimit={1} minScaleFactor={0.6}
            padding={0}
            background="clear"
            clipShape={{ type: "rect", cornerRadius: 4 }}>{snapshot.identity.plate ?? snapshot.identity.plateMasked ?? ""}</Text>
        ) : null}
        <LogoView size={22} style={style} snapshot={snapshot} logo={logo} logoContent={logoContent} />
      </HStack>

      {/* 主体：左信息 + 右车图 */}
      <HStack spacing={12} frame={{ maxWidth: Infinity, alignment: "leading", ...heightLimit }}>
        {/* 左列：车况 + 胎压 + 定位 + 刷新时间 */}
        <VStack alignment="leading" spacing={6} frame={{ minWidth: 138, maxWidth: 138, alignment: "topLeading", ...heightLimit }}>
          {/* 总里程 | 油耗 */}
          <HStack spacing={8} frame={{ maxWidth: Infinity, alignment: "leading" }}>
            <StatCard style={style} icon="gauge.with.dots.needle.67percent" value={snapshot.mileageKm != null ? `${snapshot.mileageKm.toLocaleString()}㎞` : "—"} />
            {consumption != null ? <StatCard style={style} icon="flame.fill" value={consumption} /> : null}
          </HStack>
          {/* 续航和油量或电量 */}
          <HStack spacing={8} frame={{ maxWidth: Infinity, alignment: "leading" }}>
            <StatCard style={style} icon="map" value={snapshot.energy.rangeKm != null ? `${snapshot.energy.rangeKm}㎞` : "—㎞"} />
            <StatCard style={style} icon={energyIcon(snapshot)} value={energySecondaryText(snapshot)} />
          </HStack>
          {/* 第三、四行：胎压 2×2（左上=左前 / 右上=右前 / 左下=左后 / 右下=右后） */}
          {snapshot.tires ? (
            <HStack spacing={8} frame={{ maxWidth: Infinity, alignment: "leading" }}>
              <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity, alignment: "leading" }}>
                <TirePair style={style} label="左前" tire={snapshot.tires?.frontLeft} />
                <TirePair style={style} label="左后" tire={snapshot.tires?.rearLeft} />
              </VStack>
              <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity, alignment: "leading" }}>
                <TirePair style={style} label="右前" tire={snapshot.tires?.frontRight} />
                <TirePair style={style} label="右后" tire={snapshot.tires?.rearRight} />
              </VStack>
            </HStack>
          ) : (settings.noTiresLine1 || settings.noTiresLine2) ? (
            <VStack alignment="leading" spacing={2}>
              {settings.noTiresLine1 ? <Text font={9} foregroundStyle={style.darkColor("secondaryLabel")} lineLimit={1}>{settings.noTiresLine1}</Text> : null}
              {settings.noTiresLine2 ? <Text font={9} foregroundStyle={style.darkColor("secondaryLabel")} lineLimit={1}>{settings.noTiresLine2}</Text> : null}
            </VStack>
          ) : null}
          {/* 第五行：定位 */}
          <HStack spacing={3} frame={{ maxWidth: Infinity, alignment: "leading" }}>
            <Image systemName="location.fill" font={9} foregroundStyle={style.darkColor("secondaryLabel")} />
            <Text font={9} foregroundStyle={style.darkColor("secondaryLabel")} lineLimit={2} frame={{ maxWidth: Infinity, minHeight: 22, maxHeight: 22, alignment: "leading" }}>{privacy ? "位置已隐藏" : (snapshot.location?.address ?? "位置不可用")}</Text>
          </HStack>
          {/* 弹性空隙：可扩展时把最后一行压到底部 */}
          {expand ? <Spacer minLength={0} /> : null}
          {/* 第六行：刷新时间 + 锁车状态 */}
          <HStack spacing={3} frame={{ maxWidth: Infinity, alignment: "leading" }}>
            <Image systemName="clock.fill" font={9} foregroundStyle={style.darkColor("secondaryLabel")} />
            <WidgetTimeLabel time={widgetUpdateTime(snapshot)} size={9} color={style.darkColor("secondaryLabel")} />
            <Spacer minLength={0} />
            <LockBadge style={style} snapshot={snapshot} pending={safety.pending || failed} />
          </HStack>
        </VStack>

        {/* 右列：车况水印在车图后方，不挤占底部提示。 */}
        <ZStack frame={{ maxWidth: Infinity, ...heightLimit }} padding={{ leading: 5 }}>
          {safety.safe ? (
            <Text
              font={24}
              fontWeight="bold"
              lineLimit={2}
              frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }}
            >
              {"ALL\nGOOD"}
            </Text>
          ) : null}
          <VStack alignment="center" spacing={0} frame={{ maxWidth: Infinity, maxHeight: Infinity }} padding={{ top: 4 }}>
            <CarView style={style} car={car} carContent={carContent} maxHeight={76} />
          </VStack>
          <HStack frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "bottom" }}>
            <Spacer minLength={0} />
            <StatusPill style={style} safe={dw.safe && !failed} text={failed ? "刷新失败" : dw.text} />
          </HStack>
        </ZStack>
      </HStack>
    </VStack>
  )
}

export function MediumWidget({ style, snapshot, car, carContent, logo, logoContent, privacy, infoHeight }: BoardProps & {
  privacy: boolean
  infoHeight: number
}) {
  return (
    <VStack
      spacing={0}
      padding={10}
      frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "topLeading" }}
      widgetURL={style.widgetURL}
      widgetBackground={style.widgetBackground}
      foregroundStyle={style.darkColor("label")}
    >
      <StatusBoard style={style} snapshot={snapshot} car={car} carContent={carContent} logo={logo} logoContent={logoContent} privacy={privacy} height={infoHeight} />
    </VStack>
  )
}

function LockBadge({ style, snapshot, pending }: { style: DashboardStyle; snapshot: VehicleSnapshot; pending?: boolean }) {
  if (pending) return <Text font={9} foregroundStyle={style.darkColor("secondaryLabel")}>{style.failed ? "刷新失败" : "待更新"}</Text>
  const info = lockInfo(snapshot)
  const color = style.lockTint(info)
  const icon = info.driving ? "car.fill" : info.locked ? "lock.shield.fill" : "xmark.shield.fill"
  return (
    <HStack spacing={3} padding={{ horizontal: 7, vertical: 3 }} background={`${color}1A` as any} clipShape={{ type: "capsule", style: "continuous" }}>
      <Image systemName={icon} font={9} foregroundStyle={color as any} />
      <Text font={9} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={color as any}>
        {info.text}
      </Text>
    </HStack>
  )
}

// 先按桌面组件的逻辑宽度布局，再整体等比缩放。避免窄屏的列表内边距挤压车图和车况文字。
export function WidgetForeground({ variant, width, height, snapshot, car, carContent, logo, logoContent, kind, settings }: {
  variant: WallpaperVariant
  width: number
  height: number
  snapshot: VehicleSnapshot
  car: UIImage | null
  carContent?: VirtualNode
  logo?: UIImage | null
  logoContent?: VirtualNode
  kind: WallpaperKind
  settings: CompanionSettings
}) {
  // GeometryReader 首次布局可能尚未取得尺寸，避免向原生视图传入无效的缩放比例。
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  const style = dashboardStyle({ settings, kind, appearance: widgetAppearance(settings) })
  const boardWidth = variant === "small" ? 158 : 338
  const scale = width / boardWidth
  const boardHeight = height / scale
  return (
    <ZStack frame={{ width, height }} clipped allowsHitTesting={false}>
      <ZStack frame={{ width: boardWidth, height: boardHeight }} scaleEffect={scale}>
        {variant === "small" ? (
          <SmallWidget style={style} snapshot={snapshot} car={car} carContent={carContent} logo={logo} logoContent={logoContent} />
        ) : (
          <MediumWidget style={style} snapshot={snapshot} car={car} carContent={carContent} logo={logo} logoContent={logoContent}
            privacy={settings.privacyMode} infoHeight={Math.max(104, boardHeight - 20)} />
        )}
      </ZStack>
    </ZStack>
  )
}
