import {
  GeometryReader, HStack, LazyHStack, ProgressView, ScrollView, Spacer, Text, VStack, ZStack,
  useEffect, useMemo, useRef, useState,
} from "scripting"
import { haptic } from "../haptics"
import { dateText, nameOf, t } from "../i18n"
import { curatedFilter } from "../presets"
import { cooldownUntil, loadBing, searchWallhaven } from "../sources"
import { cachedBing, rememberBing } from "../store"
import type { GalleryActions, Settings, Wallpaper } from "../types"
import { ArtCard, Chip, displayFont, FILL, Gallery, IconButton, Message, MUTED } from "./components"
import { Deck } from "./deck"
import { padIndex } from "./stage"

type BingPicture = Extract<Wallpaper, { source: "bing" }>

const FRESH_MS = 5 * 60_000
const CAPTION_HEIGHT = 108

// Keep the image, caption and page number in the same scroll target. Neither the
// bitmap's intrinsic size nor a longer story can move the next section.
function BingRail({ items, width, active, language, actions, failed, retry }: {
  items: BingPicture[]; width: number; active: boolean; language: Settings["story"]
  actions: GalleryActions; failed: boolean; retry: () => void
}) {
  const imageHeight = Math.round(width * 9 / 16)
  const page = { width, height: imageHeight + CAPTION_HEIGHT }
  if (!items.length) return <ZStack frame={page}>
    {failed ? <Message title={t.loadFailed} action={retry} /> : <ProgressView tint="white" />}
  </ZStack>

  return <ScrollView axes="horizontal" scrollIndicator="never" scrollTargetBehavior="paging" frame={page}>
    <LazyHStack spacing={0} scrollTargetLayout>
      {items.map((item, index) => <VStack key={item.id} spacing={0} frame={page} clipped>
        <ArtCard wallpaper={item} width={width} height={imageHeight} active={active} eager={index < 2}
          cardShadow={null} variant="landscape" action={(path) => actions.open(item, items, "landscape", path)} />
        <VStack alignment="leading" spacing={5} frame={{ width, height: CAPTION_HEIGHT, alignment: "topLeading" }}>
          <Spacer minLength={0} frame={{ height: 6 }} />
          <HStack spacing={8}>
            <Text font="caption" foregroundStyle={MUTED} lineLimit={1}>{`Bing · ${dateText(item.date, language)}`}</Text>
            <Spacer />
            <Text font="caption" monospacedDigit foregroundStyle={MUTED}>{padIndex(index, items.length)}</Text>
          </HStack>
          <Text font={displayFont(20)} foregroundStyle="white" lineLimit={1}>{nameOf(item)}</Text>
          <Text font="subheadline" foregroundStyle="rgba(255,255,255,0.74)" lineLimit={2}>
            {item.story || item.copyright}
          </Text>
        </VStack>
      </VStack>)}
    </LazyHStack>
  </ScrollView>
}

function TodayFlow({ settings, actions, width, active }: {
  settings: Settings; actions: GalleryActions; width: number; active: boolean
}) {
  const [bing, setBing] = useState<{ language: Settings["story"]; items: Wallpaper[] } | undefined>(() => {
    const local = cachedBing(settings.story)
    return local.length ? { language: settings.story, items: local } : undefined
  })
  const [picks, setPicks] = useState<Wallpaper[] | undefined>(undefined)
  const [bingError, setBingError] = useState(false)
  const [picksError, setPicksError] = useState("")
  const [retryBing, setRetryBing] = useState(0)
  const [retryPicks, setRetryPicks] = useState(0)
  const bingFresh = useRef<{ language: Settings["story"]; at: number } | undefined>(undefined)
  const picksFresh = useRef<{ canvas: Settings["canvas"]; at: number } | undefined>(undefined)

  useEffect(() => {
    if (!active) return
    const local = cachedBing(settings.story)
    if (local.length) {
      setBing((current) => current?.language === settings.story && current.items.length >= local.length
        ? current : { language: settings.story, items: local })
    }
    if (bingFresh.current?.language === settings.story && Date.now() - bingFresh.current.at < FRESH_MS) {
      return
    }
    const cancel = new AbortController()
    setBingError(false)
    void loadBing(settings.story, {
      signal: cancel.signal,
      onPreliminary: local.length ? undefined : (early) => {
        if (!cancel.signal.aborted) {
          setBing((current) => current?.language === settings.story && current.items.length >= early.length
            ? current : { language: settings.story, items: early })
        }
      },
    }).then((items) => {
      if (cancel.signal.aborted) return
      bingFresh.current = { language: settings.story, at: Date.now() }
      setBing({ language: settings.story, items })
      rememberBing(settings.story, items)
    }).catch(() => { if (!cancel.signal.aborted) setBingError(true) })
    return () => cancel.abort()
  }, [settings.story, retryBing, active])

  useEffect(() => {
    if (!active) return
    if (picksFresh.current?.canvas === settings.canvas && Date.now() - picksFresh.current.at < FRESH_MS) {
      return
    }
    const cancel = new AbortController()
    setPicksError("")
    if (picksFresh.current?.canvas !== settings.canvas) setPicks(undefined)
    // Let the hero Bing rail win initial cold-start bandwidth before loading secondary picks.
    const delay = bing?.language === settings.story && bing.items.length ? 0 : 120
    const timer = setTimeout(() => {
      if (cancel.signal.aborted) return
      void searchWallhaven(curatedFilter(settings.canvas), 1, { signal: cancel.signal }).then(({ items }) => {
        if (cancel.signal.aborted) return
        picksFresh.current = { canvas: settings.canvas, at: Date.now() }
        setPicks([...items].sort((a, b) =>
          Number(b.source === "wallhaven" && b.bytes > 0 && b.bytes <= 3 * 1024 * 1024) -
          Number(a.source === "wallhaven" && a.bytes > 0 && a.bytes <= 3 * 1024 * 1024)).slice(0, 6))
      }).catch(() => {
        if (!cancel.signal.aborted) setPicksError(cooldownUntil() > Date.now() ? t.rateLimit : t.loadFailed)
      })
    }, delay)
    return () => { clearTimeout(timer); cancel.abort() }
  }, [settings.canvas, retryPicks, active])

  const pictures = useMemo(
    () => bing?.language === settings.story ? bing.items.filter((item): item is BingPicture => item.source === "bing") : [],
    [bing, settings.story],
  )
  return <ScrollView axes="vertical" scrollIndicator="never">
    <VStack alignment="leading" spacing={14} padding={{ horizontal: 18, bottom: 24 }}>
      <BingRail key={settings.story} items={pictures} active={active} width={width}
        language={settings.story} actions={actions} failed={bingError}
        retry={() => { bingFresh.current = undefined; setRetryBing(retryBing + 1) }} />
      <Text font={displayFont(18)} foregroundStyle="white">{t.featured}</Text>
      {picks?.length ? <Gallery items={picks} width={width} active={active} open={actions.open} />
        : !picksError && !picks ? <ProgressView tint="white" frame={{ width, height: 96 }} /> : null}
      {picksError || picks?.length === 0 ? <Message title={picksError || t.noImages}
        action={() => { picksFresh.current = undefined; setRetryPicks(retryPicks + 1) }} /> : null}
    </VStack>
  </ScrollView>
}

export function Today({ settings, actions, active }: { settings: Settings; actions: GalleryActions; active: boolean }) {
  const [deck, setDeck] = useState(false)
  function select(next: boolean) {
    if (deck === next) return
    haptic.selection()
    setDeck(next)
  }
  return <VStack spacing={0} frame={FILL}>
    <HStack spacing={8} padding={{ leading: 18, trailing: 14, top: 8, bottom: 14 }}>
      <Text font={displayFont(27)} foregroundStyle="white" lineLimit={1}>{t.today}</Text>
      <Spacer minLength={0} />
      <Chip label={t.gallery} selected={!deck} action={() => select(false)} />
      <Chip label={t.deck} selected={deck} action={() => select(true)} />
      <IconButton icon="xmark" label={t.close} action={actions.close} />
    </HStack>
    {deck ? <Deck key={settings.canvas} actions={actions} canvas={settings.canvas} active={active} />
      : <GeometryReader>{({ size }) => <TodayFlow settings={settings} actions={actions}
          width={Math.max(1, size.width - 36)} active={active} />}</GeometryReader>}
  </VStack>
}
