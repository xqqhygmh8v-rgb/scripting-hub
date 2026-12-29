import { Canvas, HStack, Rectangle, Spacer, Text, VStack, ZStack } from "scripting"
import type { DisplayData } from "./goals"

import type { Palette } from "./appearance"

import { layout } from "./layout"
import type { Layout } from "./layout"
import { drawArtwork } from "./draw"


type Parts = { l: Layout, p: Palette }

// Retain the per-widget Parameter as the engraving, including upright Chinese.
function Engraving({ l, p }: Parts) {
  const { text, vertical, x, y, extent, font } = l.signature
  const s = l.scale
  const upright = vertical && /^[\u3400-\u9FFF\uF900-\uFAFF]+$/.test(text)
  const latin = /[A-Za-z\u00C0-\u024F]/.test(text)
  const rule = (extent > 100 ? 8 : 4) * s
  const gap = 3 * s
  const size = (latin ? font : font - 1) * s
  const limit = Math.floor((extent - 2 * (rule + gap) / s) / 14)
  const column = text.length > limit ? text.slice(0, limit - 1) + "⋮" : text
  const mark = (key: string) => <Rectangle key={key} fill={p.muted} opacity={0.64}
    frame={{ width: upright ? 0.7 : rule, height: upright ? rule : 0.7 }} />
  // Rotation is applied after layout, so anchor the original horizontal bounds.
  const width = (upright ? 16 : extent) * s
  const height = (upright ? extent : 18) * s
  return (
    <ZStack frame={{ width, height }}
      offset={{ x: l.dx + s * x - width / 2, y: l.dy + s * y - height / 2 }}
      accessibilityElement="ignore" accessibilityLabel={text}>
      {upright ? (
        <VStack spacing={gap}>
          {mark("top")}
          <VStack spacing={s}>
            {Array.from(column).map((char, i) => (
              <Text key={String(i)} font={11 * s} fontWeight="medium" foregroundStyle={p.muted}
                frame={{ width: 15 * s, height: 13 * s }} lineLimit={1}>{char}</Text>
            ))}
          </VStack>
          {mark("bottom")}
        </VStack>
      ) : (
        <HStack spacing={gap} frame={{ width, height }}
          rotationEffect={{ degrees: vertical ? -90 : 0, anchor: "center" }}>
          {mark("start")}
          <Text font={latin ? { name: "Georgia-Italic", size } : size}
            fontWeight={latin ? undefined : "medium"} foregroundStyle={p.muted}
            kerning={latin ? 0 : 0.6 * s} lineLimit={1} minScaleFactor={0.62}
            allowsTightening truncationMode="tail">{text}</Text>
          {mark("end")}
        </HStack>
      )}
    </ZStack>
  )
}

function Readings({ l, p }: Parts) {
  const s = l.scale
  return (
    <ZStack alignment="topLeading" frame={{ width: l.width, height: l.height, alignment: "topLeading" }}>
      {l.items.map(m => (
        <HStack key={m.key} spacing={2.6 * s} alignment="lastTextBaseline"
          frame={{ width: m.width * s, height: 27 * s, alignment: "leading" }}
          offset={{ x: l.dx + m.x * s, y: l.dy + (m.baseline - 13.5 - m.numberSize * 0.34) * s }}
          accessibilityElement="ignore" accessibilityLabel={m.label} accessibilityValue={m.description}>
          <Text font={m.numberSize * s} fontWeight={m.current == null ? "medium" : "semibold"}
            foregroundStyle={m.color} fontDesign="rounded" monospacedDigit kerning={-0.35 * s}
            lineLimit={1} minScaleFactor={0.50} allowsTightening>{m.value}</Text>
          {l.rows && <Spacer minLength={0} />}
          {m.showGoal && <Text font={m.goalSize * s} fontWeight="medium" monospacedDigit
            foregroundStyle={p.muted} lineLimit={1} fixedSize>{(l.rows ? "/ " : "/") + m.goal}</Text>}
          <Text font={m.unitSize * s} fontWeight="medium" foregroundStyle={p.muted}
            lineLimit={1} fixedSize>{m.unit}</Text>
        </HStack>
      ))}
      {l.signature.text ? <Engraving l={l} p={p} /> : null}
    </ZStack>
  )
}

function ChartLabels({ l, p }: Parts) {
  const s = l.scale
  return (
    <ZStack alignment="topLeading" frame={{ width: l.width, height: l.height, alignment: "topLeading" }}>
      {l.items.map(m => (
        <HStack key={m.key} spacing={2} alignment="lastTextBaseline"
          offset={{ x: l.dx + l.chartX * s, y: l.dy + (m.chartBaseline - 13) * s }}
          frame={{ width: l.chartWidth * s, height: 18 * s, alignment: "leading" }}>
          <Text font={l.labelSize * s} fontWeight="semibold" foregroundStyle={p.ink}
            lineLimit={1}>{m.label}</Text>
          {m.noChart && <Spacer minLength={0} />}
          {m.noChart && <Text font={10.55 * s} foregroundStyle={p.muted} lineLimit={1}>暂无记录</Text>}
        </HStack>
      ))}
      {l.ticks.map(t => (
        <Text key={t.label} font={l.tickSize * s} fontWeight="medium" lineLimit={1}
          foregroundStyle={p.muted} frame={{ width: 31 * s, height: 15 * s, alignment: t.align }}
          offset={{ x: l.dx + (t.x - (t.align === "leading" ? 0 : t.align === "center" ? 15.5 : 31)) * s,
            y: l.dy + 144.3 * s }}>{t.label}</Text>
      ))}
    </ZStack>
  )
}

// Shared by the live widget and the fixed-size, sample-only thumbnail renderer.
export type FaceProps = {
  data: DisplayData, p: Palette, size: { width:number, height:number }, medium: boolean,
  caption?: string, clearBackground?: boolean, preview: boolean, dynamicTypeSize: string
}
export function CanvasFace({ data, p, size, medium, caption, clearBackground, preview, dynamicTypeSize }: FaceProps) {
  const accessibility = dynamicTypeSize?.startsWith("accessibility")
  const large = accessibility || ["xLarge", "xxLarge", "xxxLarge"].includes(dynamicTypeSize)
  const l = layout(data, p, size.width, size.height, medium, caption, accessibility, large)
  // Transparent and blur modes never cover the host's background.
  return (
    <ZStack alignment="topLeading" frame={{ width: size.width, height: size.height }}
      widgetBackground={clearBackground || preview ? undefined : p.background}
      shadow={clearBackground ? { color: p.halo, radius: 1, x: 0, y: 0 } : undefined}>
      <Canvas key={l.key} opaque={false} frame={{ width: size.width, height: size.height }}
        accessibilityHidden widgetAccentable draw={ctx => drawArtwork(ctx, l, p)} />
      <Readings l={l} p={p} />
      {medium ? <ChartLabels l={l} p={p} /> : null}
    </ZStack>
  )
}

