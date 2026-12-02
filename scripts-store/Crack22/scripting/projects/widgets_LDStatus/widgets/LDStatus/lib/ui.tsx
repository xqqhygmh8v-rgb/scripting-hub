import { Circle, HStack, Image, Spacer, Text, VStack, ZStack } from "scripting"
import { fmtNum, ratioOf } from "./model"
import type { Requirement } from "./model"

export const C = {
  bgTop: "#0F1218",
  bgBottom: "#1A1F2B",
  card: "rgba(255,255,255,0.045)",
  cardStrong: "rgba(255,255,255,0.075)",
  line: "rgba(255,255,255,0.085)",
  text: "#EEF1F7",
  muted: "rgba(238,241,247,0.50)",
  faint: "rgba(238,241,247,0.30)",
  track: "rgba(255,255,255,0.10)",
  accent: "#8B8CFF",
  ok: "#4AD8A8",
  warn: "#F2B65C",
  bad: "#FF7A8A",
}

export const BG = {
  gradient: [
    { color: C.bgTop, location: 0 },
    { color: C.bgBottom, location: 1 },
  ],
  startPoint: { x: 0.1, y: 0 },
  endPoint: { x: 0.9, y: 1 },
}

export function statusColor(r: Requirement): string {
  if (r.ok) return C.ok
  return r.reverse ? C.bad : C.accent
}

export function Ring(props: {
  pct: number
  size: number
  top: string
  bottom: string
  color?: string
  thickness?: number
  fontTop?: number
  fontBottom?: number
}) {
  const { pct, size } = props
  const lw = props.thickness ?? (size >= 88 ? 8 : size >= 68 ? 6.5 : 5.5)
  const value = Math.max(0.004, Math.min(1, pct))
  const color = props.color ?? C.accent
  const f1 = props.fontTop ?? Math.round(size * 0.23)
  const f2 = props.fontBottom ?? Math.max(8, Math.round(size * 0.125))
  return (
    <ZStack frame={{ width: size, height: size }} alignment="center">
      <Circle
        fill={"rgba(0,0,0,0)"}
        stroke={{
          shapeStyle: C.track,
          strokeStyle: { lineWidth: lw, lineCap: "round" },
        }}
        frame={{ width: size, height: size }}
      />
      <Circle
        trim={{ from: 0, to: value }}
        stroke={{
          shapeStyle: color,
          strokeStyle: { lineWidth: lw, lineCap: "round" },
        }}
        frame={{ width: size, height: size }}
        rotationEffect={-90}
      />
      <VStack spacing={0} alignment="center">
        <Text
          font={f1}
          fontWeight="semibold"
          fontDesign="rounded"
          foregroundStyle={C.text}
        >
          {props.top}
        </Text>
        <Text
          font={f2}
          fontWeight="medium"
          fontDesign="rounded"
          foregroundStyle={C.muted}
        >
          {props.bottom}
        </Text>
      </VStack>
    </ZStack>
  )
}

export function LevelChip(props: { level: number; short: string; font?: number }) {
  const f = props.font ?? 9
  return (
    <HStack
      spacing={4}
      padding={{ horizontal: 6, vertical: 2.5 }}
      background={"rgba(139,140,255,0.16)"}
      cornerRadius={5}
    >
      <Image
        systemName="shield.lefthalf.filled"
        resizable
        scaleToFit
        frame={{ width: f + 2, height: f + 2 }}
        foregroundStyle={C.accent}
      />
      <Text font={f + 0.5} fontWeight="semibold" foregroundStyle={C.accent}>
        {`TL${props.level} · ${props.short}`}
      </Text>
    </HStack>
  )
}

/** 两行式指标：名称 + 当前/目标，下面一条细进度 */
export function MetricBlock(props: {
  r: Requirement
  barWidth: number
  font?: number
  spacing?: number
}) {
  const { r, barWidth } = props
  const color = statusColor(r)
  const ratio = Math.max(0.02, Math.min(1, ratioOf(r)))
  const f = props.font ?? 10
  return (
    <VStack spacing={props.spacing ?? 4} alignment="leading">
      <HStack spacing={4} alignment="center">
        <Text
          font={f}
          foregroundStyle={r.ok ? C.muted : C.text}
          lineLimit={1}
        >
          {r.name}
        </Text>
        <Spacer />
        <Text font={f - 0.5} fontWeight="medium" fontDesign="rounded" foregroundStyle={color}>
          {fmtNum(r.current)}
        </Text>
        <Text font={f - 1} foregroundStyle={C.faint} fontDesign="rounded">
          {`/${fmtNum(r.required)}`}
        </Text>
      </HStack>
      <ZStack
        frame={{ width: barWidth, height: 3 }}
        alignment="leading"
      >
        <HStack frame={{ width: barWidth, height: 3 }} background={C.track} cornerRadius={1.5} />
        <HStack
          frame={{ width: Math.max(1.5, barWidth * ratio), height: 3 }}
          background={color}
          cornerRadius={1.5}
        />
      </ZStack>
    </VStack>
  )
}

/** 单行紧凑指标（中组件右栏 / 大组件次要信息） */
export function MetricLine(props: { r: Requirement; width: number; font?: number }) {
  const { r, width } = props
  const color = statusColor(r)
  const ratio = Math.max(0.03, Math.min(1, ratioOf(r)))
  const f = props.font ?? 10
  return (
    <HStack spacing={6} alignment="center">
      <Text font={f} foregroundStyle={r.ok ? C.muted : C.text} lineLimit={1}>
        {r.name}
      </Text>
      <Spacer />
      <Text font={f - 0.5} fontDesign="rounded" foregroundStyle={color} fontWeight="medium">
        {`${fmtNum(r.current)}/${fmtNum(r.required)}`}
      </Text>
      <ZStack frame={{ width: 26, height: 3 }} alignment="leading">
        <HStack frame={{ width: 26, height: 3 }} background={C.track} cornerRadius={1.5} />
        <HStack
          frame={{ width: Math.max(1.5, 26 * ratio), height: 3 }}
          background={color}
          cornerRadius={1.5}
        />
      </ZStack>
    </HStack>
  )
}
