import { Canvas, SVG, Text, VStack, ZStack } from "scripting"
import type { DisplayData } from "./goals"
import type { Palette } from "./appearance"
import type { previewInk } from "./draw"
import type { sceneFromPaint } from "./vectorScene"
import type { NativeLabel } from "./vectorScene"
import type { CanvasSvgLayer } from "./svgCanvas"

function Label({ m, scale }: { m: NativeLabel, scale: number }) {
  const size = m.size * scale
  const offset = { x: m.x * scale, y: m.y * scale }
  const width = m.width * scale, height = m.height * scale
  if (m.upright) {
    return (
      <VStack spacing={0} offset={offset} frame={{ width, height }}>
        {Array.from(m.text).map((char, i) =>
          <Text key={String(i)} font={size} foregroundStyle={m.fill}
            frame={{ width, height: size * 1.16 }}>{char}</Text>)}
      </VStack>
    )
  }
  const serif = m.family === "book" || m.family === "classic" || m.family === "song" || m.family === "kai"
  const font = m.family === "book" && /[A-Za-z]/.test(m.text)
    ? { name: m.italic ? "Georgia-Italic" : "Georgia", size } : size
  const design = serif ? "serif" : m.family === "mono" ? "monospaced" : m.family === "round" ? "rounded" : "default"
  const weight = m.weight >= 680 ? "bold" : m.weight >= 580 ? "semibold" : m.weight >= 490 ? "medium" : "regular"
  const alignment = m.align === "middle" ? "center" : m.align === "end" ? "trailing" : "leading"
  const text = (
    <Text font={font} fontWeight={weight} fontDesign={typeof font === "number" ? design : undefined}
      italic={typeof font === "number" && m.italic} monospacedDigit={m.family === "num"}
      foregroundStyle={m.fill} kerning={m.tracking * scale}
      lineLimit={1} minScaleFactor={m.caption ? 0.65 : 0.48} allowsTightening truncationMode="tail"
      frame={{ width, height, alignment }} offset={m.rotation ? undefined : offset}
      rotationEffect={m.rotation ? { degrees: m.rotation, anchor: "center" } : undefined}>
      {m.text}
    </Text>
  )
  // Position the rotated run after rotating it about its own centre.
  return m.rotation ? <ZStack frame={{width,height}} offset={offset}>{text}</ZStack> : text
}

export type VectorProps = {
  data: DisplayData, p: Palette, medium: boolean, width: number, height: number,
  caption?: string, clear?: boolean, preview: boolean
}

export function VectorFace({ data, p, medium, width, height, clear, preview, scene, pen, layers, pixelAligned }: VectorProps & {scene:ReturnType<typeof sceneFromPaint>, pen?:ReturnType<typeof previewInk>, layers?:CanvasSvgLayer[], pixelAligned?:boolean}) {
  const key = [p.id, data.updatedAt, medium, data.goals.steps, data.goals.sleepMinutes, data.goals.waterMl].join("-")
  const scale = Math.min(width / scene.width, height / scene.height)
  const frame = { width: scene.width * scale, height: scene.height * scale }
  return (
    <ZStack frame={{ width, height }} widgetBackground={clear || preview ? undefined : p.background}
      accessibilityElement="ignore" accessibilityLabel={scene.spoken}
      shadow={clear ? { color: p.halo, radius: 1, x: 0, y: 0 } : undefined}>
      <ZStack alignment="topLeading" frame={frame}>
                {layers ? layers.map((layer,i)=><Canvas key={key+"-"+i} frame={frame} opaque={false} opacity={layer.opacity}
          draw={c=>{let pixels=1;try{const s=pixelAligned?Device.screen.scale:1;if(Number.isFinite(s)&&s>0&&s<=4)pixels=s}catch{};layer.draw(c,scale,pixels)}} accessibilityHidden widgetAccentable />)
          : pen ? <Canvas key={key} frame={frame} opaque={false} draw={c=>pen.draw(c,scale)}
          accessibilityHidden widgetAccentable /> : <SVG key={key} code={scene.code}
          resizable antialiased renderingMode="original" frame={frame}
          accessibilityHidden widgetAccentable />}
        {scene.labels.map((m, i) => <Label key={String(i)} m={m} scale={scale} />)}
      </ZStack>
    </ZStack>
  )
}
