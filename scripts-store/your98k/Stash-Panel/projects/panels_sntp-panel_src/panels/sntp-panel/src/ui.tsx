import {
  AccessoryWidgetBackground,
  Button,
  Capsule,
  Circle,
  Gauge,
  HStack,
  Image,
  RoundedRectangle,
  Spacer,
  Text,
  VStack,
  ZStack,
} from 'scripting'
import type { Color, DynamicShapeStyle, VirtualNode } from 'scripting'
import {
  formatBytes,
  formatBytesCompact,
  formatClock,
  formatDateTime,
  formatShortDate,
  statusLabel,
} from './api'
import { SntpRefreshIntent } from './app_intents'
import {
  DEFAULT_COLOR,
  DEFAULT_ICON,
  DEFAULT_TITLE,
  validateHexColor,
  validateIcon,
} from './store'
import {
  ALL_DISPLAY_FIELDS,
  type DisplayField,
  type SntpData,
  type SntpSettings,
  type SntpSnapshot,
  type WidgetFamilyName,
} from './types'

type Pair = { light: string; dark: string }
type Paint = Color | DynamicShapeStyle

const C = {
  bg: { light: '#F2F2F7', dark: '#1C1C1E' } as DynamicShapeStyle,
  card: { light: '#FFFFFF', dark: '#2C2C2E' } as DynamicShapeStyle,
  soft: { light: 'rgba(60,60,67,0.07)', dark: 'rgba(255,255,255,0.08)' } as DynamicShapeStyle,
  border: { light: 'rgba(0,0,0,0.08)', dark: 'rgba(255,255,255,0.1)' } as DynamicShapeStyle,
  t1: { light: '#1C1C1E', dark: '#F2F2F7' } as DynamicShapeStyle,
  t2: { light: '#636366', dark: '#AEAEB2' } as DynamicShapeStyle,
  t3: { light: '#8E8E93', dark: '#6E6E73' } as DynamicShapeStyle,
  trackPair: { light: '#E5E5EA', dark: '#3A3A3C' } as Pair,
  track: { light: '#E5E5EA', dark: '#3A3A3C' } as DynamicShapeStyle,
  green: { light: '#1B8A3E', dark: '#30D158' } as DynamicShapeStyle,
  amber: { light: '#B25E00', dark: '#FF9F0A' } as DynamicShapeStyle,
  red: { light: '#D72638', dark: '#FF453A' } as DynamicShapeStyle,
}

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = validateHexColor(hex, DEFAULT_COLOR).slice(1)
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function statusColor(data: SntpData): Paint {
  if (data.status === 'expired' || data.status === 'exhausted') return C.red
  if (data.total > 0 && data.remaining / data.total < 0.1) return C.amber
  return C.green
}

function resolveDisplay(data: SntpData | undefined, settings: SntpSettings) {
  const title = settings.title || data?.title || DEFAULT_TITLE
  const icon = validateIcon(settings.icon || data?.icon, DEFAULT_ICON)
  const accent = validateHexColor(settings.color || data?.color, DEFAULT_COLOR)
  return { title, icon, accent }
}

function computeRatio(data: SntpData, mode: SntpSettings['progressMode']): number {
  if (data.total <= 0) return 0
  const raw = mode === 'used' ? data.used / data.total : data.remaining / data.total
  return Math.max(0, Math.min(1, raw))
}

function activeFields(data: SntpData, settings: SntpSettings): DisplayField[] {
  const source = settings.followRemoteFields ? data.display_fields : ALL_DISPLAY_FIELDS
  return ALL_DISPLAY_FIELDS.filter((f) => source.includes(f))
}

function expirySummary(data: SntpData): string {
  if (data.expired_at === null || data.remaining_days === null) return '长期有效'
  if (data.status === 'expired' || data.remaining_days <= 0) return '已到期'
  return `剩 ${data.remaining_days} 天`
}

function expiryDateText(data: SntpData): string {
  return data.expired_at === null ? '长期有效' : formatShortDate(data.expired_at)
}

function RootBox({
  inApp,
  padding,
  spacing = 8,
  children,
}: {
  inApp: boolean
  padding: number
  spacing?: number
  children?: VirtualNode | VirtualNode[]
}): VirtualNode {
  const content = (
    <VStack
      alignment="leading"
      spacing={spacing}
      padding={padding}
      frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      clipped
    >
      {children}
    </VStack>
  )
  if (inApp) {
    return (
      <ZStack
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}
        background={C.bg}
        clipShape={{ type: 'rect', cornerRadius: 22 }}
        overlay={
          <RoundedRectangle
            cornerRadius={22}
            stroke={{ shapeStyle: C.border, strokeStyle: { lineWidth: 0.5 } }}
          />
        }
      >
        {content}
      </ZStack>
    )
  }
  return <ZStack frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>{content}</ZStack>
}

function IconBadge({
  icon,
  accent,
  size = 20,
}: {
  icon: string
  accent: string
  size?: number
}): VirtualNode {
  return (
    <ZStack
      frame={{ width: size, height: size }}
      background={
        <RoundedRectangle
          cornerRadius={Math.round(size * 0.28)}
          style="continuous"
          fill={hexWithAlpha(accent, 0.16)}
        />
      }
    >
      <Image systemName={icon} font={Math.round(size * 0.54)} foregroundStyle={accent} />
    </ZStack>
  )
}

function RefreshTrigger({ inApp }: { inApp: boolean }): VirtualNode | null {
  if (inApp) return null
  return (
    <Button intent={SntpRefreshIntent(undefined)} buttonStyle="plain">
      <Image systemName="arrow.clockwise" font={10} fontWeight="semibold" foregroundStyle={C.t3} />
    </Button>
  )
}

function StatusTag({ data }: { data: SntpData }): VirtualNode {
  const color = statusColor(data)
  const bg =
    data.status === 'active'
      ? { light: 'rgba(27,138,62,0.12)', dark: 'rgba(48,209,88,0.18)' }
      : { light: 'rgba(215,38,56,0.12)', dark: 'rgba(255,69,58,0.18)' }
  return (
    <Text
      font={9.5}
      fontWeight="semibold"
      foregroundStyle={color}
      lineLimit={1}
      padding={{ horizontal: 6, vertical: 2 }}
      background={<Capsule fill={bg as DynamicShapeStyle} />}
    >
      {statusLabel(data.status)}
    </Text>
  )
}

function ProgressBar({
  ratio,
  color,
  height = 6,
}: {
  ratio: number
  color: string
  height?: number
}): VirtualNode {
  const p = Math.max(0, Math.min(1, ratio))
  const makeStops = (track: string) => ({
    stops: [
      { color, location: 0 },
      { color, location: p },
      { color: track, location: p },
      { color: track, location: 1 },
    ],
    startPoint: 'leading',
    endPoint: 'trailing',
  })
  return (
    <Capsule
      fill={
        {
          light: makeStops(C.trackPair.light),
          dark: makeStops(C.trackPair.dark),
        } as DynamicShapeStyle
      }
      frame={{ maxWidth: 'infinity', height }}
    />
  )
}

function Ring({
  ratio,
  accent,
  size = 64,
  line = 7,
  children,
}: {
  ratio: number
  accent: string
  size?: number
  line?: number
  children?: VirtualNode | VirtualNode[]
}): VirtualNode {
  const p = Math.max(0, Math.min(1, ratio))
  return (
    <ZStack frame={{ width: size + line, height: size + line }}>
      <Circle
        stroke={{ shapeStyle: C.track, strokeStyle: { lineWidth: line } }}
        frame={{ width: size, height: size }}
      />
      {p > 0 ? (
        <Circle
          trim={{ from: 0, to: p }}
          stroke={{ shapeStyle: accent, strokeStyle: { lineWidth: line, lineCap: 'round' } }}
          rotationEffect={-90}
          frame={{ width: size, height: size }}
        />
      ) : null}
      {children}
    </ZStack>
  )
}

function EmptyWidget({
  inApp,
  family,
  title,
  icon,
  accent,
  message,
}: {
  inApp: boolean
  family: WidgetFamilyName
  title: string
  icon: string
  accent: string
  message: string
}): VirtualNode {
  if (family === 'accessoryCircular') {
    return (
      <ZStack>
        <AccessoryWidgetBackground />
        <Image systemName={icon} font={18} />
      </ZStack>
    )
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Text font={11} fontWeight="semibold" lineLimit={1}>
          {title}
        </Text>
        <Text font={10} lineLimit={2}>
          {message}
        </Text>
      </VStack>
    )
  }
  if (family === 'accessoryInline') {
    return <Text lineLimit={1}>{`${title} · ${message}`}</Text>
  }
  const pad = family === 'systemLarge' ? 16 : 14
  return (
    <RootBox inApp={inApp} padding={pad} spacing={8}>
      <HStack spacing={6}>
        <IconBadge icon={icon} accent={accent} size={20} />
        <Text font={12.5} fontWeight="semibold" foregroundStyle={C.t1} lineLimit={1}>
          {title}
        </Text>
        <Spacer minLength={4} />
        <RefreshTrigger inApp={inApp} />
      </HStack>
      <VStack
        alignment="center"
        spacing={6}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}
      >
        <Image systemName="link.badge.plus" font={family === 'systemSmall' ? 20 : 24} foregroundStyle={accent} />
        <Text
          font={11.5}
          foregroundStyle={C.t2}
          multilineTextAlignment="center"
          lineLimit={3}
        >
          {message}
        </Text>
      </VStack>
    </RootBox>
  )
}

function SmallWidget({
  data,
  snapshot,
  settings,
  inApp,
}: {
  data: SntpData
  snapshot: SntpSnapshot | null
  settings: SntpSettings
  inApp: boolean
}): VirtualNode {
  const { title, icon, accent } = resolveDisplay(data, settings)
  const ratio = computeRatio(data, settings.progressMode)
  const ringColor = data.status === 'active' ? accent : '#FF453A'
  const pct = `${Math.round(ratio * 100)}%`
  const modeWord = settings.progressMode === 'used' ? '已用' : '剩余'
  const subLine = snapshot?.stale ? '缓存数据' : expirySummary(data)

  return (
    <RootBox inApp={inApp} padding={13} spacing={5}>
      <HStack spacing={5}>
        <IconBadge icon={icon} accent={accent} size={18} />
        <Text font={11.5} fontWeight="semibold" foregroundStyle={C.t1} lineLimit={1}>
          {title}
        </Text>
        <Spacer minLength={2} />
        <Circle fill={statusColor(data)} frame={{ width: 6, height: 6 }} />
        <RefreshTrigger inApp={inApp} />
      </HStack>

      <HStack frame={{ maxWidth: 'infinity' }}>
        <Spacer minLength={0} />
        <Ring ratio={ratio} accent={ringColor} size={60} line={7}>
          <VStack spacing={0}>
            <Text
              font={15}
              fontWeight="bold"
              fontDesign="rounded"
              monospacedDigit
              foregroundStyle={C.t1}
              lineLimit={1}
              minScaleFactor={0.6}
            >
              {data.total > 0 ? pct : formatBytesCompact(data.used)}
            </Text>
            <Text font={8.5} foregroundStyle={C.t3}>
              {data.total > 0 ? modeWord : '已用'}
            </Text>
          </VStack>
        </Ring>
        <Spacer minLength={0} />
      </HStack>

      <Spacer minLength={0} />

      <VStack alignment="leading" spacing={1}>
        <Text
          font={11.5}
          fontWeight="semibold"
          monospacedDigit
          foregroundStyle={C.t1}
          lineLimit={1}
          minScaleFactor={0.7}
        >
          {`剩 ${formatBytes(data.remaining)}${data.pending_available ? '' : ' *'}`}
        </Text>
        <HStack spacing={4}>
          <Text font={9.5} foregroundStyle={C.t2} lineLimit={1}>
            {data.plan_name}
          </Text>
          <Spacer minLength={2} />
          <Text font={9.5} foregroundStyle={snapshot?.stale ? C.amber : C.t3} lineLimit={1}>
            {subLine}
          </Text>
        </HStack>
      </VStack>
    </RootBox>
  )
}

function InfoMini({
  label,
  value,
  valueColor,
}: {
  label: string
  value: string
  valueColor?: Paint
}): VirtualNode {
  return (
    <HStack spacing={4}>
      <Text font={10.5} foregroundStyle={C.t3} lineLimit={1}>
        {label}
      </Text>
      <Spacer minLength={4} />
      <Text
        font={10.5}
        fontWeight="semibold"
        monospacedDigit
        foregroundStyle={valueColor ?? C.t1}
        lineLimit={1}
        minScaleFactor={0.7}
      >
        {value}
      </Text>
    </HStack>
  )
}

function MediumWidget({
  data,
  snapshot,
  settings,
  inApp,
}: {
  data: SntpData
  snapshot: SntpSnapshot | null
  settings: SntpSettings
  inApp: boolean
}): VirtualNode {
  const { title, icon, accent } = resolveDisplay(data, settings)
  const ratio = computeRatio(data, settings.progressMode)
  const barColor = data.status === 'active' ? accent : '#FF453A'
  const fields = activeFields(data, settings)

  return (
    <RootBox inApp={inApp} padding={14} spacing={8}>
      <HStack spacing={6}>
        <IconBadge icon={icon} accent={accent} size={20} />
        <Text font={13} fontWeight="semibold" foregroundStyle={C.t1} lineLimit={1}>
          {title}
        </Text>
        <Spacer minLength={4} />
        <StatusTag data={data} />
        <RefreshTrigger inApp={inApp} />
      </HStack>

      <HStack spacing={12} alignment="top" frame={{ maxHeight: 'infinity' }}>
        <VStack alignment="leading" spacing={4} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={10.5} foregroundStyle={C.t2} lineLimit={1}>
            {fields.includes('plan_name') ? data.plan_name : '订阅流量'}
          </Text>
          <HStack alignment="lastTextBaseline" spacing={4}>
            <Text
              font={22}
              fontWeight="bold"
              fontDesign="rounded"
              monospacedDigit
              foregroundStyle={C.t1}
              lineLimit={1}
              minScaleFactor={0.55}
            >
              {formatBytes(data.remaining)}
            </Text>
            <Text font={10} foregroundStyle={C.t3}>
              剩余
            </Text>
          </HStack>

          <ProgressBar ratio={ratio} color={barColor} height={6} />

          <HStack spacing={4}>
            <Text font={10} monospacedDigit foregroundStyle={C.t2} lineLimit={1} minScaleFactor={0.7}>
              {`已用 ${formatBytesCompact(data.used)} / ${formatBytesCompact(data.total)}`}
            </Text>
          </HStack>
          {!data.pending_available ? (
            <Text font={9} foregroundStyle={C.amber} lineLimit={1}>
              仅显示已入账流量
            </Text>
          ) : null}
        </VStack>

        <VStack
          alignment="leading"
          spacing={5}
          padding={9}
          frame={{ width: 132, maxHeight: 'infinity', alignment: 'topLeading' }}
          background={<RoundedRectangle cornerRadius={11} style="continuous" fill={C.card} />}
        >
          <InfoMini
            label="到期时间"
            value={expiryDateText(data)}
          />
          <InfoMini
            label="剩余天数"
            value={expirySummary(data)}
            valueColor={data.status === 'expired' ? C.red : C.t1}
          />
          <InfoMini
            label="上传/下载"
            value={`${formatBytesCompact(data.upload)}/${formatBytesCompact(data.download)}`}
          />
          <InfoMini
            label={snapshot?.stale ? '缓存' : '更新'}
            value={formatClock((data.updated_at || 0) * 1000)}
            valueColor={snapshot?.stale ? C.amber : C.t2}
          />
        </VStack>
      </HStack>
    </RootBox>
  )
}

function fieldEntry(data: SntpData, field: DisplayField): { label: string; value: string; color?: Paint } {
  const settledSuffix = data.pending_available ? '' : '（已入账）'
  switch (field) {
    case 'plan_name':
      return { label: '套餐名称', value: data.plan_name }
    case 'expired_at':
      return { label: '到期时间', value: data.expired_at === null ? '长期有效' : formatDateTime(data.expired_at) }
    case 'remaining_days':
      return {
        label: '剩余天数',
        value: expirySummary(data),
        color: data.status === 'expired' ? C.red : undefined,
      }
    case 'remaining':
      return { label: '剩余流量', value: `${formatBytes(data.remaining)}${settledSuffix}` }
    case 'used':
      return { label: '已用流量', value: `${formatBytes(data.used)}${settledSuffix}` }
    case 'total':
      return { label: '总流量', value: `${formatBytes(data.total)}${settledSuffix}` }
    case 'status':
      return { label: '套餐状态', value: statusLabel(data.status), color: statusColor(data) }
    case 'updated_at':
      return { label: '后台更新', value: formatDateTime(data.updated_at) }
  }
}

function LargeWidget({
  data,
  snapshot,
  settings,
  inApp,
}: {
  data: SntpData
  snapshot: SntpSnapshot | null
  settings: SntpSettings
  inApp: boolean
}): VirtualNode {
  const { title, icon, accent } = resolveDisplay(data, settings)
  const ratio = computeRatio(data, settings.progressMode)
  const ringColor = data.status === 'active' ? accent : '#FF453A'
  const fields = activeFields(data, settings)

  return (
    <RootBox inApp={inApp} padding={16} spacing={10}>
      <HStack spacing={7}>
        <IconBadge icon={icon} accent={accent} size={22} />
        <VStack alignment="leading" spacing={1}>
          <Text font={14} fontWeight="bold" foregroundStyle={C.t1} lineLimit={1}>
            {title}
          </Text>
          <Text font={10.5} foregroundStyle={C.t2} lineLimit={1}>
            {data.plan_name}
          </Text>
        </VStack>
        <Spacer minLength={4} />
        <StatusTag data={data} />
        <RefreshTrigger inApp={inApp} />
      </HStack>

      <HStack
        spacing={12}
        padding={12}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
        background={<RoundedRectangle cornerRadius={14} style="continuous" fill={C.card} />}
      >
        <Ring ratio={ratio} accent={ringColor} size={62} line={7}>
          <VStack spacing={0}>
            <Text font={14} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={C.t1}>
              {data.total > 0 ? `${Math.round(ratio * 100)}%` : '∞'}
            </Text>
            <Text font={8.5} foregroundStyle={C.t3}>
              {settings.progressMode === 'used' ? '已用' : '剩余'}
            </Text>
          </VStack>
        </Ring>

        <VStack alignment="leading" spacing={4} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <HStack alignment="lastTextBaseline" spacing={4}>
            <Text
              font={22}
              fontWeight="bold"
              fontDesign="rounded"
              monospacedDigit
              foregroundStyle={C.t1}
              lineLimit={1}
              minScaleFactor={0.6}
            >
              {formatBytes(data.remaining)}
            </Text>
            <Text font={10.5} foregroundStyle={C.t3}>
              剩余
            </Text>
          </HStack>

          <ProgressBar ratio={ratio} color={ringColor} height={5} />

          <HStack spacing={8}>
            <Text font={10} monospacedDigit foregroundStyle={C.t2} lineLimit={1}>
              {`已用 ${formatBytes(data.used)}`}
            </Text>
            <Spacer minLength={2} />
            <Text font={10} monospacedDigit foregroundStyle={C.t2} lineLimit={1}>
              {`总量 ${formatBytes(data.total)}`}
            </Text>
          </HStack>
        </VStack>
      </HStack>

      <VStack
        alignment="leading"
        spacing={6}
        padding={{ horizontal: 12, vertical: 10 }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
        background={<RoundedRectangle cornerRadius={14} style="continuous" fill={C.card} />}
      >
        {fields.map((f) => {
          const item = fieldEntry(data, f)
          return (
            <HStack key={f} spacing={8}>
              <Text font={11} foregroundStyle={C.t2} lineLimit={1}>
                {item.label}
              </Text>
              <Spacer minLength={6} />
              <Text
                font={11}
                fontWeight="medium"
                monospacedDigit
                foregroundStyle={item.color ?? C.t1}
                lineLimit={1}
                minScaleFactor={0.7}
              >
                {item.value}
              </Text>
            </HStack>
          )
        })}
      </VStack>

      <HStack spacing={6}>
        <Text font={9.5} foregroundStyle={snapshot?.stale ? C.amber : C.t3} lineLimit={1}>
          {snapshot?.stale
            ? `⚠ ${snapshot.error || '当前显示缓存数据'}`
            : `上传 ${formatBytesCompact(data.upload)} · 下载 ${formatBytesCompact(data.download)}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={9.5} monospacedDigit foregroundStyle={C.t3} lineLimit={1}>
          {snapshot?.fetchedAt ? `同步 ${formatClock(snapshot.fetchedAt)}` : ''}
        </Text>
      </HStack>
    </RootBox>
  )
}

function LockPreview({
  inApp,
  radius,
  children,
}: {
  inApp: boolean
  radius: number
  children?: VirtualNode | VirtualNode[]
}): VirtualNode {
  if (!inApp) return <ZStack>{children}</ZStack>
  return (
    <ZStack
      frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}
      background={<RoundedRectangle cornerRadius={radius} fill="#3A3A3C" />}
      clipShape={{ type: 'rect', cornerRadius: radius }}
    >
      {children}
    </ZStack>
  )
}

function LockCircular({
  data,
  settings,
  inApp,
}: {
  data: SntpData
  settings: SntpSettings
  inApp: boolean
}): VirtualNode {
  const ratio = computeRatio(data, settings.progressMode)
  return (
    <LockPreview inApp={inApp} radius={38}>
      <ZStack>
        <AccessoryWidgetBackground />
        <Gauge
          value={ratio}
          min={0}
          max={1}
          label={<Text>{settings.progressMode === 'used' ? '已用' : '剩余'}</Text>}
          currentValueLabel={
            <Text fontDesign="rounded" monospacedDigit>
              {data.total > 0 ? String(Math.round(ratio * 100)) : '∞'}
            </Text>
          }
          gaugeStyle="accessoryCircularCapacity"
        />
      </ZStack>
    </LockPreview>
  )
}

function LockRect({
  data,
  settings,
  inApp,
}: {
  data: SntpData
  settings: SntpSettings
  inApp: boolean
}): VirtualNode {
  const { title } = resolveDisplay(data, settings)
  const ratio = computeRatio(data, settings.progressMode)
  const fg = inApp ? '#FFFFFF' : undefined
  const dim = inApp ? 'rgba(255,255,255,0.78)' : undefined

  return (
    <LockPreview inApp={inApp} radius={14}>
      <VStack
        alignment="leading"
        spacing={2}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}
        padding={inApp ? { horizontal: 10 } : 0}
      >
        <HStack spacing={4}>
          <Text font={11} lineLimit={1} foregroundStyle={dim}>
            {title}
          </Text>
          <Spacer minLength={2} />
          <Text font={10.5} lineLimit={1} foregroundStyle={dim}>
            {expirySummary(data)}
          </Text>
        </HStack>
        <Text
          font={18}
          fontWeight="semibold"
          fontDesign="rounded"
          monospacedDigit
          lineLimit={1}
          minScaleFactor={0.6}
          foregroundStyle={fg}
        >
          {`剩 ${formatBytes(data.remaining)}`}
        </Text>
        {data.total > 0 ? (
          <Gauge
            value={ratio}
            min={0}
            max={1}
            label={<Text>{settings.progressMode === 'used' ? '已用' : '剩余'}</Text>}
            gaugeStyle="accessoryLinearCapacity"
          />
        ) : null}
      </VStack>
    </LockPreview>
  )
}

function LockInline({
  data,
  settings,
  inApp,
}: {
  data: SntpData
  settings: SntpSettings
  inApp: boolean
}): VirtualNode {
  const text = `剩 ${formatBytesCompact(data.remaining)} · ${expirySummary(data)}`
  return (
    <Text
      lineLimit={1}
      foregroundStyle={inApp ? '#FFFFFF' : undefined}
      padding={inApp ? 8 : 0}
      background={inApp ? <RoundedRectangle cornerRadius={8} fill="#3A3A3C" /> : undefined}
    >
      {text}
    </Text>
  )
}

export function SntpWidgetView({
  snapshot,
  settings,
  family,
  inApp = false,
  previewData,
}: {
  snapshot: SntpSnapshot | null
  settings: SntpSettings
  family: WidgetFamilyName
  inApp?: boolean
  previewData?: SntpData
}): VirtualNode {
  const data = previewData ?? snapshot?.data
  const { title, icon, accent } = resolveDisplay(data, settings)

  if (!data) {
    return (
      <EmptyWidget
        inApp={inApp}
        family={family}
        title={title}
        icon={icon}
        accent={accent}
        message={snapshot?.error || '打开 SNTP 订阅面板配置链接'}
      />
    )
  }

  switch (family) {
    case 'systemSmall':
      return <SmallWidget data={data} snapshot={snapshot} settings={settings} inApp={inApp} />
    case 'systemMedium':
      return <MediumWidget data={data} snapshot={snapshot} settings={settings} inApp={inApp} />
    case 'systemLarge':
      return <LargeWidget data={data} snapshot={snapshot} settings={settings} inApp={inApp} />
    case 'accessoryCircular':
      return <LockCircular data={data} settings={settings} inApp={inApp} />
    case 'accessoryRectangular':
      return <LockRect data={data} settings={settings} inApp={inApp} />
    case 'accessoryInline':
      return <LockInline data={data} settings={settings} inApp={inApp} />
  }
}
