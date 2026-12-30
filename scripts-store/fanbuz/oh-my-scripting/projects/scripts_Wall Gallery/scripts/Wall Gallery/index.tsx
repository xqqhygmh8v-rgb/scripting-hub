import {
  EmptyView, Label, Navigation, Script, Tab, TabView, VStack, Widget,
  useCallback, useEffect, useMemo, useObservable, useRef, useState,
} from "scripting"
import { t } from "./i18n"
import {
  copyFavoritePreview, naturalVariant, previewSize, removeUnreferencedFavorites, thumbnail, trimCache,
} from "./media"
import { Explore } from "./pages/explore"
import type { ExploreJump } from "./pages/explore"
import { FILL, INK } from "./pages/components"
import { Library } from "./pages/library"
import { Today } from "./pages/today"
import { Viewer } from "./pages/viewer"
import { cleanText, record } from "./safe"
import { loadBing, loadWallhaven, mergeWallpapers } from "./sources"
import {
  cachedBing, FAV_THUMBS, findFavorite, findQueueEntry, loadFavorites, loadSettings,
  pathIfPresent, rememberBing, rememberFavoriteThumb, safeID, saveSettings, setFavorite,
  undoAddedFavorite, validScope,
} from "./store"
import type { Favorite, GalleryActions, Settings, Source, Variant, ViewerSnapshot, Wallpaper } from "./types"

const TODAY = 0
const EXPLORE = 1
const LIBRARY = 2
const hasTabs = parseInt(Device.systemVersion, 10) >= 18

// iOS 17 shows a blank page for Tab, so the page carries its own label there.
function tabPage(title: string, systemImage: string, value: number, content: JSX.Element) {
  return hasTabs
    ? <Tab title={title} systemImage={systemImage} value={value}>{content}</Tab>
    : <VStack tag={value} tabItem={<Label title={title} systemImage={systemImage} />} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>{content}</VStack>
}

type Launch = { tab?: "explore"; id?: string; source?: Source; variant?: Variant; scope?: string; query?: string }
type ViewSession = { snapshot: ViewerSnapshot; key: number }

function readLaunch(value: unknown): Launch {
  const params = record(value)
  const id = safeID(params.id) ? params.id : undefined
  const source = id?.startsWith("bing-") ? "bing" : id ? "wallhaven" : undefined
  return {
    id: params.source === undefined || params.source === source ? id : undefined,
    source,
    variant: params.variant === "portrait" || params.variant === "landscape" ? params.variant : undefined,
    scope: validScope(params.scope) ? params.scope : undefined,
    tab: params.tab === "explore" ? "explore" : undefined,
    query: cleanText(params.query, 120),
  }
}

export function viewerSnapshot(wallpaper: Wallpaper, items: Wallpaper[], variant?: Variant, preview?: string): ViewerSnapshot {
  const unique = mergeWallpapers([], items)
  const index = unique.findIndex((item) => item.id === wallpaper.id)
  return {
    items: index < 0 ? [wallpaper] : unique.slice(Math.max(0, index - 15), index + 16),
    initialId: wallpaper.id,
    initialVariant: variant,
    initialPreview: preview,
  }
}

function App({ initial }: { initial: Launch }) {
  const dismiss = Navigation.useDismiss()
  const tab = useObservable<number>(initial.tab === "explore" ? EXPLORE : TODAY)
  const [settings, setSettings] = useState(loadSettings)
  const [favorites, setFavorites] = useState<Favorite[]>([])
  const favoritesLoaded = useRef(false)
  const [revision, updateRevision] = useState(0)
  const favoriteUpdates = useRef(0)
  const [jump, setJump] = useState<ExploreJump | undefined>(undefined)
  const [session, setSession] = useState<ViewSession | undefined>(undefined)
  const [presented, setPresented] = useState(false)
  const version = useRef(0)
  const shown = useRef<ViewSession | undefined>(undefined)
  const pending = useRef<ViewSession | undefined>(undefined)
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const direct = useRef<AbortController | undefined>(undefined)
  const life = useRef(true)

  const alertStorage = () => { void Dialog.alert({ message: t.storageFailed, buttonLabel: t.ok }) }
  const bumpRevision = useCallback(() => {
    if (life.current) updateRevision(++favoriteUpdates.current)
  }, [])

  const syncFavorites = useCallback(() => {
    if (!life.current) return
    favoritesLoaded.current = true
    setFavorites(loadFavorites())
    bumpRevision()
  }, [bumpRevision])

  const upsertFavoriteState = useCallback((favorite?: Favorite, removedId?: string) => {
    if (!life.current) return
    bumpRevision()
    if (!favoritesLoaded.current) return
    setFavorites((current) => {
      if (removedId) return current.filter((item) => item.wallpaper.id !== removedId)
      if (!favorite) return current
      const next = [favorite, ...current.filter((item) => item.wallpaper.id !== favorite.wallpaper.id)]
      return next.sort((a, b) => b.addedAt - a.addedAt)
    })
  }, [bumpRevision])

  const show = useCallback((next: ViewSession) => {
    shown.current = next
    setSession(next)
    setPresented(true)
  }, [])

  const open = useCallback((wallpaper: Wallpaper, items: Wallpaper[], variant?: Variant, preview?: string) => {
    direct.current?.abort()
    const next = { snapshot: viewerSnapshot(wallpaper, items, variant, preview), key: ++version.current }
    if (closing.current !== undefined) pending.current = next
    else show(next)
  }, [show])

  const closeViewer = useCallback(() => {
    if (!shown.current || closing.current !== undefined) return
    setPresented(false)
    closing.current = setTimeout(() => {
      closing.current = undefined
      shown.current = undefined
      setSession(undefined)
      const next = pending.current
      pending.current = undefined
      if (next) show(next)
    }, 350)
  }, [show])

  const actions = useMemo<GalleryActions>(() => ({
    open,
    close: () => { dismiss() },
    isFavorite: (id) => !!findFavorite(id),
    favorite: (wallpaper, on, variant) => {
      try {
        const current = findFavorite(wallpaper.id)
        const format = variant ?? current?.variant ?? naturalVariant(wallpaper)
        const favorite = setFavorite(wallpaper, on, undefined, format)
        upsertFavoriteState(on ? favorite : undefined, on ? undefined : wallpaper.id)
        Widget.reloadAll()
        if (favorite && !pathIfPresent(FAV_THUMBS, favorite.thumb)) {
          void thumbnail(wallpaper, previewSize(wallpaper, 540, format, 1040), undefined, format, "low").then(async (path) => {
            const latest = findFavorite(wallpaper.id)
            if (latest?.addedAt !== favorite.addedAt || latest.variant !== format) return
            const name = await copyFavoritePreview(path, wallpaper, format)
            const verified = findFavorite(wallpaper.id)
            if (verified?.addedAt !== favorite.addedAt || verified.variant !== format) return
            rememberFavoriteThumb(wallpaper.id, favorite.addedAt, format, name)
            const updated = findFavorite(wallpaper.id)
            if (updated) upsertFavoriteState(updated)
          }).catch(() => {})
        }
        return favorite
      } catch { alertStorage(); return undefined }
    },
    undoFavorite: (id, addedAt) => {
      try {
        const current = findFavorite(id)
        undoAddedFavorite(id, addedAt)
        if (current?.addedAt === addedAt) upsertFavoriteState(undefined, id)
        else bumpRevision()
        Widget.reloadAll()
      } catch { alertStorage() }
    },
  }), [open, dismiss, upsertFavoriteState, bumpRevision])

  async function resolve(launch: Launch) {
    const { id, source } = launch
    if (!id || !source) return
    direct.current?.abort()
    if (shown.current?.snapshot.initialId === id && closing.current === undefined) return
    const controller = new AbortController()
    direct.current = controller
    const current = loadSettings()
    const match = findQueueEntry(id, launch.scope)
    const queue = match?.queue
    const entry = match?.entry
    const localBing = cachedBing(current.story)
    const favorite = findFavorite(id)
    let wallpaper = entry?.wallpaper ?? favorite?.wallpaper ?? localBing.find((item) => item.id === id)
    let context = queue?.entries.map((item) => item.wallpaper) ?? localBing
    try {
      if (!wallpaper && source === "bing") {
        context = await loadBing(current.story, { signal: controller.signal })
        rememberBing(current.story, context)
        wallpaper = context.find((item) => item.id === id)
      }
      if (!wallpaper && source === "wallhaven") wallpaper = await loadWallhaven(id, controller.signal)
      if (controller.signal.aborted || !life.current) return
      if (wallpaper) {
        const nearby = context.some((item) => item.id === id) ? context : [wallpaper]
        if (direct.current === controller) direct.current = undefined
        open(wallpaper, nearby, launch.variant ?? entry?.variant ?? favorite?.variant)
      } else void Dialog.alert({ message: t.linkFailed, buttonLabel: t.ok })
    } catch {
      if (!controller.signal.aborted && life.current) void Dialog.alert({ message: t.linkFailed, buttonLabel: t.ok })
    } finally {
      if (direct.current === controller) direct.current = undefined
    }
  }

  const active = tab.value
  useEffect(() => {
    if (active === "library" && !favoritesLoaded.current) syncFavorites()
  }, [active, syncFavorites])

  useEffect(() => {
    life.current = true
    const unsubscribe = Script.onResume(({ queryParameters }) => {
      if (favoritesLoaded.current) syncFavorites()
      else bumpRevision()
      setSettings(loadSettings())
      if (queryParameters) void resolve(readLaunch(queryParameters))
    })
    void resolve(initial)
    // Defer house-keeping out of the cold-start critical path so first frame & hero image win I/O.
    const maintenance = setTimeout(() => {
      if (!life.current) return
      void trimCache().catch(() => {})
      void removeUnreferencedFavorites().catch(() => {})
    }, 3500)
    return () => {
      life.current = false
      clearTimeout(maintenance)
      if (closing.current !== undefined) clearTimeout(closing.current)
      direct.current?.abort()
      unsubscribe()
    }
  }, [])

  const save = useCallback((patch: Partial<Settings>) => {
    try {
      setSettings(saveSettings(patch))
      Widget.reloadAll()
    } catch { alertStorage() }
  }, [])

  return <VStack frame={FILL} background={INK} preferredColorScheme="dark"
    fullScreenCover={{
      isPresented: presented, onChanged: (value) => { if (!value) closeViewer() },
      content: session ? <Viewer key={session.key} snapshot={session.snapshot} actions={actions}
        favoritesRevision={revision} close={closeViewer} explore={(color) => {
          setJump({ color, sequence: ++version.current })
          tab.setValue(EXPLORE)
          closeViewer()
        }} /> : <EmptyView />,
    }}>
    <TabView selection={tab}>
      {tabPage(t.today, "photo.on.rectangle.angled", TODAY,
        <VStack frame={FILL} background={INK}><Today settings={settings} actions={actions} active={active === TODAY && !presented} /></VStack>)}
      {tabPage(t.explore, "safari", EXPLORE,
        <VStack frame={FILL} background={INK}><Explore canvas={settings.canvas} initialQuery={initial.query ?? ""}
          actions={actions} active={active === EXPLORE && !presented} jump={jump} /></VStack>)}
      {tabPage(t.library, "heart.text.square", LIBRARY,
        <VStack frame={FILL} background={INK}><Library settings={settings} favorites={favorites} actions={actions} save={save}
          active={active === LIBRARY && !presented} /></VStack>)}
    </TabView>
  </VStack>
}

export async function presentGallery(params?: unknown) {
  await Navigation.present({
    element: <App initial={readLaunch(params)} />, modalPresentationStyle: "fullScreen", swipeBackBehavior: "disabled",
  })
  Script.exit()
}

if (Script.env === "index") void presentGallery(Script.queryParameters).catch(() => Script.exit())
