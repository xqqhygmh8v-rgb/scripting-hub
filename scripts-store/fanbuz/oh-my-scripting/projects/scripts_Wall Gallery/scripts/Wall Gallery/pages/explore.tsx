import {
  Button, EmptyView, GeometryReader, HStack, Image, Menu, ProgressView, ScrollView, Spacer, TextField, VStack,
  useEffect, useRef, useState,
} from "scripting"
import { categoryLabels, t } from "../i18n"
import { CATEGORIES, defaultFilter, toggleCategory } from "../presets"
import { cleanText } from "../safe"
import { cooldownUntil, mergeWallpapers, searchWallhaven } from "../sources"
import type { CanvasPreset, ExploreFilter, GalleryActions, Wallpaper } from "../types"
import { ACCENT, CanvasChips, ColorStrip, FILL, Gallery, Header, IconButton, Message } from "./components"

type Results = { items: Wallpaper[]; page: number; more: boolean; seed?: string; key: string }
const EMPTY: Results = { items: [], page: 0, more: false, key: "" }
export type ExploreJump = { color: string; sequence: number }

export function Explore({ active, actions, canvas, initialQuery, jump }: {
  active: boolean; actions: GalleryActions; canvas: CanvasPreset; initialQuery: string; jump?: ExploreJump
}) {
  const [text, setText] = useState(initialQuery)
  const [filter, setFilter] = useState<ExploreFilter>(() => ({ ...defaultFilter(canvas), query: initialQuery }))
  const [results, setResults] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [limited, setLimited] = useState(false)
  const inFlight = useRef<AbortController | undefined>(undefined)
  const retryPage = useRef(1)
  const selectedCanvas = useRef(canvas)
  const appliedJump = useRef<number | undefined>(undefined)
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const key = JSON.stringify(filter)

  function update(patch: Partial<ExploreFilter>) {
    const next = { ...filter, ...patch }
    if (JSON.stringify(next) === key) return
    inFlight.current?.abort()
    setFilter(next)
  }

  useEffect(() => {
    const timeout = setTimeout(() => {
      const query = cleanText(text, 120)
      if (query !== filter.query) update({ query })
    }, 600)
    return () => clearTimeout(timeout)
  }, [text, filter.query, key])

  useEffect(() => {
    if (canvas === selectedCanvas.current) return
    selectedCanvas.current = canvas
    update({ canvas })
  }, [canvas])

  useEffect(() => {
    if (!jump || appliedJump.current === jump.sequence) return
    appliedJump.current = jump.sequence
    setText("")
    update({ query: "", color: jump.color })
  }, [jump?.sequence])

  function run(page: number) {
    if (!active) return
    inFlight.current?.abort()
    const controller = new AbortController()
    inFlight.current = controller
    setBusy(true)
    setError("")
    setLimited(false)
    retryPage.current = page
    void searchWallhaven(filter, page, { signal: controller.signal, seed: page > 1 ? results.seed : undefined })
      .then((next) => {
        if (controller.signal.aborted) return
        setResults({
          items: mergeWallpapers(page > 1 ? results.items : [], next.items),
          seed: next.seed ?? (page > 1 ? results.seed : undefined), page, more: next.hasMore, key,
        })
      }).catch(() => {
        if (controller.signal.aborted) return
        const duration = cooldownUntil() - Date.now()
        setLimited(duration > 0)
        setError(duration > 0 ? t.rateLimit : t.loadFailed)
        if (cooldownTimer.current !== undefined) clearTimeout(cooldownTimer.current)
        if (duration > 0) cooldownTimer.current = setTimeout(() => setLimited(false), duration)
      }).finally(() => {
        if (inFlight.current === controller) { inFlight.current = undefined; setBusy(false) }
      })
  }

  useEffect(() => {
    if (active && results.key !== key) run(1)
    else setBusy(false)
    if (cooldownUntil() <= Date.now()) setLimited(false)
    return () => {
      inFlight.current?.abort()
      inFlight.current = undefined
    }
  }, [key, active])
  useEffect(() => () => {
    if (cooldownTimer.current !== undefined) clearTimeout(cooldownTimer.current)
  }, [])

  const submit = () => {
    const query = cleanText(text, 120)
    if (query !== filter.query) update({ query })
    else if (results.key !== key || error) run(1)
  }
  const sorts = [
    ["toplist", t.curated], ["date_added", t.newest], ["random", t.random], ["relevance", t.relevance],
  ] as const
  const sizes = [
    ["", t.anyResolution], ["1920x1080", "1080p"], ["2560x1440", "1440p"], ["3840x2160", "4K"],
  ] as const
  return <VStack spacing={6} frame={FILL}>
    <Header title={t.explore} close={actions.close} />
    <HStack spacing={9} padding={{ horizontal: 16 }}>
      <Image systemName="magnifyingglass" foregroundStyle={ACCENT} font="body" />
      <TextField title={t.search} prompt={t.search} value={text} onChanged={setText} submitLabel="search" onSubmit={submit}
        foregroundStyle="white" frame={{ minHeight: 44 }} />
      {text ? <IconButton icon="xmark" label={t.clearSearch} action={() => { setText(""); update({ query: "" }) }} /> : null}
      <Menu title={t.filters} systemImage="slider.horizontal.3" tint={ACCENT}>
        <Menu title={t.resolution}>
          {sizes.map(([value, label]) => <Button key={value} title={label} systemImage={filter.minimum === value ? "checkmark" : undefined}
            action={() => update({ minimum: value })} />)}
        </Menu>
        <Menu title={t.sorting}>
          {sorts.map(([value, label]) => <Button key={value} title={label} systemImage={filter.sort === value ? "checkmark" : undefined}
            action={() => update({ sort: value })} />)}
        </Menu>
        <Menu title={t.categories}>
          {CATEGORIES.map((value) => <Button key={value} title={categoryLabels[value]}
            systemImage={filter.categories[value] === "1" ? "checkmark" : undefined}
            disabled={filter.categories[value] === "1" && toggleCategory(filter.categories, value) === filter.categories}
            action={() => update({ categories: toggleCategory(filter.categories, value) })} />)}
        </Menu>
      </Menu>
    </HStack>
    <VStack alignment="leading" spacing={4} padding={{ horizontal: 16 }}>
      <CanvasChips value={filter.canvas} onChange={(value) => update({ canvas: value })} />
      <ColorStrip selected={filter.color} clear onChange={(value) => update({ color: value === filter.color ? undefined : value })} />
    </VStack>
    <GeometryReader>{({ size }) => <ScrollView axes="vertical" scrollIndicator="never" scrollDismissesKeyboard="interactively">
      <VStack spacing={9} padding={{ horizontal: 16, bottom: 12 }}>
        {results.items.length ? <Gallery items={results.items} width={Math.max(1, size.width - 32)}
          active={active && results.key === key} open={actions.open} /> : <EmptyView />}
        {busy ? <ProgressView tint="white" padding={14} />
          : error ? <Message title={error} action={limited ? undefined : () => run(retryPage.current)} />
          : !results.items.length ? <Message title={t.noImages} />
          : results.more ? <Button title={t.more} tint={ACCENT} action={() => run(results.page + 1)} padding={10} />
          : <Spacer minLength={12} />}
      </VStack>
    </ScrollView>}</GeometryReader>
  </VStack>
}
