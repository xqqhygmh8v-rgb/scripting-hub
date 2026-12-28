import {
  Button,
  Canvas,
  DragGesture,
  HStack,
  Image,
  RoundedRectangle,
  Spacer,
  Picker,
  SVG,
  Text,
  VStack,
  ZStack,
  useEffect,
  useRef,
  useState,
  type VirtualNode,
} from "scripting"
import { getBrandIconImage, TAB_SVG_TEMPLATE_CODE, type TabIconKey } from "../assets/icons"
import { uiText, type AppLocale } from "../l10n/index"
import { brandMarkRadius, LAYOUT, RADII, TYPOGRAPHY, type YoursPalette } from "./theme"

type GlassChild = VirtualNode | null | undefined | boolean

function normalizeChildren(children?: GlassChild | GlassChild[]): VirtualNode | VirtualNode[] | undefined {
  if (Array.isArray(children)) {
    return children.filter((c): c is VirtualNode => c != null && typeof c !== "boolean")
  }
  return children != null && typeof children !== "boolean" ? children : undefined
}

export function YoursTabIcon({ tabKey }: { tabKey: TabIconKey }) {
  return (
    <SVG
      code={TAB_SVG_TEMPLATE_CODE[tabKey]}
      renderingMode="template"
      antialiased={true}
    />
  )
}

const railItemHeight = 68
const railGap = 8
const railStep = railItemHeight + railGap

export function YoursSideRail({ tabs, selected, onSelect, palette, reduceMotion }: {
  tabs: readonly { key: TabIconKey; title: string }[]
  selected: string
  onSelect: (key: TabIconKey) => void
  palette: YoursPalette
  reduceMotion: boolean
}) {
  const [dragY, setDragY] = useState<number | null>(null)
  const clampY = (y: number) => Math.max(0, Math.min((tabs.length - 1) * railStep, y - railItemHeight / 2))
  const y = dragY ?? tabs.findIndex(item => item.key === selected) * railStep
  return (
    <VStack spacing={24} padding={{ top: 18 }} frame={{ width: 104 }}>
      <YoursBrandMark size={40} palette={palette} />
      <ZStack
        alignment="top"
        padding={4}
        glassEffect={{ glass: UIGlass.regular(), shape: { type: "rect", cornerRadius: 22 } }}
      >
        <RoundedRectangle
          cornerRadius={18}
          fill="clear"
          frame={{ width: 80, height: railItemHeight }}
          glassEffect={{
            glass: UIGlass.regular().tint(palette.accentSoft).interactive(true),
            shape: { type: "rect", cornerRadius: 18 },
          }}
          offset={{ x: 0, y }}
          animation={reduceMotion || dragY !== null ? undefined : { animation: Animation.easeOut(0.16), value: y }}
          allowsHitTesting={false}
        />
        <VStack
          spacing={railGap}
          simultaneousGesture={DragGesture({ minDistance: 6, coordinateSpace: "local" })
            .onChanged(({ location }) => setDragY(clampY(location.y)))
            .onEnded(({ location }) => {
              setDragY(null)
              onSelect(tabs[Math.round(clampY(location.y) / railStep)].key)
            })}
        >
          {tabs.map(({ key, title }, index) => (
            <Button key={key} buttonStyle="plain" action={() => onSelect(key)}>
              <VStack
                spacing={5}
                frame={{ width: 80, height: railItemHeight }}
                contentShape={{ type: "rect", cornerRadius: 18 }}
                foregroundStyle={index === Math.round(y / railStep) ? palette.accent : palette.muted}
              >
                <YoursTabIcon tabKey={key} />
                <Text font={12} fontWeight="semibold" lineLimit={1}>{title}</Text>
              </VStack>
            </Button>
          ))}
        </VStack>
      </ZStack>
      <Spacer />
    </VStack>
  )
}

export function YoursBrandMark({
  size = 40,
  palette,
}: {
  size?: number
  palette: YoursPalette
}) {
  const img = getBrandIconImage()
  const radius = brandMarkRadius(size)
  if (img) {
    return (
      <Image
        image={img}
        resizable={true}
        scaleToFill={true}
        frame={{ width: size, height: size }}
        clipShape={{ type: "rect", cornerRadius: radius, style: "continuous" }}
      />
    )
  }
  return (
    <ZStack
      frame={{ width: size, height: size }}
      background={palette.accent}
      clipShape={{ type: "rect", cornerRadius: radius, style: "continuous" }}
    >
      <Text font={Math.round(size * 0.45)} fontWeight="heavy" foregroundStyle="#FFFFFF">
        Y
      </Text>
    </ZStack>
  )
}

export function YoursGlassCard({
  children,
  padding = LAYOUT.cardPadding,
  radius = RADII.card,
  glass = false,
  interactive = false,
  palette,
}: {
  children?: GlassChild | GlassChild[]
  padding?: number
  radius?: number
  glass?: boolean
  interactive?: boolean
  palette: YoursPalette
}) {
  const normalized = normalizeChildren(children)
  if (glass) {
    return (
      <VStack
        alignment="leading"
        spacing={LAYOUT.compactGap}
        padding={padding}
        glassEffect={{
          glass: interactive ? UIGlass.regular().interactive(true) : UIGlass.regular(),
          shape: { type: "rect", cornerRadius: radius, style: "continuous" },
        }}
      >
        {normalized}
      </VStack>
    )
  }
  return (
    <VStack
      alignment="leading"
      spacing={LAYOUT.compactGap}
      padding={padding}
      background={palette.surface}
      clipShape={{ type: "rect", cornerRadius: radius, style: "continuous" }}
      overlay={
        <RoundedRectangle
          cornerRadius={radius}
          style="continuous"
          fill="clear"
          stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.5 } }}
          allowsHitTesting={false}
        />
      }
    >
      {normalized}
    </VStack>
  )
}

export function YoursGlassTabs<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: readonly { value: T; label: string }[]
  selected: T
  onSelect: (value: T) => void
}) {
  return (
    <Picker
      title=""
      value={selected}
      onChanged={(value: string) => {
        const option = options.find((item) => item.value === value)
        if (option && option.value !== selected) onSelect(option.value)
      }}
      pickerStyle="segmented"
      frame={{ maxWidth: "infinity" }}
    >
      {options.map(({ value, label }) => <Text key={value} tag={value}>{label}</Text>)}
    </Picker>
  )
}

/**
 * Hold-to-confirm destructive action button faithful to Flutter yours_hold_button.dart:
 * - Left-to-right fill progress bar over `durationMs` (default 850ms)
 * - Cancels if dragged > 16pt or released early, animating back + horizontal shake + temporary hint
 * - HapticFeedback.lightImpact() on start, mediumImpact() on confirm
 */
export function YoursHoldButton({
  title,
  holdHint,
  durationMs = 850,
  danger = true,
  expand = true,
  locale = "zh",
  onConfirm,
  palette,
}: {
  title: string
  holdHint?: string
  durationMs?: number
  danger?: boolean
  expand?: boolean
  locale?: AppLocale
  onConfirm: () => void
  palette: YoursPalette
}) {
  const [progress, setProgress] = useState(0)
  const [showingHint, setShowingHint] = useState(false)
  const [shakeX, setShakeX] = useState(0)
  const activeRef = useRef(false)
  const completedRef = useRef(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shakeTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  const resolvedHint =
    holdHint ?? uiText(locale, "请长按不放以确认", "Hold to confirm", "長押しして確定")
  const toneColor = danger ? palette.danger : palette.fg
  const fillColor = danger
    ? palette.brightness === "light"
      ? "rgba(201, 74, 58, 0.16)"
      : "rgba(237, 59, 77, 0.16)"
    : palette.brightness === "light"
      ? "rgba(216, 111, 50, 0.16)"
      : "rgba(232, 121, 58, 0.16)"

  function clearShakeTimers() {
    for (const id of shakeTimersRef.current) {
      clearTimeout(id)
    }
    shakeTimersRef.current = []
  }

  function clearTimers() {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current)
      hintTimerRef.current = null
    }
    clearShakeTimers()
  }

  useEffect(() => () => clearTimers(), [])

  function triggerShakeAndHint() {
    setShowingHint(true)
    clearShakeTimers()
    const offsets = [-7, 7, -5, 4, -2, 0]
    shakeTimersRef.current = offsets.map((dx, i) => setTimeout(() => setShakeX(dx), i * 50))
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current)
    hintTimerRef.current = setTimeout(() => {
      setShowingHint(false)
    }, 1600)
  }

  function startHold() {
    if (activeRef.current) return
    activeRef.current = true
    completedRef.current = false
    setShowingHint(false)
    const startedAt = Date.now()
    HapticFeedback.lightImpact()
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = setInterval(() => {
      if (!activeRef.current) return
      const ratio = Math.min(1, (Date.now() - startedAt) / durationMs)
      setProgress(ratio)
      if (ratio >= 1 && !completedRef.current) {
        completedRef.current = true
        activeRef.current = false
        if (intervalRef.current) {
          clearInterval(intervalRef.current)
          intervalRef.current = null
        }
        HapticFeedback.mediumImpact()
        onConfirm()
        setProgress(0)
      }
    }, 24)
  }

  function cancelHold(showHint: boolean) {
    if (!activeRef.current) return
    activeRef.current = false
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    setProgress(0)
    if (showHint && !completedRef.current) {
      triggerShakeAndHint()
    }
  }

  return (
    <HStack
      spacing={0}
      padding={{ horizontal: 20 }}
      frame={expand ? { maxWidth: "infinity", height: 50 } : { minWidth: 96, height: 50 }}
      background={
        <ZStack alignment="leading" background={palette.surface}>
          <Canvas
            opaque={false}
            allowsHitTesting={false}
            draw={(ctx, size) => {
              if (progress <= 0) return
              ctx.fillStyle = fillColor
              ctx.fillRect(0, 0, size.width * Math.min(1, progress), size.height)
            }}
          />
        </ZStack>
      }
      clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
      overlay={
        <RoundedRectangle
          cornerRadius={16}
          style="continuous"
          fill="clear"
          stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
          allowsHitTesting={false}
        />
      }
      contentShape={{ type: "rect", cornerRadius: 16 }}
      offset={{ x: shakeX, y: 0 }}
      animation={{ animation: Animation.easeOut(0.12), value: shakeX }}
      gesture={DragGesture({ minDistance: 0 })
        .onChanged((val) => {
          const dist = Math.hypot(val.translation.width, val.translation.height)
          if (dist > 16) {
            cancelHold(true)
            return
          }
          if (!activeRef.current && !completedRef.current) {
            startHold()
          }
        })
        .onEnded(() => {
          if (!completedRef.current) {
            cancelHold(true)
          }
          completedRef.current = false
        })}
    >
      {expand ? <Spacer /> : null}
      <Text
        font={TYPOGRAPHY.button}
        fontWeight="heavy"
        foregroundStyle={toneColor}
        lineLimit={1}
      >
        {showingHint ? resolvedHint : title}
      </Text>
      {expand ? <Spacer /> : null}
    </HStack>
  )
}

export function YoursMetricPill({
  label,
  value,
  palette,
  accent,
}: {
  label: string
  value: string
  palette: YoursPalette
  accent?: `#${string}`
}) {
  return (
    <VStack
      alignment="leading"
      spacing={2}
      padding={{ horizontal: 12, vertical: 8 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={palette.panel}
      clipShape={{ type: "rect", cornerRadius: RADII.compactInput, style: "continuous" }}
    >
      <Text font={TYPOGRAPHY.label} fontWeight="heavy" foregroundStyle={palette.muted}>
        {label}
      </Text>
      <Text
        font={TYPOGRAPHY.metric}
        fontWeight="heavy"
        foregroundStyle={accent ?? palette.fg}
        monospacedDigit={true}
      >
        {value}
      </Text>
    </VStack>
  )
}

export function YoursSectionSpacer() {
  return <RoundedRectangle cornerRadius={0} fill="clear" frame={{ height: 6 }} />
}
