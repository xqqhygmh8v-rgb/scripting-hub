import { Circle, Rectangle, ZStack } from "scripting"
import type { Color, LinearGradient } from "scripting"
import type { Tone, Surface, Palette } from "./appearance"

// Wallpaper shapes are only a stand-in for the host's transparent/blurred modes.
export function PreviewBackdrop({ tone, surface, p }: { tone: Tone; surface: Surface; p: Palette }) {
  if (surface === "standard") return <Rectangle fill={p.background} accessibilityHidden />
  const dark = tone === "dark"
  const wallpaper: LinearGradient = {
    colors: dark ? ["#17273E", "#30405D", "#233247"] : ["#DEE8F7", "#FCF1E9", "#D9E7EE"],
    startPoint: "topLeading", endPoint: "bottomTrailing",
  }
  const upper: Color = dark ? "#344A69" : "#C2D9E9"
  const lower: Color = dark ? "#483752" : "#F1D4DD"
  return (
    <ZStack accessibilityHidden allowsHitTesting={false}>
      <Rectangle fill={wallpaper} />
      <ZStack blur={surface === "blur" ? 6 : undefined}>
        <Circle fill={upper} frame={{ width: 152, height: 152 }} offset={{ x: 58, y: -60 }} />
        <Circle fill={lower} frame={{ width: 100, height: 100 }} offset={{ x: -65, y: 66 }} />
      </ZStack>
      {surface === "blur" ? <Rectangle fill="thinMaterial" opacity={0.72} /> : null}
    </ZStack>
  )
}
