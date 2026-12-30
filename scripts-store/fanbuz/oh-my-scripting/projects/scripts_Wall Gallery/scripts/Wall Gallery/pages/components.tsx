import {
  Button, EmptyView, HStack, Image, LazyVStack, ProgressView, Rectangle, ScrollView, Spacer, Text, VStack, ZStack,
  useEffect, useMemo, useState,
} from "scripting"
import type { Color } from "scripting"
import { canvasLabel, colorNames, nameOf, t } from "../i18n"
import { displayRatio, naturalVariant, previewSize, sharpen, thumbnail } from "../media"
import { CANVASES, PALETTE } from "../presets"
import { FAV_THUMBS, pathIfPresent } from "../store"
import type { CanvasPreset, Favorite, GalleryActions, Variant, Wallpaper } from "../types"

export const INK = "rgba(11, 13, 18, 1)"
export const ACCENT = "rgba(255, 255, 255, 0.94)"
export const MUTED = "rgba(255, 255, 255, 0.56)"
export const FILL = { maxWidth: "infinity", maxHeight: "infinity" } as const
export const CORNERS = { type: "rect", cornerRadius: 20, style: "continuous" } as const
export const CARD_SHADOW = { color: "rgba(0, 0, 0, 0.52)", radius: 22, x: 0, y: 12 } as const
export const GRID_SHADOW = { color: "rgba(0, 0, 0, 0.30)", radius: 9, x: 0, y: 4 } as const
export const DRAG_SHADOW = { color: "rgba(0, 0, 0, 0.28)", radius: 8, x: 0, y: 4 } as const
export const BUTTON_SHADOW = { color: "rgba(0, 0, 0, 0.44)", radius: 14, x: 0, y: 8 } as const

export type CardShadow = { readonly color: Color; readonly radius: number; readonly x: number; readonly y: number }

export const displayFont = (size: number) => ({ name: "HiraginoSansGB-W6", size }) as const
export const numberFont = (size: number) => ({ name: "DINCondensed-Bold", size }) as const

export function supportsGlass(): boolean {
  return parseInt(Device.systemVersion, 10) >= 26 && typeof (globalThis as unknown as { UIGlass?: { regular?: () => unknown } }).UIGlass?.regular === "function"
}

export function glassOrMaterial(shape: "capsule" | typeof CORNERS) {
  if (supportsGlass()) {
    const glass = (globalThis as unknown as { UIGlass: { regular: () => unknown } }).UIGlass.regular()
    return { glassEffect: { glass, shape } } as Record<string, unknown>
  }
  return { background: { style: "ultraThinMaterial", shape } } as Record<string, unknown>
}

export function IconButton({ icon, label, action, disabled = false, tint }: {
  icon: string; label: string; action: () => void; disabled?: boolean; tint?: Color
}) {
  return <Button buttonStyle="plain" accessibilityLabel={label} disabled={disabled} action={action}>
    <Image systemName={icon} font="body" frame={{ width: 44, height: 44 }}
      background={disabled ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.11)"} clipShape="circle"
      shadow={disabled ? undefined : BUTTON_SHADOW}
      contentShape="circle" foregroundStyle={disabled ? "rgba(255,255,255,0.34)" : tint ?? "white"} />
  </Button>
}

export function Header({ title, close }: { title: string; close: () => void }) {
  return <HStack alignment="bottom" padding={{ leading: 20, trailing: 14, top: 8, bottom: 10 }}>
    <Text font={displayFont(29)} kerning={-0.6} foregroundStyle="white">{title}</Text>
    <Spacer />
    <IconButton icon="xmark" label={t.close} action={close} />
  </HStack>
}

export function Message({ title, icon = "photo.artframe", action, label = t.retry }: {
  title: string; icon?: string; action?: () => void; label?: string
}) {
  return <VStack spacing={11} frame={{ maxWidth: "infinity" }} padding={24}>
    <Image systemName={icon} font="title2" foregroundStyle={MUTED} />
    <Text font="callout" foregroundStyle="white" multilineTextAlignment="center">{title}</Text>
    {action ? <Button title={label} action={action} tint={ACCENT} /> : <EmptyView />}
  </VStack>
}

export function Chip({ label, selected, action }: { label: string; selected: boolean; action: () => void }) {
  return <Button action={action} buttonStyle="plain" accessibilityLabel={label}>
    <Text font="subheadline" fontWeight={selected ? "semibold" : "medium"}
      foregroundStyle={selected ? INK : "rgba(255,255,255,0.78)"} padding={{ horizontal: 14, vertical: 8 }}
      background={selected ? ACCENT : "rgba(255,255,255,0.09)"} clipShape="capsule"
      shadow={selected ? BUTTON_SHADOW : undefined}>{label}</Text>
  </Button>
}

export function CanvasChips({ value, onChange }: { value: CanvasPreset; onChange: (value: CanvasPreset) => void }) {
  return <ScrollView axes="horizontal" scrollIndicator="never">
    <HStack spacing={8}>{CANVASES.map((canvas) =>
      <Chip key={canvas} label={canvasLabel[canvas]} selected={canvas === value} action={() => onChange(canvas)} />)}</HStack>
  </ScrollView>
}

export function ColorStrip({ colors = PALETTE, selected, onChange, clear = false }: {
  colors?: string[]; selected?: string; onChange: (color?: string) => void; clear?: boolean
}) {
  return <ScrollView axes="horizontal" scrollIndicator="never">
    <HStack spacing={4}>
      {clear ? <IconButton icon="circle.slash" label={t.anyColor} disabled={!selected} action={() => onChange()} /> : null}
      {colors.map((color, index) => <Button key={`${color}-${index}`} buttonStyle="plain"
        accessibilityLabel={colorNames[color] ?? `#${color}`} action={() => onChange(color)}>
        <ZStack frame={{ width: 39, height: 44 }} contentShape="rect">
          {selected === color ? <Rectangle fill="rgba(255,255,255,0.9)" frame={{ width: 31, height: 31 }} clipShape="circle" /> : null}
          <Rectangle fill={`#${color}`} frame={{ width: selected === color ? 24 : 28, height: selected === color ? 24 : 28 }}
            clipShape="circle" shadow={{ color: "rgba(0,0,0,0.42)", radius: 6, x: 0, y: 3 }} />
        </ZStack>
      </Button>)}
    </HStack>
  </ScrollView>
}

export function ArtCard({
  wallpaper, width, height, active = true, sharp = false, eager = false, action, favorite,
  variant = naturalVariant(wallpaper), cardShadow = GRID_SHADOW,
}: {
  wallpaper: Wallpaper; width: number; height?: number; active?: boolean; sharp?: boolean; eager?: boolean
  action?: (preview?: string) => void; favorite?: Favorite; variant?: Variant; cardShadow?: CardShadow | null
}) {
  const local = favorite?.variant === variant || !favorite?.variant ? pathIfPresent(FAV_THUMBS, favorite?.thumb) : undefined
  const [visible, setVisible] = useState(eager)
  const [loaded, setLoaded] = useState<{ key: string; path: string } | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const cardHeight = height ?? Math.round(width / displayRatio(wallpaper, variant))
  const size = previewSize(wallpaper, width * Math.min(3, Device.screen.scale), variant, 1550)
  const key = `${wallpaper.id}/${variant}/${size.width}x${size.height}`

  useEffect(() => {
    if (local || !visible || !active) return
    const cancel = new AbortController()
    setFailed(false)
    const show = (path: string) => {
      if (!cancel.signal.aborted) {
        setLoaded((current) => current?.key === key && current.path === path ? current : { key, path })
      }
    }
    void (async () => {
      await thumbnail(wallpaper, size, cancel.signal, variant, eager ? "high" : "normal").then(show).catch(() => {
        if (!cancel.signal.aborted) setFailed(true)
      })
      if (!sharp || cancel.signal.aborted) return
      const path = await sharpen(wallpaper, size, cancel.signal).catch(() => undefined)
      if (path) show(path)
    })()
    return () => cancel.abort()
  }, [key, visible, sharp, active, local, eager, retry])

  const path = local ?? (loaded?.key === key ? loaded.path : undefined)
  const frame = { width, height: cardHeight }
  const canRetry = failed && !path && !!action
  return <Rectangle fill="rgba(255,255,255,0.07)" frame={frame}
    overlay={path ? <Image filePath={path} resizable scaleToFill frame={frame} clipped />
      : canRetry ? <Image systemName="arrow.clockwise" foregroundStyle={MUTED} />
      : eager ? <ProgressView tint="white" /> : <EmptyView />}
    clipShape={CORNERS} shadow={cardShadow ?? undefined} contentShape="rect"
    onTapGesture={canRetry ? () => setRetry(retry + 1) : action ? () => action(path) : undefined}
    accessibilityLabel={canRetry ? t.retry : nameOf(wallpaper)}
    onAppear={() => setVisible(true)} onDisappear={() => { if (!eager) setVisible(false) }} />
}

type CardSlot = { item: Wallpaper; favorite?: Favorite; variant: Variant; height: number }

export function Gallery({ items, width, active, open, favorites = [] }: {
  items: Wallpaper[]; width: number; active: boolean
  open: GalleryActions["open"]; favorites?: Favorite[]
}) {
  const gap = 11
  const portrait = Device.screen.height >= Device.screen.width
  const twoColumns = portrait && items.length > 1
  const columnWidth = twoColumns ? Math.max(1, Math.floor((width - gap) / 2)) : width

  const layout = useMemo(() => {
    const records = new Map(favorites.map((favorite) => [favorite.wallpaper.id, favorite]))
    const toSlot = (item: Wallpaper): CardSlot => {
      const favorite = records.get(item.id)
      const variant = favorite?.variant ?? naturalVariant(item)
      const ratio = displayRatio(item, variant)
      const height = Math.round(Math.min(columnWidth / ratio, columnWidth * (portrait ? 2.2 : 0.63)))
      return { item, favorite, variant, height }
    }
    if (!twoColumns) return { twoColumns: false as const, list: items.map(toSlot) }
    const left: CardSlot[] = []
    const right: CardSlot[] = []
    const heights = [0, 0]
    for (const item of items) {
      const slot = toSlot(item)
      if (heights[0] <= heights[1]) {
        heights[0] += slot.height + gap
        left.push(slot)
      } else {
        heights[1] += slot.height + gap
        right.push(slot)
      }
    }
    return { twoColumns: true as const, left, right }
  }, [items, favorites, columnWidth, portrait, twoColumns])

  const renderSlot = (slot: CardSlot) => (
    <ArtCard key={slot.item.id} wallpaper={slot.item} width={columnWidth} height={slot.height}
      active={active} favorite={slot.favorite} variant={slot.variant}
      action={(path) => open(slot.item, items, slot.variant, path)} />
  )

  if (!layout.twoColumns) return <LazyVStack spacing={gap}>{layout.list.map(renderSlot)}</LazyVStack>
  return <HStack alignment="top" spacing={gap}>
    <LazyVStack spacing={gap}>{layout.left.map(renderSlot)}</LazyVStack>
    <LazyVStack spacing={gap}>{layout.right.map(renderSlot)}</LazyVStack>
  </HStack>
}
