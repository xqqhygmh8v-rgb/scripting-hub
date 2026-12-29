import {
  Button, EmptyView, GeometryReader, gradient, HStack, Image, LazyHStack, List, Menu,
  NavigationStack, ProgressView, Rectangle, ScrollView, Script, Section, Spacer, Text, VStack, ZStack,
  useCallback, useEffect, useMemo, useObservable, useRef, useState,
} from "scripting"
import { openSource, saveWallpaper, shareWallpaper } from "../actions"
import { haptic } from "../haptics"
import { nameOf, t } from "../i18n"
import { displayRatio, imagePalette, naturalVariant, readBitmap, screenPreviewPath } from "../media"
import { hexColor, nearestColor } from "../presets"
import { consumeViewerHint, FAV_THUMBS, findFavorite, pathIfPresent } from "../store"
import type { GalleryActions, Variant, ViewerSnapshot, Wallpaper } from "../types"
import { BUTTON_SHADOW, ColorStrip, displayFont, FILL, glassOrMaterial, IconButton, Message, numberFont } from "./components"
import { padIndex, ToneDots } from "./stage"

type Screen = { width: number; height: number }
type Simulation = "lock" | "home"
type SimState = { locked?: Simulation; pressed: boolean; choice: Simulation }
type Details = { wallpaper: Wallpaper; variant: Variant; colors: string[] }

const FALLBACK = "rgba(7, 12, 22, 1)"
const SCRIM = gradient("linear", {
  stops: [{ color: "rgba(0,0,0,0)", location: 0 }, { color: "rgba(0,0,0,0.87)", location: 1 }],
  startPoint: "top", endPoint: "bottom",
})
const IDLE: SimState = { pressed: false, choice: "lock" }

function useRole(selectionId: Observable<string>, index: number, indexMap: Map<string, number>) {
  const read = (id: string) => {
    const selected = indexMap.get(id)
    const distance = selected === undefined ? Infinity : Math.abs(selected - index)
    return distance === 0 ? "selected" : distance === 1 ? "adjacent" : "distant"
  }
  const [role, setRole] = useState(() => read(selectionId.value))
  useEffect(() => {
    const change = (id: string, previous: string) => {
      const next = read(id)
      if (next !== read(previous)) setRole(next)
    }
    setRole(read(selectionId.value))
    selectionId.subscribe(change)
    return () => selectionId.unsubscribe(change)
  }, [selectionId, index, indexMap])
  return role
}

function IconOutline({ size, round = false }: { size: number; round?: boolean }) {
  return <Rectangle fill="rgba(245,246,255,0.24)" frame={{ width: size, height: size }}
    clipShape={round ? "circle" : { type: "rect", cornerRadius: size * 0.23, style: "continuous" }} />
}

function Dock({ size, count }: { size: number; count: number }) {
  return <HStack spacing={size * 0.27} padding={size * 0.18} background="rgba(20,22,31,0.42)" clipShape="capsule">
    {Array.from({ length: count }, (_, index) => <IconOutline key={index} size={size} />)}
  </HStack>
}

function SimulationLayer({ mode, portrait, size }: { mode: Simulation; portrait: boolean; size: Screen }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined
    const msToNextMinute = Math.max(1000, (60 - new Date().getSeconds()) * 1000)
    const align = setTimeout(() => {
      setNow(new Date())
      interval = setInterval(() => setNow(new Date()), 60_000)
    }, msToNextMinute)
    return () => {
      clearTimeout(align)
      if (interval !== undefined) clearInterval(interval)
    }
  }, [])
  const timeText = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false })
  const dateString = now.toLocaleDateString(undefined, { month: "long", day: "numeric", weekday: "long" })
  const icon = Math.max(18, Math.min(size.width / 7.8, size.height / 10.5, 62))
  if (!portrait) return <VStack frame={FILL}>
    <HStack spacing={12} padding={{ horizontal: 15, vertical: 5 }} background="rgba(14,17,24,0.43)" foregroundStyle="white">
      <Image systemName="circle.grid.2x2.fill" font="caption" />
      <Spacer />
      <Text font="caption" monospacedDigit>{timeText}</Text>
    </HStack>
    <Spacer />
    <Dock size={Math.min(icon, 38)} count={7} />
    <Spacer minLength={16} frame={{ height: 16 }} />
  </VStack>
  if (mode === "lock") return <VStack spacing={2} frame={FILL} foregroundStyle="white"
    padding={{ horizontal: 25, top: Math.max(34, size.height * 0.13), bottom: Math.max(28, size.height * 0.07) }}>
    <Text font="title3" fontWeight="medium">{dateString}</Text>
    <Text font={numberFont(Math.min(112, Math.round(size.width * 0.27)))} kerning={1.2} monospacedDigit>{timeText}</Text>
    <Spacer />
    <HStack><IconOutline size={40} round /><Spacer /><IconOutline size={40} round /></HStack>
  </VStack>
  return <VStack spacing={Math.min(19, icon * 0.35)} frame={FILL}
    padding={{ horizontal: 16, top: Math.max(34, size.height * 0.13), bottom: Math.max(20, size.height * 0.05) }}>
    {Array.from({ length: 5 }, (_, row) =>
      <HStack key={row} spacing={Math.min(24, icon * 0.48)}>
        {Array.from({ length: 4 }, (_, column) => <IconOutline key={column} size={icon} />)}
      </HStack>)}
    <Spacer />
    <Dock size={icon} count={4} />
  </VStack>
}

function PageImage({ wallpaper, variant, size, primary, simulation, preview, onPreview, interact }: {
  wallpaper: Wallpaper; variant: Variant; size: Screen; primary: boolean; preview?: string
  simulation: Observable<SimState>; onPreview: (id: string, path?: string) => void
  interact: (wallpaper: Wallpaper, variant: Variant) => void
}) {
  const [low, setLow] = useState<string | undefined>(() => {
    if (preview && FileManager.existsSync(preview)) return preview
    const favorite = findFavorite(wallpaper.id)
    if (favorite && (favorite.variant ?? naturalVariant(wallpaper)) === variant) {
      return pathIfPresent(FAV_THUMBS, favorite.thumb)
    }
    return undefined
  })
  const [high, setHigh] = useState<string | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const ratio = displayRatio(wallpaper, variant)
  const dimensions = (scale: number) => {
    const width = Math.min(size.width * scale, size.height * scale * ratio, 2200, 2300 * ratio)
    return { width: Math.max(120, Math.round(width)), height: Math.max(120, Math.round(width / ratio)) }
  }

  // The tapped card is ready to draw on the first frame, including while offline.
  useEffect(() => {
    if (low) return
    const cancel = new AbortController()
    setFailed(false)
    void screenPreviewPath(wallpaper, dimensions(Math.min(1.25, Device.screen.scale)), variant, false,
      cancel.signal, primary ? "high" : "normal").then((path) => {
        if (!cancel.signal.aborted) setLow(path)
      }).catch(() => {
        if (!cancel.signal.aborted) setFailed(true)
      })
    return () => cancel.abort()
  }, [low, retry])

  useEffect(() => {
    if (!primary) {
      setHigh(undefined)
      return
    }
    const cancel = new AbortController()
    const timer = setTimeout(() => {
      void screenPreviewPath(wallpaper, dimensions(Math.min(2, Device.screen.scale)), variant, true, cancel.signal)
        .then((path) => { if (!cancel.signal.aborted) setHigh(path) })
        .catch(() => {}) // Keep the thumbnail if the original is unavailable.
    }, 280)
    return () => { clearTimeout(timer); cancel.abort() }
  }, [primary, size.width, size.height, retry])

  const path = high ?? low
  const palettePath = low ?? high
  useEffect(() => {
    onPreview(wallpaper.id, palettePath)
    return () => onPreview(wallpaper.id)
  }, [wallpaper.id, palettePath, onPreview])

  const sim = primary ? simulation.value : undefined
  const mode = sim?.pressed ? "lock" : sim?.locked
  const portrait = ratio < 1
  if (!path && failed) return <Message title={t.imageFailed} action={() => setRetry(retry + 1)} />
  return <ZStack frame={size} clipped contentShape="rect" onTapGesture={() => interact(wallpaper, variant)}>
    {path && mode && !portrait ? <Image filePath={path} resizable scaleToFill frame={size} clipped blur={24} opacity={0.65} /> : null}
    {path ? mode && portrait ? <Image filePath={path} resizable scaleToFill frame={size} clipped />
      : <Image filePath={path} resizable scaleToFit frame={size} />
      : <ProgressView tint="white" />}
    {path && mode ? <SimulationLayer mode={mode} portrait={portrait} size={size} /> : null}
  </ZStack>
}

function ViewerPage({ snapshot, size, index, indexMap, selectionId, simulation, variant, interact, onPreview }: {
  snapshot: ViewerSnapshot; size: Screen; index: number; indexMap: Map<string, number>
  selectionId: Observable<string>; simulation: Observable<SimState>; variant: Variant
  interact: (wallpaper: Wallpaper, variant: Variant) => void
  onPreview: (id: string, path?: string) => void
}) {
  const wallpaper = snapshot.items[index]
  const role = useRole(selectionId, index, indexMap)
  if (role === "distant") return <EmptyView />
  const preview = wallpaper.id === snapshot.initialId && variant === snapshot.initialVariant
    ? snapshot.initialPreview : undefined
  return <PageImage key={`${wallpaper.id}-${variant}`} wallpaper={wallpaper} variant={variant} size={size}
    primary={role === "selected"} simulation={simulation} preview={preview} onPreview={onPreview} interact={interact} />
}

function Eye({ simulation }: { simulation: Observable<SimState> }) {
  const pointer = useRef<{ start: number; activated: boolean; timer: ReturnType<typeof setTimeout> } | undefined>(undefined)
  const reset = () => {
    const current = pointer.current
    pointer.current = undefined
    if (current) clearTimeout(current.timer)
    if (simulation.value.pressed) simulation.setValue({ ...simulation.value, pressed: false })
  }
  useEffect(() => {
    const unsubscribe = Script.onResume(reset)
    return () => { reset(); unsubscribe() }
  }, [])
  const toggle = () => {
    const state = simulation.value
    simulation.setValue({ ...state, pressed: false, locked: state.locked ? undefined : state.choice })
  }
  const state = simulation.value
  return <Image systemName={state.locked || state.pressed ? "eye.slash" : "eye"} font="body" foregroundStyle="white"
    frame={{ width: 44, height: 44 }} background="rgba(255,255,255,0.12)" clipShape="circle" contentShape="circle"
    accessibilityLabel={state.locked ? t.previewLocked : t.preview} accessibilityAction={toggle}
    onDragGesture={{
      minDistance: 0,
      onChanged: () => {
        if (pointer.current) return
        const start = Date.now()
        const timer = setTimeout(() => {
          if (pointer.current?.start !== start) return
          pointer.current.activated = true
          simulation.setValue({ ...simulation.value, pressed: true })
        }, 170)
        pointer.current = { start, activated: false, timer }
      },
      onEnded: ({ translation }) => {
        const current = pointer.current
        reset()
        if (!current?.activated && Math.hypot(translation.width, translation.height) < 12) toggle()
      },
    }} />
}

function ViewerDetails({ details, close, explore }: { details: Details; close: () => void; explore: (color: string) => void }) {
  const { wallpaper, variant } = details
  const dimensions = wallpaper.source === "bing" && variant === "portrait" ? "1080 × 1920" : `${wallpaper.width} × ${wallpaper.height}`
  return <NavigationStack>
    <List navigationTitle={t.details} toolbar={{ topBarTrailing: <Button title={t.close} action={close} /> }}>
      <Section>
        <Text font={displayFont(22)} kerning={-0.3}>{nameOf(wallpaper)}</Text>
        <Text font="caption" fontDesign="monospaced" foregroundStyle="secondaryLabel">{dimensions}</Text>
        {wallpaper.source === "bing" && wallpaper.story ? <Text>{wallpaper.story}</Text> : null}
        {wallpaper.source === "bing" && wallpaper.copyright ? <Text font="footnote">{wallpaper.copyright}</Text> : null}
      </Section>
      {details.colors.length ? <Section header={<Text>{t.colors}</Text>}>
        <ColorStrip colors={details.colors} onChange={(color) => {
          const mapped = color && nearestColor(color)
          if (mapped) explore(mapped)
        }} />
      </Section> : null}
      <Section><Button title={t.origin} systemImage="arrow.up.right" action={() => openSource(wallpaper)} /></Section>
    </List>
  </NavigationStack>
}

function HeartBurst({ heart }: { heart: Observable<boolean> }) {
  return heart.value ? <Image systemName="heart.fill" font={78} foregroundStyle="#ff415b" /> : <EmptyView />
}

function ViewerOverlay({
  snapshot, indexMap, selectionId, simulation, chrome, variants, onToggleVariant,
  actions, favoritesRevision, close, explore, previewPaths,
}: {
  snapshot: ViewerSnapshot; indexMap: Map<string, number>; selectionId: Observable<string>
  simulation: Observable<SimState>; chrome: Observable<boolean>; variants: Record<string, Variant>
  onToggleVariant: (id: string, next: Variant) => void; actions: GalleryActions; favoritesRevision: number
  close: () => void; explore: (color: string) => void; previewPaths: { current: Map<string, string> }
}) {
  const [hint, setHint] = useState(consumeViewerHint)
  const [details, setDetails] = useState<Details | undefined>(undefined)
  const [working, setWorking] = useState<"save" | "share" | undefined>(undefined)
  const [savedDone, setSavedDone] = useState(false)
  const doneTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const alive = useRef(true)
  const operation = useRef(false)
  const detailsKey = useRef<string | undefined>(undefined)

  useEffect(() => {
    alive.current = true
    const timer = setTimeout(() => setHint(false), 2700)
    return () => {
      alive.current = false
      clearTimeout(timer)
      if (doneTimer.current !== undefined) clearTimeout(doneTimer.current)
    }
  }, [])

  const pickedIndex = indexMap.get(selectionId.value) ?? 0
  const picked = snapshot.items[pickedIndex] ?? snapshot.items[0]
  const variant = variants[picked.id] ?? naturalVariant(picked)
  const saved = favoritesRevision >= 0 && actions.isFavorite(picked.id)
  const dimensions = picked.source === "bing" && variant === "portrait" ? "1080 × 1920" : `${picked.width} × ${picked.height}`

  function run(kind: "save" | "share", task: () => Promise<void>) {
    if (operation.current) return
    operation.current = true
    setWorking(kind)
    void task().then(() => {
      if (!alive.current || kind !== "save") return
      setSavedDone(true)
      if (doneTimer.current !== undefined) clearTimeout(doneTimer.current)
      doneTimer.current = setTimeout(() => { if (alive.current) setSavedDone(false) }, 1400)
    }).catch(() => {}).finally(() => { operation.current = false; if (alive.current) setWorking(undefined) })
  }

  async function openDetails() {
    const reqKey = `${picked.id}:${variant}`
    if (detailsKey.current === reqKey) return
    detailsKey.current = reqKey
    try {
      let colors = picked.colors
      const path = previewPaths.current.get(picked.id)
      if (!colors.length && path) {
        colors = (await readBitmap(path).then(imagePalette).catch(() => [])).map(hexColor).filter(Boolean)
      }
      if (alive.current && selectionId.value === picked.id) setDetails({ wallpaper: picked, variant, colors })
    } finally {
      if (detailsKey.current === reqKey) detailsKey.current = undefined
    }
  }

  const detailsSheet = {
    isPresented: !!details,
    onChanged: (open: boolean) => { if (!open) setDetails(undefined) },
    content: details ? <ViewerDetails details={details} close={() => setDetails(undefined)} explore={(color) => {
      setDetails(undefined)
      explore(color)
    }} /> : <EmptyView />,
  }

  if (!chrome.value) return <EmptyView sheet={detailsSheet} />

  return <VStack spacing={0} frame={FILL} sheet={detailsSheet}>
    <HStack spacing={8} padding={{ horizontal: 14, top: 6, bottom: 6 }}>
      <IconButton icon="xmark" label={t.close} action={close} />
      <Spacer />
      {snapshot.items.length > 1 ? (
        <Text font={numberFont(16)} kerning={0.8} monospacedDigit foregroundStyle="white"
          padding={{ horizontal: 13, vertical: 6 }}
          {...glassOrMaterial("capsule")} shadow={BUTTON_SHADOW}
          contentTransition="numericText">{padIndex(pickedIndex, snapshot.items.length)}</Text>
      ) : null}
      <Spacer />
      <IconButton icon="info.circle" label={t.details} action={() => { void openDetails() }} />
    </HStack>
    <Spacer />
    {hint ? <Text font="footnote" foregroundStyle="white" padding={{ horizontal: 13, vertical: 8 }}
      background={{ style: "ultraThinMaterial", shape: "capsule" }}>{t.hint}</Text> : null}
    <VStack spacing={10} padding={{ horizontal: 14, top: 14, bottom: 10 }} background={<Rectangle fill={SCRIM} />}>
      <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}
        padding={{ horizontal: 4 }}
        animation={{ animation: Animation.easeOut(0.28), value: picked.id }}>
        <HStack spacing={8}>
          <Text font={displayFont(18)} kerning={-0.3} foregroundStyle="white" lineLimit={1}
            contentTransition="opacity">{nameOf(picked)}</Text>
          <Spacer />
          <ToneDots wallpaper={picked} size={7} />
        </HStack>
        <HStack spacing={8}>
          <Text font="caption2" fontDesign="monospaced" kerning={0.8} foregroundStyle="rgba(255,255,255,0.68)"
            contentTransition="numericText">{dimensions}</Text>
          <Spacer />
          {picked.source === "bing" ? <Button title={variant === "portrait" ? t.portraitVersion : t.uhd}
            systemImage="arrow.left.arrow.right" buttonStyle="plain" font="caption" foregroundStyle="white"
            padding={{ horizontal: 11, vertical: 5 }}
            {...glassOrMaterial("capsule")} shadow={BUTTON_SHADOW}
            action={() => onToggleVariant(picked.id, variant === "portrait" ? "landscape" : "portrait")} /> : null}
        </HStack>
      </VStack>
      <HStack spacing={8} padding={{ horizontal: 10, vertical: 6 }}
        {...glassOrMaterial("capsule")} shadow={BUTTON_SHADOW}>
        <IconButton icon={saved ? "heart.fill" : "heart"} label={saved ? t.removeFavorite : t.favorite}
          tint={saved ? "#ff5b70" : undefined}
          action={() => { actions.favorite(picked, !saved, variant); haptic.favorite() }} />
        <Eye simulation={simulation} />
        <Menu accessibilityLabel={t.previewHome} label={<Image systemName="rectangle.on.rectangle" font="body"
          foregroundStyle="white" frame={{ width: 44, height: 44 }} background="rgba(255,255,255,0.12)" clipShape="circle" />}>
          <Button title={t.preview} action={() => simulation.setValue({ ...IDLE, locked: "lock" })} />
          <Button title={t.previewHome} action={() => simulation.setValue({ ...IDLE, choice: "home", locked: "home" })} />
        </Menu>
        {working === "save" ? <ProgressView tint="white" frame={{ width: 44, height: 44 }} /> : (
          <IconButton icon={savedDone ? "checkmark" : "arrow.down.to.line"} label={t.save}
            tint={savedDone ? "#6ee7b7" : undefined}
            disabled={!!working || (picked.source === "bing" && !picked.downloadable)}
            action={() => run("save", () => saveWallpaper(picked, variant))} />
        )}
        {working === "share" ? <ProgressView tint="white" frame={{ width: 44, height: 44 }} /> : (
          <IconButton icon="square.and.arrow.up" label={t.share}
            disabled={!!working || (picked.source === "bing" && !picked.downloadable)}
            action={() => run("share", () => shareWallpaper(picked, variant))} />
        )}
      </HStack>
    </VStack>
  </VStack>
}

export function Viewer({ snapshot, actions, close, explore, favoritesRevision }: {
  snapshot: ViewerSnapshot; actions: GalleryActions; close: () => void; explore: (color: string) => void; favoritesRevision: number
}) {
  const scroll = useObservable<string | null>(snapshot.initialId)
  const selectionId = useObservable<string>(snapshot.initialId)
  const simulation = useObservable<SimState>(IDLE)
  const chrome = useObservable<boolean>(true)
  const heart = useObservable<boolean>(false)
  const indexMap = useMemo(() => new Map(snapshot.items.map((item, idx) => [item.id, idx])), [snapshot.items])
  const [variants, setVariants] = useState<Record<string, Variant>>(() => Object.fromEntries(snapshot.items.map((wallpaper) =>
    [wallpaper.id, (wallpaper.id === snapshot.initialId ? snapshot.initialVariant : undefined) ?? findFavorite(wallpaper.id)?.variant ?? naturalVariant(wallpaper)])))
  const previewPaths = useRef(new Map<string, string>())
  const tap = useRef<{ id: string; timer: ReturnType<typeof setTimeout> } | undefined>(undefined)
  const heartTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const clearTap = useCallback(() => {
    if (tap.current) clearTimeout(tap.current.timer)
    tap.current = undefined
  }, [])

  useEffect(() => {
    const changed = (id: string | null) => {
      // During layout the scroll binding can briefly have no visible target.
      if (typeof id !== "string" || !indexMap.has(id) || id === selectionId.value) return
      selectionId.setValue(id)
      clearTap()
      simulation.setValue(IDLE)
      if (heart.value) heart.setValue(false)
    }
    scroll.subscribe(changed)
    return () => {
      clearTap()
      if (heartTimer.current !== undefined) clearTimeout(heartTimer.current)
      previewPaths.current.clear()
      scroll.unsubscribe(changed)
    }
  }, [scroll, selectionId, indexMap, simulation, heart, clearTap])

  const onTap = useCallback((wallpaper: Wallpaper, format: Variant) => {
    if (selectionId.value !== wallpaper.id) return
    if (tap.current?.id === wallpaper.id) {
      clearTap()
      if (!actions.isFavorite(wallpaper.id)) actions.favorite(wallpaper, true, format)
      haptic.favorite()
      if (heartTimer.current !== undefined) clearTimeout(heartTimer.current)
      const runAnim = (duration: number, fn: () => void) => {
        if (typeof withAnimation === "function") void withAnimation(Animation.easeOut(duration), fn)
        else fn()
      }
      runAnim(0.14, () => heart.setValue(true))
      heartTimer.current = setTimeout(() => { runAnim(0.20, () => heart.setValue(false)) }, 450)
      return
    }
    clearTap()
    tap.current = { id: wallpaper.id, timer: setTimeout(() => {
      tap.current = undefined
      if (typeof withAnimation === "function") void withAnimation(Animation.easeOut(0.18), () => chrome.setValue(!chrome.value))
      else chrome.setValue(!chrome.value)
    }, 250) }
  }, [selectionId, actions, clearTap, chrome, heart])

  const onPreview = useCallback((id: string, value?: string) => {
    if (value) previewPaths.current.set(id, value)
    else previewPaths.current.delete(id)
  }, [])

  const toggleVariant = useCallback((id: string, next: Variant) => {
    setVariants((current) => ({ ...current, [id]: next }))
  }, [])

  return <ZStack frame={FILL} preferredColorScheme="dark" presentationBackground={FALLBACK}>
    <Rectangle fill={FALLBACK} ignoresSafeArea />
    <GeometryReader ignoresSafeArea>{({ size }) => {
      if (size.width <= 0 || size.height <= 0) return <EmptyView />
      // Measure outside the horizontal stack. All pages, including placeholders,
      // must occupy the same viewport before any image has loaded.
      return <ScrollView axes="horizontal" frame={size} scrollIndicator="never" scrollTargetBehavior="paging"
        scrollPosition={{ value: scroll, anchor: "center" }}>
        <LazyHStack spacing={0} scrollTargetLayout>
          {snapshot.items.map((wallpaper, index) => <ZStack key={wallpaper.id} frame={size} clipped>
            <ViewerPage snapshot={snapshot} size={size} index={index} indexMap={indexMap} selectionId={selectionId}
              simulation={simulation} variant={variants[wallpaper.id] ?? naturalVariant(wallpaper)}
              interact={onTap} onPreview={onPreview} />
          </ZStack>)}
        </LazyHStack>
      </ScrollView>
    }}</GeometryReader>
    <HeartBurst heart={heart} />
    <ViewerOverlay snapshot={snapshot} indexMap={indexMap} selectionId={selectionId} simulation={simulation}
      chrome={chrome} variants={variants} onToggleVariant={toggleVariant} actions={actions}
      favoritesRevision={favoritesRevision} close={close} explore={explore} previewPaths={previewPaths} />
  </ZStack>
}
