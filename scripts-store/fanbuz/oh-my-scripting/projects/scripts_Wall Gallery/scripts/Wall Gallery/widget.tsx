import { Button, gradient, HStack, Image, Rectangle, Script, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { NextWallpaperIntent, ToggleFavoriteIntent } from "./app_intents"
import { nameOf, t } from "./i18n"
import { newGeneration, prepareWidgetImage, trimWidgets, widgetImageSize } from "./media"
import { loadBing } from "./sources"
import {
  currentEntry, findFavorite, loadFavorites, loadSettings, pathIfPresent,
  publishQueue, readQueue, recentlyTapped, WIDGET, widgetScope,
} from "./store"
import type { Settings, WidgetEntry, WidgetQueue } from "./types"

const FOUR_HOURS = 4 * 60 * 60 * 1000
const RETRY_DELAY = 20 * 60_000
const REFRESH_BUDGET_MS = 12_000
const BASE = "rgba(26, 36, 56, 1)"
const SCRIM = gradient("linear", {
  stops: [{ color: "rgba(0,0,0,0)", location: 0 }, { color: "rgba(0,0,0,0.70)", location: 1 }],
  startPoint: "top", endPoint: "bottom",
})
const FAMILIES = ["systemSmall", "systemMedium", "systemLarge", "systemExtraLarge", "systemExtraLargePortrait"]
const family = Widget.family
const parameter = Widget.parameter ?? ""
const scope = widgetScope(family, parameter)
const points = Widget.displaySize

function available(queue?: WidgetQueue) {
  if (!queue) return undefined
  if (family === "accessoryInline") return queue
  return { ...queue, entries: queue.entries.filter((entry) => pathIfPresent(WIDGET, entry.file)) }
}

async function refreshInline(settings: Settings, signature: string, favoritesMode: boolean): Promise<WidgetQueue | undefined> {
  const favorites = favoritesMode ? loadFavorites() : []
  const entries: WidgetEntry[] = favorites.length
    ? favorites.slice(0, 4).map(({ wallpaper, variant }) => ({ wallpaper, file: "", variant }))
    : (await loadBing(settings.story, { singlePage: true, story: false }))
        .slice(0, 4).map((wallpaper) => ({ wallpaper, file: "" }))
  if (!entries.length) return
  const queue = { updatedAt: Date.now(), signature, entries }
  publishQueue(scope, queue)
  return queue
}

async function refresh(settings: Settings, signature: string, favoritesMode: boolean, deadline = Date.now() + REFRESH_BUDGET_MS): Promise<WidgetQueue | undefined> {
  if (family === "accessoryInline") return refreshInline(settings, signature, favoritesMode)
  const size = widgetImageSize(points, family)
  const generation = newGeneration()
  const favorites = favoritesMode ? loadFavorites() : []
  const candidates = favorites.length ? favorites : (await loadBing(settings.story, { singlePage: true, story: false }))
    .map((wallpaper) => ({ wallpaper, thumb: undefined, variant: undefined }))
  const entries: WidgetEntry[] = []
  for (const { wallpaper, thumb, variant } of candidates.slice(0, 4)) {
    if (entries.length > 0 && Date.now() >= deadline) break
    try {
      const file = await prepareWidgetImage(wallpaper, size, generation, thumb, variant)
      entries.push({ wallpaper, file, variant })
    } catch { /* A missing or over-budget image should not invalidate the queue. */ }
  }
  if (!entries.length && favorites.length && Date.now() < deadline) return refresh(settings, signature, false, deadline)
  if (!entries.length) return
  const queue = { updatedAt: Date.now(), signature, entries }
  publishQueue(scope, queue)
  await trimWidgets()
  return queue
}

function Frame({ queue, settings }: { queue?: WidgetQueue; settings: Settings }) {
  const current = currentEntry(scope, queue)
  const path = current?.file ? pathIfPresent(WIDGET, current.file) : undefined
  const wall = current?.wallpaper
  const link = Script.createRunURLScheme(
    Script.name,
    wall ? { id: wall.id, source: wall.source, scope, ...(current?.variant ? { variant: current.variant } : {}) } : undefined,
  )
  const home = FAMILIES.includes(family)
  const small = family === "systemSmall"
  const buttons = !!wall && settings.widgetButtons && !settings.cleanFrame && home
  const next = buttons && (!small || (queue?.entries.length ?? 0) > 1)
  const favorite = buttons && !small
  const saved = !!wall && !!findFavorite(wall.id)
  const title = !settings.cleanFrame && home && !small
  const monochrome = family === "accessoryInline"
  if (monochrome) return <Text widgetURL={link}>{wall ? nameOf(wall) : t.app}</Text>
  return (
    <ZStack alignment="bottom" frame={points} widgetBackground={BASE} widgetURL={link}>
      {path ? <Image filePath={path} resizable scaleToFill frame={points} clipped widgetAccentedRenderingMode="fullColor" />
        : <VStack spacing={7} frame={points} background={BASE}>
            <Image systemName="photo.artframe" font={home ? "title" : "body"} foregroundStyle="white" />
            {home && !settings.cleanFrame ? <Text font="caption" foregroundStyle="white">{t.app}</Text> : null}
          </VStack>}
      {wall && (title || buttons) ? (
        <HStack spacing={2} padding={{ leading: 12, trailing: 4, bottom: 3 }} background={<Rectangle fill={SCRIM} />}>
          {title ? <Text font="caption" fontWeight="medium" foregroundStyle="white" lineLimit={1}>{nameOf(wall)}</Text> : null}
          <Spacer />
          {next ? <Button intent={NextWallpaperIntent({ scope })} buttonStyle="plain" accessibilityLabel={t.next}>
            <Image systemName="arrow.right" font="body" foregroundStyle="white" frame={{ width: 44, height: 44 }} contentShape="rect" />
          </Button> : null}
          {favorite ? <Button intent={ToggleFavoriteIntent({ id: wall.id, on: !saved, scope })} buttonStyle="plain" accessibilityLabel={saved ? t.removeFavorite : t.favorite}>
            <Image systemName={saved ? "heart.fill" : "heart"} font="body" foregroundStyle={saved ? "#ff9ca5" : "white"}
              frame={{ width: 44, height: 44 }} contentShape="rect" />
          </Button> : null}
        </HStack>
      ) : null}
    </ZStack>
  )
}

async function main() {
  const settings = loadSettings()
  const cached = available(readQueue(scope))
  if (recentlyTapped(scope)) {
    Widget.present(<Frame queue={cached} settings={settings} />, { policy: "after", date: new Date(Date.now() + FOUR_HOURS) })
    return
  }
  const favoritesMode = parameter.trim().toLowerCase() === "favorites" ||
    (parameter.trim().toLowerCase() !== "bing" && settings.widgetMode === "favorites")
  const signature = JSON.stringify([settings.story, favoritesMode, points.width, points.height])
  const needsRefresh = !cached?.entries.length || cached.signature !== signature || Date.now() - cached.updatedAt >= FOUR_HOURS
  let queue = cached
  let refreshed = !needsRefresh
  if (needsRefresh) {
    const fresh = await refresh(settings, signature, favoritesMode).catch(() => undefined)
    if (fresh) { queue = fresh; refreshed = true }
  }
  const delay = queue?.entries.length && refreshed ? FOUR_HOURS : RETRY_DELAY
  Widget.present(<Frame queue={queue} settings={settings} />, {
    policy: "after", date: new Date(Date.now() + delay),
  })
}

void main().catch(() => Widget.present(<Frame settings={loadSettings()} />))
