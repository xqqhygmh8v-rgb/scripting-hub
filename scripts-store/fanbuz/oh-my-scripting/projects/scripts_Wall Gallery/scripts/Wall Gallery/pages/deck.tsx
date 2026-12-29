import {
  EmptyView, GeometryReader, HStack, modifiers, ProgressView, Script, Text, VStack, ZStack,
  useCallback, useEffect, useObservable, useRef, useState,
} from "scripting"
import { haptic } from "../haptics"
import { t } from "../i18n"
import { displayRatio, naturalVariant, sleep } from "../media"
import { curatedFilter } from "../presets"
import { cooldownUntil, searchWallhaven } from "../sources"
import type { CanvasPreset, DeckUndo, GalleryActions, Wallpaper } from "../types"
import { ArtCard, CARD_SHADOW, DRAG_SHADOW, FILL, IconButton, Message } from "./components"
import { DeckCaption } from "./stage"

export const COMMIT = 100
const ZERO = { x: 0, y: 0 }
const MAX_SEEN = 200
type Offset = typeof ZERO
type Card = { wallpaper: Wallpaper; motion?: Observable<Offset> }
type Flight = { card: Card }
type DeckState = { queue: Card[]; flying: Flight[]; history: DeckUndo[] }
const makeCard = (wallpaper: Wallpaper): Card => ({ wallpaper })

function DeckCardFace({ wallpaper, width, height, active, sharp, dragging, open }: {
  wallpaper: Wallpaper; width: number; height: number; active: boolean; sharp: boolean
  dragging: boolean; open?: (preview?: string) => void
}) {
  return <ArtCard wallpaper={wallpaper} width={width} height={height} active={active} eager
    variant={naturalVariant(wallpaper)} action={open}
    sharp={sharp} cardShadow={dragging ? DRAG_SHADOW : CARD_SHADOW} />
}

function DeckCard({ card, mode, progress, width, height, active, open }: {
  card: Card; mode: "under" | "top" | "flight"; progress: Observable<number>
  width: number; height: number; active: boolean; open: (preview?: string) => void
}) {
  const motion = useObservable(ZERO)
  useEffect(() => {
    card.motion = motion
    return () => { if (card.motion === motion) card.motion = undefined }
  }, [card, motion])
  const { x, y } = motion.value
  const under = mode === "under"
  const reveal = under ? progress.value : 1
  const dragging = mode === "top" && (Math.abs(x) > 1 || Math.abs(y) > 1)
  const ratio = displayRatio(card.wallpaper)
  const cardWidth = Math.max(1, Math.min(width - 34, height * ratio))
  const cardHeight = Math.max(1, Math.min(height, cardWidth / ratio))
  const tilt = Math.max(-16, Math.min(16, x / 18))
  return <ZStack
    modifiers={modifiers()
      .scaleEffect(under ? 0.89 + 0.11 * reveal : 1)
      .rotation3DEffect({ degrees: under ? 0 : tilt, axis: { x: 0, y: 1, z: 0 }, perspective: 0.58 })
      .rotationEffect(under ? 0 : x / 30)
      .offset({ x, y: y + (under ? 18 * (1 - reveal) : 0) })}
    opacity={under ? 0.54 + 0.46 * reveal : 1}
    zIndex={mode === "flight" ? 2 : under ? 0 : 1}>
    <DeckCardFace wallpaper={card.wallpaper} width={cardWidth} height={cardHeight}
      active={active} sharp={mode !== "under"} dragging={dragging}
      open={mode === "top" ? open : undefined} />
    {mode === "top" && Math.abs(x) > 25 ? <Text font="headline" fontWeight="semibold" foregroundStyle="white"
      background="rgba(16, 19, 28, 0.80)" clipShape="capsule"
      padding={{ horizontal: 16, vertical: 9 }}>{x > 0 ? t.favorite : t.skip}</Text> : null}
  </ZStack>
}

export function Deck({ actions, canvas, active }: {
  actions: GalleryActions; canvas: CanvasPreset; active: boolean
}) {
  const state = useObservable<DeckState>({ queue: [], flying: [], history: [] })
  const { queue, flying, history } = state.value
  const progress = useObservable(0)
  const gesture = useRef<{ id: string; start: Offset; crossed: boolean } | undefined>(undefined)
  const seen = useRef(new Set<string>())
  const busy = useRef<AbortController | undefined>(undefined)
  const mounted = useRef(true)
  const activeRef = useRef(active)
  activeRef.current = active
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const pruneSeen = useCallback(() => {
    if (seen.current.size > MAX_SEEN) {
      const excess = seen.current.size - MAX_SEEN
      let removed = 0
      for (const id of seen.current) {
        seen.current.delete(id)
        if (++removed >= excess) break
      }
    }
  }, [])

  const refill = useCallback((manual = false) => {
    if (!activeRef.current || busy.current) return
    const controller = new AbortController()
    busy.current = controller
    setLoading(true)
    setError("")
    void (async () => {
      try {
        const result = await searchWallhaven({ ...curatedFilter(canvas), sort: "random" }, 1, {
          signal: controller.signal, prefetch: !manual && state.value.queue.length > 0,
        })
        if (controller.signal.aborted) return
        const fresh = result.items.filter((wallpaper) => !seen.current.has(wallpaper.id)).map(makeCard)
        fresh.forEach(({ wallpaper }) => seen.current.add(wallpaper.id))
        const nextState = { ...state.value, queue: [...state.value.queue, ...fresh] }
        pruneSeen()
        state.setValue(nextState)
        if (!fresh.length && !state.value.queue.length) setError(t.noImages)
      } catch {
        if (!controller.signal.aborted) setError(cooldownUntil() > Date.now() ? t.rateLimit : t.loadFailed)
      } finally {
        if (busy.current === controller) {
          busy.current = undefined
          if (!controller.signal.aborted) setLoading(false)
        }
      }
    })()
  }, [canvas, pruneSeen, state])

  function reset() {
    gesture.current = undefined
    const top = state.value.queue[0]
    if (top?.motion && (top.motion.value.x !== 0 || top.motion.value.y !== 0)) top.motion.setValue(ZERO)
    if (progress.value !== 0) progress.setValue(0)
  }

  useEffect(() => {
    mounted.current = true
    const unsubscribe = Script.onResume(reset)
    return () => {
      mounted.current = false
      busy.current?.abort()
      busy.current = undefined
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!active) {
      busy.current?.abort()
      busy.current = undefined
      setLoading(false)
      return
    }
    if (queue.length < 4) refill()
  }, [active, queue.length, refill])

  const first = queue[0]
  function complete(direction: number, width: number, from: Offset) {
    const snapshot = state.value
    const [card, ...rest] = snapshot.queue
    if (!card?.motion) return
    const { wallpaper, motion } = card
    const added = direction > 0 && !actions.isFavorite(wallpaper.id) ? actions.favorite(wallpaper, true) : undefined
    const flight = { card }
    gesture.current = undefined
    motion.setValue(from)
    progress.setValue(0)
    const nextState: DeckState = {
      queue: rest, flying: [...snapshot.flying, flight],
      history: [...snapshot.history, { wallpaper, addedFavorite: !!added, favoriteAddedAt: added?.addedAt }].slice(-24),
    }
    state.setValue(nextState)
    if (rest.length === 0) refill()
    const fly = typeof withAnimation === "function"
      ? withAnimation(Animation.easeOut(0.28), () => {
          motion.setValue({ x: direction * (width + 130), y: from.y + 45 })
        })
      : (motion.setValue({ x: direction * (width + 130), y: from.y + 45 }), Promise.resolve())
    void Promise.race([fly.catch(() => {}), sleep(450)]).then(() => {
      if (!mounted.current) return
      const current = state.value
      state.setValue({ ...current, flying: current.flying.filter((item) => item !== flight) })
    })
  }

  function undo() {
    const current = state.value
    const entry = current.history.at(-1)
    if (!entry) return
    const existingFlight = current.flying.find((item) => item.card.wallpaper.id === entry.wallpaper.id)
    reset()
    if (entry.addedFavorite && entry.favoriteAddedAt !== undefined) actions.undoFavorite(entry.wallpaper.id, entry.favoriteAddedAt)
    state.setValue({
      queue: [makeCard(entry.wallpaper), ...current.queue],
      flying: current.flying.filter((item) => item !== existingFlight),
      history: current.history.slice(0, -1),
    })
    haptic.selection()
  }

  return <GeometryReader>{({ size }) => {
    const stageHeight = Math.max(160, size.height - 148)
    return <VStack spacing={10} frame={FILL}>
      <ZStack frame={{ width: size.width, height: stageHeight }}
        contentShape="rect" clipped onAppear={reset} onDisappear={reset}
        onDragGesture={{
          minDistance: 10, coordinateSpace: "global",
          onChanged: ({ translation, startLocation }) => {
            const top = state.value.queue[0]
            if (!top?.motion) return
            const previous = gesture.current
            if (previous?.id !== top.wallpaper.id || previous.start.x !== startLocation.x || previous.start.y !== startLocation.y) {
              reset()
              gesture.current = { id: top.wallpaper.id, start: startLocation, crossed: false }
            }
            const x = translation.width
            const y = translation.height * 0.32
            const cur = top.motion.value
            if (Math.abs(x - cur.x) >= 0.5 || Math.abs(y - cur.y) >= 0.5) {
              top.motion.setValue({ x, y })
            }
            const nextProgress = Math.min(Math.abs(x) / COMMIT, 1)
            if (Math.abs(nextProgress - progress.value) >= 0.01) {
              progress.setValue(nextProgress)
            }
            if (gesture.current && !gesture.current.crossed && Math.abs(x) >= COMMIT) {
              gesture.current.crossed = true
              haptic.threshold()
            }
          },
          onEnded: ({ translation, predictedEndTranslation }) => {
            const top = state.value.queue[0]
            if (!top || gesture.current?.id !== top.wallpaper.id) { reset(); return }
            const x = translation.width
            const p = predictedEndTranslation.width
            gesture.current = undefined
            if (Math.abs(x) >= COMMIT || (Math.abs(x) > 30 && Math.abs(p) > 220 && x * p > 0)) {
              complete(Math.sign(x), size.width, { x, y: translation.height * 0.32 })
            } else {
              if (typeof withAnimation === "function") {
                void withAnimation(Animation.spring({ response: 0.32, dampingFraction: 0.72 }), () => {
                  top.motion?.setValue(ZERO)
                  progress.setValue(0)
                }).catch(() => reset())
              } else {
                reset()
              }
            }
          },
        }}>
        {!first ? loading ? <ProgressView tint="white" /> : <Message title={error || t.noImages} action={() => refill(true)} /> : <EmptyView />}
        {[...queue.slice(0, 2).reverse(), ...flying.map(({ card }) => card)].map((card) =>
          <DeckCard key={card.wallpaper.id} card={card}
            mode={first === card ? "top" : flying.some((item) => item.card === card) ? "flight" : "under"}
            progress={progress} width={size.width} height={Math.max(1, stageHeight - 12)} active={active}
            open={(path) => actions.open(card.wallpaper, state.value.queue.map((item) => item.wallpaper), naturalVariant(card.wallpaper), path)} />)}
      </ZStack>
      {first ? <VStack padding={{ horizontal: 16 }}>
        <DeckCaption wallpaper={first.wallpaper} />
      </VStack> : null}
      <HStack spacing={24} padding={{ bottom: 8 }}>
        <IconButton icon="arrow.uturn.backward" label={t.undo} disabled={!history.length} action={undo} />
        <IconButton icon="xmark" label={t.skip} disabled={!first} action={() => complete(-1, size.width, ZERO)} />
        <IconButton icon="heart" label={t.favorite} disabled={!first} action={() => { haptic.favorite(); complete(1, size.width, ZERO) }} />
      </HStack>
    </VStack>
  }}</GeometryReader>
}
