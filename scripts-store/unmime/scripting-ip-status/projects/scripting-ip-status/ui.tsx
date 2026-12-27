// 共享 UI：清爽卡片风（与额度脚本一致），widget 与详情页共用。
import { Button, HStack, Image, ProgressView, Rectangle, Spacer, Text, VStack, ZStack } from "scripting"
// MapSnapshotter/MapSearch 是自动注入的全局 API，从 "scripting" import 会拿到 undefined（真机实锤）
declare const MapSnapshotter: any
declare const MapSearch: any
import type { DynamicShapeStyle, Font } from "scripting"
import { CATEGORY_COLOR, CATEGORY_LABEL, SCRIPT_VERSION, badgeParts, displayOwner, formatTime, fraudColor, ispZh, tagColor, mainScore, mapRegion, mapTileGrid, mapTilePlacement, mapTileUrl, refreshStatusText, sleep, stackLabel, statusTimeText, displayIp } from "./data"
import type { IpStatus, RefreshState } from "./data"

export const C = {
  page: { light: "#F6F7FB", dark: "#0B1120" } as DynamicShapeStyle,
  // 桌面小组件背景必须与系统容器底色一致（浅色纯白 / 深色纯黑，
  // 即 iOS systemBackground）：系统给内容留了边距，边距区是容器底色，
  // 内容区若再刷一层浅灰（C.page）就会大框包小框、明显色差
  //（2026-12-23 真机实锤）。详情页仍用 page/card 卡片风，不受影响。
  widget: { light: "#FFFFFF", dark: "#000000" } as DynamicShapeStyle,
  card: { light: "#FFFFFF", dark: "#141B2E" } as DynamicShapeStyle,
  text: { light: "#0F172A", dark: "#F8FAFC" } as DynamicShapeStyle,
  // 小字专用纯黑/纯白（用户要求小字黑色、对比拉满，不用浅灰）
  ink: { light: "#000000", dark: "#FFFFFF" } as DynamicShapeStyle,
  subtext: { light: "#64748B", dark: "#A8B3C7" } as DynamicShapeStyle,
  faint: { light: "#94A3B8", dark: "#64748B" } as DynamicShapeStyle,
  track: { light: "#E6E9F2", dark: "#26304A" } as DynamicShapeStyle,
  accent: "#0EA5E9",
}

// 注意：f() 把数字映射到语义字号档位（23→title2、26→title、30→largeTitle），
// 档内改数字不生效。IP 大字改用官方数字 font（系统字号直给）+ condensed
// 字宽 + allowsTightening，才能真放大且长地址靠 minScaleFactor 完整不截断。
export function f(size: number): Font {
  if (size >= 30) return "largeTitle"
  if (size >= 26) return "title"
  if (size >= 21) return "title2"
  if (size >= 19) return "title3"
  if (size >= 16) return "body"
  if (size >= 14) return "subheadline"
  if (size >= 13) return "footnote"
  if (size >= 12) return "caption"
  return "caption2"
}

export type WidgetSize = "small" | "medium" | "large"

/**
 * 桌面与详情页预览共用的唯一布局参数（2026-12-23 统一，杜绝两套参数）：
 * 同尺寸、同 Shell padding、同字号间距，预览看到什么样桌面就是什么样。
 * 边距取预览观感（小 10 / 中 12 / 大 14）；桌面曾压到 padding=2 +
 * ignoresSafeArea 吃掉系统边距，内容贴边太满，用户要求收紧回预览边距。
 */
export const WIDGET_LAYOUT = {
  small: { width: 158, height: 158, padding: 10 },
  medium: { width: 338, height: 158, padding: 14 },
  large: { width: 338, height: 354, padding: 18 },
} as const

/**
 * 桌面与预览共用外壳：padding/间距只从 WIDGET_LAYOUT 取。
 * 两处唯一差别是宿主必需的表面处理——桌面用官方 widgetBackground
 * （与系统容器底色一致的白/黑，避免白框包灰框色差）+ ignoresSafeArea
 *（让 padding 成为真实内边距，与预览一致；不加则系统边距再叠一层，
 * 桌面内边距比预览大一圈，又成两个模样）；预览是详情页里的固定尺寸
 * 卡片。widgetBackground 在透明/模糊/锁屏/染色模式自动不渲染。
 */
/**
 * 右侧地图点缀背景（2026-12-25 用户要求 + 参考图）：Apple 地图快照
 * （MapSnapshotter，浅色街道图 + 城市名 + 红色定位针），只占右半边、
 * 左缘渐变蒙版淡入。快照由调用方异步生成后传入（桌面 widget 入口 /
 * 详情页预览各生成一次，同一套参数）；生成失败/超时回退灰阶地图瓦片（不要卫星图），
 * 无坐标不渲染。桌面与预览共用同一层，预览所见即桌面所得。
 */
export type MapImage = { light: any; dark: any }

/** IP 城市中心点：用 MapSearch 按城市名查中心坐标（缓存），
 *  地图以城市中心为中心，城市地名落在地图中央（用户要求）。
 *  查不到/失败回退 IP 坐标本身。 */
async function cityCenter(data: IpStatus): Promise<{ latitude: number; longitude: number } | null> {
  const fallback =
    data.latitude != null && data.longitude != null ? { latitude: data.latitude, longitude: data.longitude } : null
  const city = (data.city || "").trim()
  if (!city || typeof MapSearch?.locate !== "function") return fallback
  const key = `ip-status-city-center:${data.country}|${city}`
  const cached = Storage.get<{ latitude: number; longitude: number }>(key)
  if (cached && typeof cached.latitude === "number") return cached
  try {
    const query = [city, data.region, data.country].filter(Boolean).join(", ")
    const items: any[] =
      (await Promise.race([
        MapSearch.locate({
          query,
          region: fallback ? { center: fallback, span: { latitudeDelta: 2, longitudeDelta: 2 } } : undefined,
          resultTypes: ["address"],
        }),
        sleep(3000).then(() => [] as any[]),
      ])) ?? []
    for (const item of items ?? []) {
      const c = item?.coordinate
      if (!c || typeof c.latitude !== "number" || typeof c.longitude !== "number") continue
      if (fallback && (Math.abs(c.latitude - fallback.latitude) > 2 || Math.abs(c.longitude - fallback.longitude) > 2)) continue
      const center = { latitude: c.latitude, longitude: c.longitude }
      Storage.set(key, center)
      return center
    }
  } catch (_) {
    // 查不到就用 IP 坐标，不报错
  }
  return fallback
}

export async function takeMapSnapshot(data: IpStatus | null, size: WidgetSize): Promise<MapImage | null> {
  if (!data || typeof MapSnapshotter?.take !== "function") return null
  const layout = WIDGET_LAYOUT[size]
  const mapWidth = Math.round(layout.width * 0.62)
  // 图钉直接钉 IP 坐标（MapSearch 查城市中心会飘到黄埔等区，2026-12-25 真机实锤）
  const center = data.latitude != null && data.longitude != null ? { latitude: data.latitude, longitude: data.longitude } : null
  const region = center ? mapRegion(center.latitude, center.longitude, mapWidth / layout.height, size === "small" ? 0.75 : size === "medium" ? 0.65 : 0.6) : null
  if (!region) return null
  const take = async (appearance: "light" | "dark", plain: boolean) => {
    const snap: any = await MapSnapshotter.take(
      plain
        ? { region, size: { width: mapWidth, height: layout.height }, appearance }
        : {
            region,
            size: { width: mapWidth, height: layout.height },
            appearance,
            mapStyle: { style: "standard", pointsOfInterest: "excludingAll" },
          }
    )
    return snap.image
  }
  try {
    // 顺序生成（并行两张 MapKit 快照真机易失败）；带定位针失败就用最简参数重试
    const run = (async () => {
      let light: any
      let dark: any
      try {
        light = await take("light", false)
        dark = await take("dark", false)
      } catch (_) {
        light = await take("light", true)
        dark = await take("dark", true)
      }
      return { light, dark }
    })()
    const timeout = sleep(8000).then(() => null)
    const result = await Promise.race([run, timeout])
    if (!result) {
      Storage.set("ip-status-map-error", "地图快照超时（8 秒）")
      return null
    }
    Storage.remove("ip-status-map-error")
    return result
  } catch (e: any) {
    Storage.set("ip-status-map-error", `地图快照失败：${e?.message ?? String(e)}`)
    return null
  }
}

function MapBackdrop(props: { size: WidgetSize; data?: IpStatus | null; mapImage?: MapImage | null }) {
  const layout = WIDGET_LAYOUT[props.size]
  const tiles = props.data ? mapTileUrl(props.data.latitude, props.data.longitude) : null
  if (!tiles && !props.mapImage) return null
  const mapWidth = Math.round(layout.width * 0.62)
  // 多段渐变蒙版：左缘从全透明平滑淡入到全显，避免生硬分界
  const mask = (
    <Rectangle
      fill={{
        colors: [
          "rgba(255,255,255,0)",
          "rgba(255,255,255,0.18)",
          "rgba(255,255,255,0.4)",
          "rgba(255,255,255,0.65)",
          "rgba(255,255,255,0.88)",
          "rgba(255,255,255,1)",
          "rgba(255,255,255,1)",
        ],
        startPoint: "leading",
        endPoint: "trailing",
      }}
      frame={{ width: mapWidth, height: layout.height }}
    />
  )
  return (
    <HStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "trailing" }} allowsHitTesting={false}>
      <Spacer />
      {props.mapImage ? (
        <Image
          image={props.mapImage}
          resizable
          scaleToFill
          frame={{ width: mapWidth, height: layout.height }}
          mask={mask}
          opacity={0.82}
          accessibilityHidden
        />
      ) : tiles ? (
        (() => {
          // 瓦片放大偏移：坐标点落在地图区右侧中心偏上（城市名可见）
          const place = mapTilePlacement(props.data?.latitude, props.data?.longitude, 12) ?? { fracX: 0.5, fracY: 0.5 }
          const grid = mapTileGrid(props.data?.latitude, props.data?.longitude, 12)
          const tileSize = Math.min(Math.max(mapWidth, layout.height) * 1.5, 300)
          const cx = mapWidth * (props.size === "large" ? 0.5 : 0.62) - place.fracX * tileSize + tileSize / 2
          const cy = layout.height * 0.42 - place.fracY * tileSize + tileSize / 2
          const layer = (url: { light: string; dark: string }, dx: number, dy: number, key: string) => (
            <Image
              key={key}
              imageUrl={url}
              resizable
              scaleToFill
              interpolation="high"
              frame={{ width: tileSize, height: tileSize }}
              position={{ x: cx + dx * tileSize, y: cy + dy * tileSize }}
              opacity={1}
              accessibilityHidden
            />
          )
          return (
            <ZStack
              alignment="topLeading"
              frame={{ width: mapWidth, height: layout.height, alignment: "topLeading" }}
              mask={mask}
            >
              {grid.map((g) => layer(g.base, g.dx, g.dy, `b${g.dx},${g.dy}`))}
              {grid.map((g) => layer(g.overlay, g.dx, g.dy, `o${g.dx},${g.dy}`))}
            </ZStack>
          )
        })()
      ) : null}
    </HStack>
  )
}

export function WidgetShell(props: { size: WidgetSize; surface: "widget" | "preview"; data?: IpStatus | null; mapImage?: MapImage | null; children?: any }) {
  const layout = WIDGET_LAYOUT[props.size]
  if (props.surface === "preview") {
    return (
      <ZStack
        alignment="topLeading"
        frame={{ width: layout.width, height: layout.height, alignment: "topLeading" }}
        background={{ style: C.card, shape: { type: "rect", cornerRadius: 24 } }}
        clipShape={{ type: "rect", cornerRadius: 24 }}
      >
          <MapBackdrop size={props.size} data={props.data} mapImage={props.mapImage} />
        <VStack
          alignment="leading"
          spacing={6}
          padding={layout.padding}
          frame={{ width: layout.width, height: layout.height, alignment: "topLeading" }}
        >
          {props.children}
        </VStack>
      </ZStack>
    )
  }
  return (
    <ZStack
      alignment="topLeading"
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      ignoresSafeArea
      widgetBackground={C.widget}
    >
        <MapBackdrop size={props.size} data={props.data} mapImage={props.mapImage} />
      <VStack
        alignment="leading"
        spacing={6}
        padding={layout.padding}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      >
        {props.children}
      </VStack>
    </ZStack>
  )
}

/** 徽章：类型与厂商两个独立胶囊、不同颜色（用户 2026-12-23 要求）：
 * 类型胶囊按类别上色（家宽绿/商业蓝/机房橙/VPN 紫/代理黄/Tor 红），
 * 厂商胶囊深灰蓝（如 DMIT）；手机数据只显运营商一个胶囊；
 * 归属未知只显类型。长厂商名自适应缩字号不截断、不挤刷新按钮。 */
export function CategoryBadge(props: { data: IpStatus; size?: number }) {
  const parts = badgeParts(props.data)
  const size = props.size ?? 13
  // layoutPriority 保徽章不被挤压，长厂商名靠 minScaleFactor 缩字号，
  // 永不省略号。
  const capsule = (text: string, color: string) => (
    <HStack
      spacing={0}
      padding={{ horizontal: 9, vertical: 0 }}
      frame={{ height: 22 }}
      layoutPriority={1}
      background={{ style: color, shape: { type: "rect", cornerRadius: 999 } }}
    >
      <Text font={12} bold foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.6} allowsTightening layoutPriority={1}>
        {text}
      </Text>
    </HStack>
  )
  return (
    <HStack spacing={5} alignment="center" layoutPriority={1}>
      {capsule(parts.type, CATEGORY_COLOR[props.data.category])}
      {parts.owner ? capsule(parts.owner, "#334155") : null}
    </HStack>
  )
}

export function TagChip(props: { text: string; color?: string; key?: string }) {
  return (
    <HStack
      spacing={0}
      padding={{ horizontal: 9, vertical: 0 }}
      frame={{ height: 22 }}
      background={{ style: props.color ?? "#334155", shape: { type: "rect", cornerRadius: 999 } }}
    >
      <Text font={12} bold foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.7} allowsTightening>
        {props.text}
      </Text>
    </HStack>
  )
}

/** 药丸：与顶部徽章同一套胶囊样式。 */
export function Pill(props: { text: string; color: string; size?: number }) {
  return (
    <HStack
      spacing={0}
      padding={{ horizontal: 9, vertical: 0 }}
      frame={{ height: 22 }}
      layoutPriority={1}
      background={{ style: props.color, shape: { type: "rect", cornerRadius: 999 } }}
    >
      <Text font={12} bold foregroundStyle="#FFFFFF" lineLimit={1} layoutPriority={1} monospacedDigit>
        {props.text}
      </Text>
    </HStack>
  )
}

/** 时间 + 双栈药丸：颜色与顶部徽章反着来——时间同厂商色（深灰蓝），
 *  双栈同类型色（如机房橙）。 */
export function StatusPills(props: { data: IpStatus; size?: number }) {
  const data = props.data
  const time = data.source === "cache" ? `缓存 ${formatTime(data.checkedAt)}` : formatTime(data.checkedAt)
  return (
    <HStack spacing={5} alignment="center">
      <Pill text={time} color="#0F172A" size={props.size} />
      <Pill text={stackLabel(data)} color="#334155" size={props.size} />
    </HStack>
  )
}

/** 详情页预览用刷新按钮（action 版）；桌面 intent 版直写在 widget.tsx。 */
export function RefreshButton(props: { onRefresh?: () => void; refreshState?: RefreshState }) {
  const phase = props.refreshState?.phase ?? "idle"
  if (phase === "refreshing") {
    return <ProgressView progressViewStyle="circular" padding={{ horizontal: 4, vertical: 2 }} />
  }
  const label =
    phase === "success"
      ? { title: "已更新", systemImage: "checkmark.circle.fill" }
      : phase === "failed"
        ? { title: "失败", systemImage: "exclamationmark.triangle.fill" }
        : { title: "刷新", systemImage: "arrow.clockwise" }
  return (
    <HStack labelStyle="iconOnly">
      <Button
        title={label.title}
        systemImage={label.systemImage}
        action={props.onRefresh}
        buttonStyle="plain"
        controlSize="small"
        font={f(15)}
        frame={{ width: 22, height: 22 }}
      />
    </HStack>
  )
}

export function locationText(data: IpStatus): string {
  const parts = [data.country, data.region, data.city].filter((p, i, arr) => p && arr.indexOf(p) === i)
  return parts.join(" · ") || "位置未知"
}

export function Header(props: {
  data: IpStatus | null
  showRefresh?: boolean
  showVersion?: boolean
  onRefresh?: () => void
  refreshState?: RefreshState
  refreshButton?: any
}) {
  const feedback = props.refreshState ? refreshStatusText(props.refreshState) : ""
  const status =
    feedback ||
    (props.data
      ? statusTimeText(props.data)
      : "暂无数据")
  return (
    <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "center" }}>
      <VStack alignment="leading" spacing={0}>
        <Text font={f(15)} bold foregroundStyle={C.text} lineLimit={1}>
          IP 状态
        </Text>
        <Text font={f(11)} foregroundStyle={C.ink} lineLimit={1}>
          {props.showVersion ? `当前出口节点 · v${SCRIPT_VERSION}` : "当前出口节点"}
        </Text>
      </VStack>
      <Spacer />
      <Text font={f(11)} foregroundStyle={C.ink} lineLimit={1} minScaleFactor={0.7}>
        {status}
      </Text>
      {props.showRefresh === false
        ? null
        : props.refreshButton ?? <RefreshButton onRefresh={props.onRefresh} refreshState={props.refreshState} />}
    </HStack>
  )
}

export function EmptyState(props: { refreshState?: RefreshState; refreshButton?: any; onRefresh?: () => void }) {
  return (
    <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <Header data={null} refreshState={props.refreshState} refreshButton={props.refreshButton} onRefresh={props.onRefresh} />
      <Spacer />
      <Text font={f(14)} bold foregroundStyle={C.text} lineLimit={1}>
        还没检测到出口 IP
      </Text>
      <Text font={f(12)} foregroundStyle={C.subtext} lineLimit={2}>
        点刷新重试
      </Text>
      <Spacer />
    </VStack>
  )
}

/** 主分数：只显示 IPPure 风险分数字；IPPure 无分（仅 IPv6/失败）显示 —，
 * 不拿综合质量分冒充（口径方向都不同，满分更误导）。综合分在详情次要展示。 */
export function QualityRow(props: { data: IpStatus; width: number; compact?: boolean }) {
  const score = mainScore(props.data)
  return (
    <Text font={props.compact ? 36 : 42} fontWeight="black" foregroundStyle={fraudColor(score)} lineLimit={1} monospacedDigit>
      {score === null ? "—" : score}
    </Text>
  )
}


/** IP 大字行：桌面小组件传入 ipButton 时整行可点切换部分隐藏，详情预览只显示。 */
function IpLine(props: { ip: string; masked?: boolean; fontSize: number; ipButton?: (node: any) => any }) {
  const text = (
    <Text font={props.fontSize} fontWidth="compressed" allowsTightening fontWeight="black" foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.5}>
      {displayIp(props.ip, !!props.masked)}
    </Text>
  )
  return props.ipButton ? props.ipButton(text) : text
}

/**
 * 小号：徽章行 / IP 大字加粗 / 分数纯数字 / 位置·运营商 / 底部单行，
 * 内容放大填满（2026-12-23 真机：空白太多、小字浅灰看不清、
 * 底部两段 HStack 互相挤压出省略号，版本号被截断）。
 * 底部改单行合并文本 + minScaleFactor 自适应缩放，永不省略号截断；
 * 小字放大并改纯黑（深色纯白）。
 */
export function SmallIp(props: { data: IpStatus; width: number; refreshState?: RefreshState; refreshButton?: any; onRefresh?: () => void; masked?: boolean; ipButton?: (node: any) => any }) {
  const data = props.data
  const score = mainScore(data)
  const color = fraudColor(score)
  const ipFont = data.ip.length <= 15 ? 36 : data.ip.length <= 24 ? 25 : 20
  const loc = locationText(data)
  // 徽章已带归属/运营商时位置行不再重复拼运营商
  const orgFull = displayOwner(data) || data.category === "mobile" ? "" : ispZh(data.isp) || data.asn
  const org = loc.length + orgFull.length > 15 ? "" : orgFull
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <HStack spacing={4} frame={{ maxWidth: "infinity", alignment: "center" }}>
        <CategoryBadge data={data} size={13} />
        <Spacer />
        {props.refreshButton ?? <RefreshButton onRefresh={props.onRefresh} refreshState={props.refreshState} />}
      </HStack>
      <Spacer />
      <IpLine ip={data.ip} masked={props.masked} fontSize={ipFont} ipButton={props.ipButton} />
      <Text font={34} fontWeight="black" foregroundStyle={color} lineLimit={1} monospacedDigit>
        {score === null ? "—" : score}
      </Text>
      <Spacer />
      <Text font={12} fontWeight="medium" foregroundStyle={C.subtext} lineLimit={1} minScaleFactor={0.6} allowsTightening>
        {loc}{org ? ` · ${org}` : ""}
      </Text>
      <StatusPills data={data} size={13} />
    </VStack>
  )
}

/** 中/大号顶行：双胶囊徽章 + 检测状态 + 小刷新图标（与小号同一套语言，
 * 不再用标题块占地方）。 */
function TopRow(props: { data: IpStatus; badgeSize: number; vendorColo?: boolean; refreshState?: RefreshState; refreshButton?: any; onRefresh?: () => void }) {
  const data = props.data
  const feedback = props.refreshState ? refreshStatusText(props.refreshState) : ""
  const status = feedback
  return (
    <HStack spacing={6} frame={{ maxWidth: "infinity", alignment: "center" }}>
      {props.vendorColo ? (
        <HStack spacing={5} alignment="center" layoutPriority={1}>
          <TagChip text={ispZh(data.isp) || displayOwner(data) || CATEGORY_LABEL[data.category]} color="#334155" />
          {displayOwner(data) && displayOwner(data) !== ispZh(data.isp) ? <TagChip text={displayOwner(data)} color="#0F172A" /> : null}
        </HStack>
      ) : (
        <CategoryBadge data={data} size={props.badgeSize} />
      )}
      <Spacer />
      {status ? (
        <Text font={13} fontWeight="medium" foregroundStyle={C.ink} lineLimit={1} minScaleFactor={0.7} monospacedDigit>
          {status}
        </Text>
      ) : null}
      {props.refreshButton ?? <RefreshButton onRefresh={props.onRefresh} refreshState={props.refreshState} />}
    </HStack>
  )
}

/** ASN 只取编号（如 AS906），全称在大号明细行里。 */
function asnNumber(data: IpStatus): string {
  const m = (data.asn || "").match(/AS\d+/i)
  return m ? m[0].toUpperCase() : ""
}

/**
 * 中号（338×158，内容 314×134）：横向利用宽度——
 * 徽章行 / IP 大字 / 左分数纯数字 + 右信息列（位置、归属·ASN）。
 * 与小号同一套比例语言，字号协调放大，不留右侧大片空白。
 */
export function TagRow(props: { data: IpStatus }) {
  const cat = CATEGORY_LABEL[props.data.category]
  const tags = [...(cat && !(props.data.tags || []).includes(cat) ? [cat] : []), ...(props.data.tags || [])]
  if (!tags.length) return null
  return (
    <HStack spacing={6}>
      {tags.slice(0, 4).map((t) => (
        <TagChip key={t} text={t} color={tagColor(t)} />
      ))}
    </HStack>
  )
}

export function MediumIp(props: { data: IpStatus; width: number; refreshState?: RefreshState; refreshButton?: any; onRefresh?: () => void; masked?: boolean; ipButton?: (node: any) => any }) {
  const data = props.data
  const score = mainScore(data)
  const owner = displayOwner(data)
  const orgLine = [owner || ispZh(data.isp), asnNumber(data)].filter(Boolean).join(" · ")
  return (
    <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
      <TopRow data={data} badgeSize={14} vendorColo refreshState={props.refreshState} refreshButton={props.refreshButton} onRefresh={props.onRefresh} />
      <IpLine ip={data.ip} masked={props.masked} fontSize={data.ip.length <= 15 ? 42 : data.ip.length <= 24 ? 30 : 23} ipButton={props.ipButton} />
      <TagRow data={data} />
      <HStack spacing={16} alignment="center" frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={32} fontWeight="black" foregroundStyle={fraudColor(score)} lineLimit={1} monospacedDigit>
          {score === null ? "—" : score}
        </Text>
        <VStack alignment="leading" spacing={4}>
          <Text font={14} fontWeight="medium" foregroundStyle={C.ink} lineLimit={1} minScaleFactor={0.6} allowsTightening>
            {locationText(data)}
          </Text>
          {orgLine ? (
            <Text font={14} fontWeight="medium" foregroundStyle={C.ink} lineLimit={1} minScaleFactor={0.6} allowsTightening>
              {orgLine}
            </Text>
          ) : null}
        </VStack>
      </HStack>
      <StatusPills data={data} />
    </VStack>
  )
}

/**
 * 大号（338×354，内容 310×326）：徽章行 / IP 大字 /
 * 左分数 + 右位置·归属·标签 / 明细行（ASN、双栈、节点、各源分数）/
 * 底部各源状态。分区清晰、填满版面，字号层级与小/中号一致。
 */
export function LargeIp(props: { data: IpStatus; width: number; refreshState?: RefreshState; refreshButton?: any; onRefresh?: () => void; masked?: boolean; ipButton?: (node: any) => any }) {
  const data = props.data
  const score = mainScore(data)
  const owner = displayOwner(data)
  const rows: Array<[string, string]> = [
    ["ASN", data.asn || "—"],
    ["IPv4", data.ipv4 ? displayIp(data.ipv4, !!props.masked) : "—"],
    ["IPv6", data.ipv6 ? displayIp(data.ipv6, !!props.masked) : "—"],
    ["节点", data.colo || "—"],
    ["综合分", data.quality === null ? "—" : `${data.quality} / 100`],
    ["ProxyCheck", data.risk === null ? "—" : `risk ${data.risk} / 100`],
    ["检测时间", `${formatTime(data.checkedAt)}${data.source === "cache" ? " · 缓存" : ""}`],
  ]
  return (
    <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <TopRow data={data} badgeSize={15} vendorColo refreshState={props.refreshState} refreshButton={props.refreshButton} onRefresh={props.onRefresh} />
      <IpLine ip={data.ip} masked={props.masked} fontSize={data.ip.length <= 15 ? 42 : data.ip.length <= 24 ? 32 : 24} ipButton={props.ipButton} />
      <TagRow data={data} />
      <HStack spacing={16} alignment="center" frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={46} fontWeight="black" foregroundStyle={fraudColor(score)} lineLimit={1} monospacedDigit>
          {score === null ? "—" : score}
        </Text>
        <VStack alignment="leading" spacing={5}>
          <Text font={15} fontWeight="medium" foregroundStyle={C.ink} lineLimit={1} minScaleFactor={0.6} allowsTightening>
            {locationText(data)}
          </Text>
          <Text font={15} fontWeight="medium" foregroundStyle={C.ink} lineLimit={1} minScaleFactor={0.6} allowsTightening>
            {[owner, ispZh(data.isp) !== owner ? ispZh(data.isp) : ""].filter(Boolean).join(" · ") || "—"}
          </Text>
        </VStack>
      </HStack>
      <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        {rows.map(([k, v]) => (
          <HStack key={k} spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={14} fontWeight="medium" foregroundStyle={C.subtext} lineLimit={1} frame={{ width: 88, alignment: "leading" }}>
              {k}
            </Text>
            <Text font={15} fontWeight="medium" foregroundStyle={C.ink} lineLimit={1} minScaleFactor={0.55} allowsTightening>
              {v}
            </Text>
          </HStack>
        ))}
      </VStack>
      <Spacer />
      <StatusPills data={data} />
    </VStack>
  )
}
