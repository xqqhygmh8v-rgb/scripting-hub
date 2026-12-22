// 家庭设备看板 2.2 · 纯渐变背景 + 紧凑防遮挡 Liquid Glass 小组件
import {
  Button,
  Capsule,
  Circle,
  HStack,
  Image,
  RoundedRectangle,
  Spacer,
  Text,
  VStack,
  Widget,
  ZStack,
  gradient,
} from "scripting"
import { RefreshDashboardIntent } from "./app_intents"
import {
  DashboardModel,
  DeviceState,
  ProbeSample,
  WidgetThemeId,
  formatClock,
  getLatencyTier,
  getWidgetThemeSpec,
  latencyHex,
  loadDashboard,
  parseRefreshMinutes,
  stateHex,
  stateLabel,
} from "./shared"

// ——————————————————————————————————————————
// 纯渐变背景 + Liquid Glass 卡片 Token（无圆形图案）
// ——————————————————————————————————————————

function buildThemeBackground(themeId: WidgetThemeId) {
  const theme = getWidgetThemeSpec(themeId)
  return {
    light: gradient("linear", {
      colors: theme.lightColors,
      startPoint: "topLeading",
      endPoint: "bottomTrailing",
    }),
    dark: gradient("linear", {
      colors: theme.darkColors,
      startPoint: "topLeading",
      endPoint: "bottomTrailing",
    }),
  }
}

const CARD_FILL_LIGHT = gradient("linear", {
  colors: ["rgba(255,255,255,0.72)", "rgba(255,255,255,0.46)"],
  startPoint: "topLeading",
  endPoint: "bottomTrailing",
})

const CARD_FILL_DARK = gradient("linear", {
  colors: ["rgba(255,255,255,0.12)", "rgba(255,255,255,0.05)"],
  startPoint: "topLeading",
  endPoint: "bottomTrailing",
})

const RIM_STROKE = gradient("linear", {
  colors: ["rgba(255,255,255,0.58)", "rgba(255,255,255,0.14)", "rgba(255,255,255,0.24)"],
  startPoint: "topLeading",
  endPoint: "bottomTrailing",
})

const PILL_FILL = {
  light: "rgba(255,255,255,0.64)",
  dark: "rgba(255,255,255,0.12)",
}

const TEXT_PRIMARY = {
  light: "#12182B",
  dark: "#F5F7FF",
}

const TEXT_SECONDARY = {
  light: "rgba(18,24,43,0.62)",
  dark: "rgba(245,247,255,0.66)",
}

const TEXT_TERTIARY = {
  light: "rgba(18,24,43,0.46)",
  dark: "rgba(245,247,255,0.48)",
}

function overallTint(model: DashboardModel): string {
  if (model.onlineCount === model.totalCount && model.totalCount > 0) return "#30D158"
  if (model.onlineCount === 0) return "#FF453A"
  return "#FF9F0A"
}

function overallLabel(model: DashboardModel): string {
  if (model.totalCount === 0) return "未配置"
  if (model.onlineCount === model.totalCount) return `${model.onlineCount}/${model.totalCount} 在线`
  if (model.onlineCount === 0) return "全部离线"
  return `${model.onlineCount}/${model.totalCount} 异常`
}

// 发光状态圆点
function StatusDot({ state, size = 6 }: { state: DeviceState; size?: number }) {
  const color = stateHex(state)
  return (
    <ZStack frame={{ width: size + 5, height: size + 5 }}>
      <Circle fill={color} opacity={0.24} frame={{ width: size + 5, height: size + 5 }} />
      <Circle fill={color} frame={{ width: size, height: size }} />
    </ZStack>
  )
}

// 磨砂胶囊徽章
function GlassPill({
  label,
  dotColor,
  small = false,
}: {
  label: string
  dotColor?: string
  small?: boolean
}) {
  return (
    <HStack
      spacing={4}
      padding={{ horizontal: small ? 6 : 8, vertical: small ? 2 : 3 }}
      background={{ style: PILL_FILL, shape: { type: "capsule" } }}
    >
      {dotColor ? (
        <ZStack frame={{ width: 7, height: 7 }}>
          <Circle fill={dotColor} opacity={0.28} frame={{ width: 7, height: 7 }} />
          <Circle fill={dotColor} frame={{ width: 4.5, height: 4.5 }} />
        </ZStack>
      ) : null}
      <Text
        font={small ? 9.5 : 10.5}
        fontWeight="semibold"
        foregroundStyle={TEXT_PRIMARY}
        lineLimit={1}
        minScaleFactor={0.8}
      >
        {label}
      </Text>
    </HStack>
  )
}

// 玻璃卡片容器
function GlassCard({
  cornerRadius = 14,
  paddingV = 8,
  paddingH = 10,
  height,
  verticalAlign = "topLeading",
  children,
}: {
  cornerRadius?: number
  paddingV?: number
  paddingH?: number
  height?: number
  verticalAlign?: "leading" | "topLeading"
  children: any
}) {
  return (
    <ZStack
      alignment="topLeading"
      frame={
        height !== undefined
          ? { maxWidth: "infinity", height }
          : { maxWidth: "infinity", maxHeight: "infinity" }
      }
    >
      <RoundedRectangle
        cornerRadius={cornerRadius}
        fill={{ light: CARD_FILL_LIGHT, dark: CARD_FILL_DARK }}
        stroke={{ shapeStyle: RIM_STROKE, strokeStyle: { lineWidth: 0.8 } }}
      />
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ horizontal: paddingH, vertical: paddingV }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: verticalAlign }}
      >
        {children}
      </VStack>
    </ZStack>
  )
}

// 图标琉璃角标
function IconBadge({
  icon,
  tint,
  size = 24,
}: {
  icon: string
  tint: string
  size?: number
}) {
  const radius = Math.round(size * 0.34)
  return (
    <ZStack frame={{ width: size, height: size }}>
      <RoundedRectangle
        cornerRadius={radius}
        fill={tint}
        opacity={0.18}
        frame={{ width: size, height: size }}
      />
      <RoundedRectangle
        cornerRadius={radius}
        fill="rgba(255,255,255,0)"
        stroke={{ shapeStyle: RIM_STROKE, strokeStyle: { lineWidth: 0.65 } }}
        frame={{ width: size, height: size }}
      />
      <Image systemName={icon} foregroundStyle={tint} font={Math.round(size * 0.48)} fontWeight="semibold" />
    </ZStack>
  )
}

// 一键刷新按钮
function RefreshButton({ compact = false }: { compact?: boolean }) {
  const size = compact ? 20 : 24
  return (
    <Button intent={RefreshDashboardIntent(undefined)} buttonStyle="plain">
      <ZStack frame={{ width: size, height: size }}>
        <Circle fill={PILL_FILL} frame={{ width: size, height: size }} />
        <Circle
          fill="rgba(255,255,255,0)"
          stroke={{ shapeStyle: RIM_STROKE, strokeStyle: { lineWidth: 0.7 } }}
          frame={{ width: size, height: size }}
        />
        <Image
          systemName="arrow.clockwise"
          foregroundStyle={TEXT_PRIMARY}
          font={compact ? 9 : 10.5}
          fontWeight="semibold"
        />
      </ZStack>
    </Button>
  )
}

// 延迟趋势柱状微图
function LatencySparkline({
  history,
  count = 8,
  height = 16,
  barWidth = 3,
}: {
  history: ProbeSample[]
  count?: number
  height?: number
  barWidth?: number
}) {
  const recent = history.slice(-count)
  const padded: (ProbeSample | null)[] = [
    ...Array(Math.max(0, count - recent.length)).fill(null),
    ...recent,
  ]
  const validLatencies = recent
    .map((s) => s.latency)
    .filter((v): v is number => typeof v === "number")
  const maxVal = Math.max(40, ...validLatencies)

  return (
    <HStack alignment="bottom" spacing={2.5} frame={{ height }}>
      {padded.map((sample, idx) => {
        if (!sample) {
          return (
            <Capsule
              key={`empty-${idx}`}
              fill={{ light: "rgba(18,24,43,0.10)", dark: "rgba(255,255,255,0.12)" }}
              frame={{ width: barWidth, height: 3.5 }}
            />
          )
        }
        const ratio =
          sample.latency === null ? 0.28 : Math.max(0.24, Math.min(1, sample.latency / maxVal))
        const barHeight = Math.round(ratio * height)
        const color =
          sample.state === "ok"
            ? latencyHex(getLatencyTier(sample.latency))
            : stateHex(sample.state)
        return (
          <Capsule
            key={`bar-${sample.ts}-${idx}`}
            fill={color}
            opacity={sample.state === "ok" ? 0.9 : 0.78}
            frame={{ width: barWidth, height: barHeight }}
          />
        )
      })}
    </HStack>
  )
}

// ——————————————————————————————————————————
// Small 小组件视图（安全内边距 + 紧凑设备卡片，零圆角遮挡）
// ——————————————————————————————————————————
function SmallDashboard({ model }: { model: DashboardModel }) {
  const clock = formatClock(model.checkedAt)
  const theme = getWidgetThemeSpec(model.themeId)

  return (
    <VStack
      alignment="leading"
      spacing={6}
      padding={{ top: 14, horizontal: 15, bottom: 13 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
    >
      {/* 顶部标题栏（避开圆角） */}
      <HStack spacing={5} alignment="center" frame={{ height: 20 }}>
        <IconBadge icon="network" tint={theme.primaryTint} size={18} />
        <Text font={12.5} fontWeight="bold" foregroundStyle={TEXT_PRIMARY} lineLimit={1} widgetAccentable>
          设备看板
        </Text>
        <Spacer />
        <StatusDot
          state={model.allOffline ? "unreachable" : model.onlineCount === model.totalCount ? "ok" : "degraded"}
          size={5}
        />
      </HStack>

      <Spacer minLength={2} />

      {/* 集中的设备信息区 */}
      <VStack spacing={5} frame={{ maxWidth: "infinity" }}>
        {model.devices.slice(0, 2).map((device) => (
          <GlassCard
            key={device.config.id}
            cornerRadius={11}
            paddingV={5}
            paddingH={8}
            height={34}
            verticalAlign="leading"
          >
            <HStack spacing={6} alignment="center">
              <Image
                systemName={device.config.icon}
                foregroundStyle={device.config.accent}
                font={11.5}
                fontWeight="semibold"
              />
              <VStack alignment="leading" spacing={0.5}>
                <Text
                  font={10.5}
                  fontWeight="semibold"
                  foregroundStyle={TEXT_PRIMARY}
                  lineLimit={1}
                  minScaleFactor={0.8}
                >
                  {device.config.shortName}
                </Text>
                <Text font={8.5} foregroundStyle={TEXT_SECONDARY} lineLimit={1}>
                  {device.latency === null ? stateLabel(device, true) : `${device.latency} ms`}
                </Text>
              </VStack>
              <Spacer />
              <StatusDot state={device.state} size={4.5} />
            </HStack>
          </GlassCard>
        ))}
      </VStack>

      <Spacer minLength={2} />

      {/* 底部更新时间与刷新按钮（充分内缩，避免被左下/右下圆角裁切） */}
      <HStack spacing={4} alignment="center" frame={{ height: 20 }}>
        <Text font={9} foregroundStyle={TEXT_TERTIARY} lineLimit={1} minScaleFactor={0.85}>
          {model.allOffline ? "未连局域网" : `${clock} 更新`}
        </Text>
        <Spacer />
        <RefreshButton compact={true} />
      </HStack>
    </VStack>
  )
}

// ——————————————————————————————————————————
// Medium 小组件视图（紧凑设备卡片 + 安全边距，顶部与底部完整展示）
// ——————————————————————————————————————————
function MediumDashboard({ model }: { model: DashboardModel }) {
  const tint = overallTint(model)
  const clock = formatClock(model.checkedAt)
  const theme = getWidgetThemeSpec(model.themeId)

  return (
    <VStack
      alignment="leading"
      spacing={8}
      padding={{ top: 14, horizontal: 16, bottom: 13 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
    >
      {/* 顶部栏 */}
      <HStack spacing={7} alignment="center" frame={{ height: 22 }}>
        <IconBadge icon="network" tint={theme.primaryTint} size={20} />
        <Text font={13.5} fontWeight="bold" foregroundStyle={TEXT_PRIMARY} lineLimit={1} widgetAccentable>
          家庭设备看板
        </Text>
        <Spacer />
        <GlassPill label={overallLabel(model)} dotColor={tint} small={true} />
        <RefreshButton compact={true} />
      </HStack>

      {/* 集中紧凑的双列设备卡片 */}
      <HStack spacing={8} frame={{ maxWidth: "infinity", height: 82 }}>
        {model.devices.slice(0, 2).map((device) => (
          <GlassCard key={device.config.id} cornerRadius={13} paddingV={7} paddingH={9} height={82}>
            {/* 设备图标 + 名称 + 状态紧凑排布 */}
            <HStack alignment="center" spacing={5}>
              <IconBadge icon={device.config.icon} tint={device.config.accent} size={20} />
              <VStack alignment="leading" spacing={0.5}>
                <Text
                  font={11.5}
                  fontWeight="semibold"
                  foregroundStyle={TEXT_PRIMARY}
                  lineLimit={1}
                  minScaleFactor={0.82}
                >
                  {device.config.name}
                </Text>
                <Text font={8.5} foregroundStyle={TEXT_SECONDARY} lineLimit={1} minScaleFactor={0.85}>
                  {device.config.hostLabel}
                </Text>
              </VStack>
              <Spacer minLength={2} />
              <StatusDot state={device.state} size={5} />
            </HStack>

            <Spacer minLength={4} />

            {/* 延迟数字 + 趋势条 + 状态文字 */}
            <HStack alignment="bottom" spacing={4}>
              <HStack alignment="bottom" spacing={2}>
                <Text
                  font={15}
                  fontWeight="bold"
                  foregroundStyle={device.latency === null ? stateHex(device.state) : TEXT_PRIMARY}
                  lineLimit={1}
                  minScaleFactor={0.8}
                >
                  {device.latency === null ? "--" : `${device.latency}`}
                </Text>
                <Text font={8.5} foregroundStyle={TEXT_TERTIARY} lineLimit={1}>
                  {device.latency === null ? stateLabel(device, true) : "ms"}
                </Text>
              </HStack>
              <Spacer />
              <LatencySparkline history={device.history} count={7} height={15} barWidth={3} />
            </HStack>
          </GlassCard>
        ))}
      </HStack>

      <Spacer minLength={0} />

      {/* 底部信息条（与卡片保持舒适距离，远离底部圆角） */}
      <HStack spacing={6} alignment="center" frame={{ height: 14 }}>
        <Text font={9.5} foregroundStyle={TEXT_TERTIARY} lineLimit={1} minScaleFactor={0.85}>
          {model.allOffline
            ? "未检测到局域网响应 · 请确认已连家庭 Wi-Fi"
            : `检测于 ${clock} · 局域网${model.avgLatency !== null ? ` · 平均 ${model.avgLatency} ms` : ""}`}
        </Text>
        <Spacer />
        <Text font={9.5} foregroundStyle={TEXT_TERTIARY} lineLimit={1}>
          {model.devices.length > 2 ? `+${model.devices.length - 2} · ${model.refreshMinutes}m` : `${model.refreshMinutes}m`}
        </Text>
      </HStack>
    </VStack>
  )
}

// ——————————————————————————————————————————
// Large 小组件视图（HomeLab 指挥台视图）
// ——————————————————————————————————————————
function LargeDashboard({ model }: { model: DashboardModel }) {
  const tint = overallTint(model)
  const clock = formatClock(model.checkedAt)
  const theme = getWidgetThemeSpec(model.themeId)
  const onlineRates = model.devices
    .map((d) => d.uptimeRate)
    .filter((v): v is number => typeof v === "number")
  const overallUptime =
    onlineRates.length > 0
      ? Math.round(onlineRates.reduce((s, n) => s + n, 0) / onlineRates.length)
      : null
  const shownDevices = model.devices.slice(0, 3)
  const cardHeight = shownDevices.length >= 3 ? 68 : 80

  return (
    <VStack
      alignment="leading"
      spacing={9}
      padding={{ top: 16, horizontal: 17, bottom: 15 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
    >
      {/* 头部 */}
      <HStack spacing={8} alignment="center" frame={{ height: 30 }}>
        <IconBadge icon="network" tint={theme.primaryTint} size={26} />
        <VStack alignment="leading" spacing={1}>
          <Text font={15.5} fontWeight="bold" foregroundStyle={TEXT_PRIMARY} lineLimit={1} widgetAccentable>
            家庭设备看板
          </Text>
          <Text font={9.5} foregroundStyle={TEXT_SECONDARY} lineLimit={1}>
            {model.allOffline ? "未连接家庭局域网" : "HomeLab 局域网实时探针"}
          </Text>
        </VStack>
        <Spacer />
        <GlassPill label={overallLabel(model)} dotColor={tint} />
        <RefreshButton />
      </HStack>

      {/* 总览指标玻璃条 */}
      <GlassCard cornerRadius={14} paddingV={7} paddingH={12} height={46} verticalAlign="leading">
        <HStack alignment="center" spacing={10}>
          <VStack alignment="leading" spacing={1}>
            <Text font={8.5} foregroundStyle={TEXT_TERTIARY}>在线设备</Text>
            <Text font={15} fontWeight="bold" foregroundStyle={TEXT_PRIMARY}>
              {`${model.onlineCount}/${model.totalCount}`}
            </Text>
          </VStack>
          <Spacer />
          <VStack alignment="leading" spacing={1}>
            <Text font={8.5} foregroundStyle={TEXT_TERTIARY}>平均延迟</Text>
            <Text font={15} fontWeight="bold" foregroundStyle={TEXT_PRIMARY}>
              {model.avgLatency === null ? "--" : `${model.avgLatency} ms`}
            </Text>
          </VStack>
          <Spacer />
          <VStack alignment="leading" spacing={1}>
            <Text font={8.5} foregroundStyle={TEXT_TERTIARY}>近期在线率</Text>
            <Text font={15} fontWeight="bold" foregroundStyle={tint}>
              {overallUptime === null ? "--" : `${overallUptime}%`}
            </Text>
          </VStack>
        </HStack>
      </GlassCard>

      {/* 设备详情玻璃卡片列表 */}
      <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
        {shownDevices.map((device) => (
          <GlassCard key={device.config.id} cornerRadius={15} paddingV={8} paddingH={11} height={cardHeight} verticalAlign="leading">
            <HStack alignment="center" spacing={8}>
              <IconBadge icon={device.config.icon} tint={device.config.accent} size={25} />
              <VStack alignment="leading" spacing={1}>
                <Text font={13} fontWeight="semibold" foregroundStyle={TEXT_PRIMARY} lineLimit={1}>
                  {device.config.name}
                </Text>
                <Text font={9} foregroundStyle={TEXT_SECONDARY} lineLimit={1}>
                  {`${device.config.hostLabel} · ${device.config.subtitle}${
                    device.statusCode !== null ? ` · HTTP ${device.statusCode}` : ""
                  }`}
                </Text>
              </VStack>
              <Spacer />
              <GlassPill label={stateLabel(device, false)} dotColor={stateHex(device.state)} small={true} />
            </HStack>

            <Spacer minLength={5} />

            <HStack alignment="bottom" spacing={12}>
              <VStack alignment="leading" spacing={0.5}>
                <Text font={8.5} foregroundStyle={TEXT_TERTIARY}>当前延迟</Text>
                <Text font={13} fontWeight="bold" foregroundStyle={TEXT_PRIMARY}>
                  {device.latency === null ? "-- ms" : `${device.latency} ms`}
                </Text>
              </VStack>
              <VStack alignment="leading" spacing={0.5}>
                <Text font={8.5} foregroundStyle={TEXT_TERTIARY}>均值 / 最快</Text>
                <Text font={10.5} fontWeight="medium" foregroundStyle={TEXT_SECONDARY}>
                  {device.avgLatency === null
                    ? "--"
                    : `${device.avgLatency} / ${device.minLatency ?? device.avgLatency} ms`}
                </Text>
              </VStack>
              <Spacer />
              <LatencySparkline history={device.history} count={10} height={18} barWidth={3.5} />
            </HStack>
          </GlassCard>
        ))}
      </VStack>

      <Spacer minLength={0} />

      {/* 底部信息 */}
      <HStack alignment="center" frame={{ height: 14 }}>
        <Text font={9.5} foregroundStyle={TEXT_TERTIARY} lineLimit={1}>
          {`检测于 ${clock} · 点击右上角按钮可立即刷新`}
        </Text>
        <Spacer />
        <Text font={9.5} foregroundStyle={TEXT_TERTIARY} lineLimit={1}>
          {model.devices.length > 3 ? `+${model.devices.length - 3} 台 · ` : ""}{`每 ${model.refreshMinutes} 分钟更新`}
        </Text>
      </HStack>
    </VStack>
  )
}

function Dashboard({ model }: { model: DashboardModel }) {
  const family = String(Widget.family)
  const content =
    family === "systemSmall" ? (
      <SmallDashboard model={model} />
    ) : family === "systemLarge" ? (
      <LargeDashboard model={model} />
    ) : (
      <MediumDashboard model={model} />
    )

  return (
    <ZStack
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={buildThemeBackground(model.themeId)}
    >
      {content}
    </ZStack>
  )
}

async function main() {
  const refreshMinutes = parseRefreshMinutes(Widget.parameter)
  const model = await loadDashboard({ refreshMinutes, notify: true })
  Widget.present(<Dashboard model={model} />, {
    policy: "after",
    date: new Date(Date.now() + refreshMinutes * 60 * 1000),
  })
}

void main()
