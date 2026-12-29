import { EmptyView, HStack, Rectangle, Spacer, Text, VStack } from "scripting"
import { nameOf } from "../i18n"
import type { Wallpaper } from "../types"
import { CORNERS, displayFont, glassOrMaterial, MUTED } from "./components"

export function ToneDots({ wallpaper, size = 7 }: { wallpaper?: Wallpaper; size?: number }) {
  const tones = wallpaper?.colors.slice(0, 4).map((hex) => `#${hex}` as const) ?? []
  if (!tones.length) return <EmptyView />
  return <HStack spacing={5}>
    {tones.map((color, index) => <Rectangle key={index} fill={color} frame={{ width: size, height: size }}
      clipShape="circle" shadow={{ color: "rgba(0,0,0,0.45)", radius: 4, x: 0, y: 2 }}
      contentTransition="interpolate" />)}
  </HStack>
}

export function padIndex(index: number, total: number) {
  const safeIndex = Math.max(1, Math.min(total, index + 1))
  return `${String(safeIndex).padStart(2, "0")} / ${String(Math.max(1, total)).padStart(2, "0")}`
}

export function DeckCaption({ wallpaper }: { wallpaper: Wallpaper }) {
  return <VStack alignment="leading" spacing={5} padding={{ horizontal: 15, vertical: 12 }}
    frame={{ maxWidth: "infinity", alignment: "leading" }} {...glassOrMaterial(CORNERS)}>
    <HStack spacing={7}>
      <Text font="caption2" fontDesign="monospaced" foregroundStyle={MUTED}>{`${wallpaper.width} × ${wallpaper.height}`}</Text>
      <Spacer />
      <ToneDots wallpaper={wallpaper} />
    </HStack>
    <Text font={displayFont(16)} foregroundStyle="white" lineLimit={1}>{nameOf(wallpaper)}</Text>
  </VStack>
}
