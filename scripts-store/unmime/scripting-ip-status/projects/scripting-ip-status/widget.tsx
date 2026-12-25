// 桌面小组件入口：小 / 中 / 大三尺寸 + 锁屏配件。
// 时间线每 15 分钟查一次出口 IP（ipify/trace 不限量）；IP 没变复用
// 判定缓存不消耗检测源额度，IP 变了自动全源重查。点刷新强制全源重查。
import { Button, HStack, ProgressView, Script, Text, VStack, Widget } from "scripting"
import {
  REFRESHING_STALE_MS,
  REFRESH_FEEDBACK_MS,
  badgeLabel,
  getRefreshState,
  loadCachedStatus,
  loadStatus,
  fraudColor,
  mainScore,
  displayIp,
  getIpMasked,
} from "./data"
import type { IpStatus, RefreshState } from "./data"
import { EmptyState, LargeIp, MediumIp, SmallIp, WIDGET_LAYOUT, WidgetShell, f, takeMapSnapshot } from "./ui"
import type { MapImage } from "./ui"
import { RefreshIntent, ToggleIpMaskIntent } from "./app_intents"

const RELOAD_AFTER_MS = 15 * 60 * 1000
// 布局参数与详情页预览共用 ui.tsx 的 WIDGET_LAYOUT + WidgetShell，
// 同 padding/字号/间距，预览什么样桌面什么样（2026-12-23 统一）。

/**
 * 桌面刷新按钮：带 intent 的 Button 直写在 widget.tsx 并直接 import
 * app_intents，labelStyle 加在父级 HStack（额度脚本 1.0.11 已验证结构）。
 * 小图标样式（2026-12-23 修大胶囊）：父级 font 压不住 automatic 样式的
 * 胶囊底（1.1.2 真机实锤），改在 Button 本体加官方 CommonViewProps：
 * buttonStyle="plain" 去胶囊底 + controlSize="small" + font 定图标大小 +
 * frame 给点击热区。官方 Button 文档示例正是 intent 与 buttonStyle
 * 同写在一个 Button 上（scriptingapp.github.io/guide/Views/Button），
 * 不是未文档化附加 props。额度脚本 1.0.12 的 plain 当时伴随 reload
 * 预算耗尽被一并去掉，未证实是触发失败原因；本脚本刷新架构已是
 * 1.0.13 版（每轮手动 reload ≤1），不重蹈预算问题。
 */
function WidgetRefreshButton(props: { refreshState: RefreshState }) {
  const phase = props.refreshState.phase
  if (phase === "refreshing") {
    return (
      <Button intent={RefreshIntent(undefined)} buttonStyle="plain" controlSize="small" frame={{ width: 22, height: 22 }}>
        <ProgressView progressViewStyle="circular" />
      </Button>
    )
  }
  if (phase === "success") {
    return (
      <HStack labelStyle="iconOnly">
        <Button title="已更新" systemImage="checkmark.circle.fill" intent={RefreshIntent(undefined)} buttonStyle="plain" controlSize="small" font={f(15)} frame={{ width: 22, height: 22 }} />
      </HStack>
    )
  }
  if (phase === "failed") {
    return (
      <HStack labelStyle="iconOnly">
        <Button title="失败" systemImage="exclamationmark.triangle.fill" intent={RefreshIntent(undefined)} buttonStyle="plain" controlSize="small" font={f(15)} frame={{ width: 22, height: 22 }} />
      </HStack>
    )
  }
  return (
    <HStack labelStyle="iconOnly">
      <Button title="刷新" systemImage="arrow.clockwise" intent={RefreshIntent(undefined)} buttonStyle="plain" controlSize="small" font={f(15)} frame={{ width: 22, height: 22 }} />
    </HStack>
  )
}

function WidgetEmptyRefreshButton(props: { refreshState: RefreshState }) {
  if (props.refreshState.phase === "failed") {
    return <Button title="检测失败，重试" systemImage="exclamationmark.triangle.fill" intent={RefreshIntent(undefined)} buttonStyle="plain" controlSize="small" font={f(13)} />
  }
  return <Button title="刷新" systemImage="arrow.clockwise" intent={RefreshIntent(undefined)} buttonStyle="plain" controlSize="small" font={f(13)} />
}

function present(node: any, refreshState: RefreshState) {
  let delay = RELOAD_AFTER_MS
  if (refreshState.phase === "refreshing") {
    delay = Math.max(250, refreshState.at + REFRESHING_STALE_MS - Date.now())
  } else if (refreshState.phase === "success" || refreshState.phase === "failed") {
    delay = Math.max(250, refreshState.at + REFRESH_FEEDBACK_MS - Date.now())
  }
  Widget.present(node, {
    reloadPolicy: { policy: "after", date: new Date(Date.now() + delay) },
  })
}

/** 锁屏 / 待机配件：类型 + 质量分 + IP。 */
function AccessoryView(props: { data: IpStatus | null; masked?: boolean }) {
  if (!props.data) {
    return (
      <Text font={f(12)} bold lineLimit={1}>
        IP 状态暂无数据
      </Text>
    )
  }
  const data = props.data
  return (
    <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <HStack spacing={4}>
        <Text
          font={f(14)}
          bold
          foregroundStyle={fraudColor(mainScore(data))}
          lineLimit={1}
        >
          {mainScore(data) === null ? "—" : mainScore(data)}
        </Text>
        <Text font={f(11)} lineLimit={1}>
          {badgeLabel(data)}
        </Text>
      </HStack>
      <Text font={f(10)} lineLimit={1} minScaleFactor={0.4}>
        {displayIp(data.ip, !!props.masked)}
      </Text>
    </VStack>
  )
}

function WidgetView(props: { data: IpStatus | null; refreshState: RefreshState; mapImage?: MapImage | null }) {
  const family = Widget.family
  if (family === "accessoryCircular" || family === "accessoryRectangular" || family === "accessoryInline") {
    return <AccessoryView data={props.data} masked={getIpMasked()} />
  }
  const size =
    family === "systemMedium"
      ? "medium"
      : family === "systemLarge" || family === "systemExtraLarge" || family === "systemExtraLargePortrait"
        ? "large"
        : "small"
  const width = Widget.displaySize.width - WIDGET_LAYOUT[size].padding * 2
  const masked = getIpMasked()
  const ipButton = (node: any) => (
    <Button intent={ToggleIpMaskIntent(undefined)} buttonStyle="plain">
      {node}
    </Button>
  )
  const body = !props.data ? (
    <EmptyState refreshState={props.refreshState} refreshButton={<WidgetEmptyRefreshButton refreshState={props.refreshState} />} />
  ) : size === "medium" ? (
    <MediumIp data={props.data} width={width} refreshState={props.refreshState} refreshButton={<WidgetRefreshButton refreshState={props.refreshState} />} masked={masked} ipButton={ipButton} />
  ) : size === "large" ? (
    <LargeIp data={props.data} width={width} refreshState={props.refreshState} refreshButton={<WidgetRefreshButton refreshState={props.refreshState} />} masked={masked} ipButton={ipButton} />
  ) : (
    <SmallIp data={props.data} width={width} refreshState={props.refreshState} refreshButton={<WidgetRefreshButton refreshState={props.refreshState} />} masked={masked} ipButton={ipButton} />
  )
  return (
    <WidgetShell size={size} surface="widget" data={props.data} mapImage={props.mapImage}>
      {body}
    </WidgetShell>
  )
}

async function run() {
  try {
    const before = getRefreshState()
    const cached = loadCachedStatus()
    const cacheFresh = !!cached && Date.now() - cached.checkedAt < 60 * 1000
    // 转圈/提示期间或刚查过：用缓存快速渲染，不重复联网拖住状态窗口。
    // 否则查出口 IP：没变复用判定（省额度），变了自动全源重查。
    const data = before.phase !== "idle" || cacheFresh ? cached : ((await loadStatus(false, 6)) ?? cached)
    const refreshState = getRefreshState()
    // 地图快照（Apple 地图右半边背景）：生成失败/超时回退灰阶瓦片，不拖住渲染
    const family = Widget.family
    const size =
      family === "systemMedium" ? "medium" : family === "systemLarge" || family === "systemExtraLarge" || family === "systemExtraLargePortrait" ? "large" : "small"
    const mapImage = data && !family.startsWith("accessory") ? await takeMapSnapshot(data, size) : null
    present(<WidgetView data={data} refreshState={refreshState} mapImage={mapImage} />, refreshState)
  } catch (_) {
    try {
      present(
        <WidgetShell size="small" surface="widget">
          <EmptyState refreshState={{ phase: "idle", at: 0 }} refreshButton={<WidgetEmptyRefreshButton refreshState={{ phase: "idle", at: 0 }} />} />
        </WidgetShell>,
        { phase: "idle", at: 0 }
      )
    } catch (_) {}
  }
  Script.exit()
}

run()
