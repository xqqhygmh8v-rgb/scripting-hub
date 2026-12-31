import { AppEvents, Script, useEffect, useRef } from "scripting"
import type { Hub } from "./hub"
import { OFFICIAL_ID } from "./types"
import type { Settings } from "./types"
import { loadRefreshAttempt, recentTimestamp, saveRefreshAttempt, scanIsRecent } from "./store"

const FAST_INTERVAL = 3000
const SLOW_INTERVAL = 15_000
const FAST_PERIOD = 60_000
const CHECK_PERIOD = 10 * 60_000

export function onSceneActive(listener: (active: boolean) => void): () => void {
  const scenePhase = typeof AppEvents === "undefined" ? undefined : AppEvents.scenePhase
  if (typeof scenePhase?.addListener !== "function" || typeof scenePhase.removeListener !== "function") return () => {}
  let active = true
  const onChange = (phase: "active" | "inactive" | "background") => {
    if ((phase === "active") === active) return
    active = !active
    listener(active)
  }
  scenePhase.addListener(onChange)
  return () => scenePhase.removeListener(onChange)
}

type HomeTabEvent = "selected" | "reselected" | "deselected"
const homeScript = Script as typeof Script & {
  onHomeTabEvent?: (listener: (event: HomeTabEvent) => void) => () => void
}

// Begin listening before HubLaunch reads the cache. Tab and scene events aren't replayed.
export function useEntryVisibility(reselect?: { current: (() => void) | undefined }) {
  const entry = useRef({ visible: true, onChange: undefined as ((visible: boolean) => void) | undefined }).current
  useEffect(() => {
    let selected = true
    let active = true
    function update() {
      const visible = selected && active
      if (entry.visible === visible) return
      entry.visible = visible
      entry.onChange?.(visible)
    }
    const offTab = reselect && typeof homeScript.onHomeTabEvent === "function" ? homeScript.onHomeTabEvent((event) => {
      if (event === "reselected") return reselect.current?.()
      selected = event === "selected"
      update()
    }) : undefined
    const offScene = onSceneActive((value) => {
      active = value
      update()
    })
    return () => {
      offScene()
      if (typeof offTab === "function") offTab()
    }
  }, [])
  return entry
}

export type EntryVisibility = ReturnType<typeof useEntryVisibility>

export function useVisibleResume(app: Hub, entry: EntryVisibility) {
  const checks = useResume(app)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    function resume(visible: boolean, initial = false) {
      if (timer !== undefined) clearTimeout(timer)
      if (!visible) return checks.stop()
      timer = setTimeout(() => {
        if (entry.visible) checks.start(initial)
      }, initial && app.activity.value.entries.length ? 600 : 0)
    }
    entry.onChange = resume
    resume(entry.visible, true)
    return () => {
      entry.onChange = undefined
      resume(false)
    }
  }, [])
}

export function checkDelay(settings: Settings, now: number): number | undefined {
  const at = latestImport(settings)
  if (at === undefined) return
  const elapsed = Math.abs(now - at)
  return elapsed < FAST_PERIOD ? FAST_INTERVAL : elapsed < CHECK_PERIOD ? SLOW_INTERVAL : undefined
}

function latestImport({ fileAccessEnabled, pending }: Settings) {
  if (!fileAccessEnabled || !pending.length) return
  return Math.max(...pending.map((item) => item.at ?? 0))
}

// Scripting doesn’t report when an import finishes, and its import screen may not make the scene inactive.
// Check on every return, and keep checking for a while after an import has been opened.
export function usePendingChecks(app: Hub) {
  const state = useRef({
    running: false, watched: undefined as number | undefined, timer: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current

  function clear() {
    if (state.timer !== undefined) clearTimeout(state.timer)
    state.timer = undefined
  }

  function schedule(settings: Settings) {
    clear()
    state.watched = latestImport(settings)
    const delay = state.running ? checkDelay(settings, Date.now()) : undefined
    if (delay === undefined) return
    state.timer = setTimeout(() => {
      state.timer = undefined
      void check()
    }, delay)
  }

  async function check() {
    if (app.activity.value.settings.fileAccessEnabled) await app.verify()
    schedule(app.data.value.settings)
  }

  function start() {
    state.running = true
    return check()
  }

  function stop() {
    state.running = false
    clear()
  }

  useEffect(() => {
    const onChange = ({ settings }: typeof app.data.value) => {
      if (latestImport(settings) !== state.watched) schedule(settings)
    }
    app.data.subscribe(onChange)
    return () => {
      app.data.unsubscribe(onChange)
      stop()
    }
  }, [])

  return { start, stop }
}

const REFRESH_COOLDOWN = 30 * 60_000
const RETRY_COOLDOWN = 5 * 60_000

export function shouldAutoRefresh(now: number, refreshedAt?: number, attemptedAt = 0) {
  const validRefreshed = recentTimestamp(refreshedAt, now)
  const validAttempted = recentTimestamp(attemptedAt, now) ?? 0
  return (validRefreshed === undefined || now - validRefreshed >= REFRESH_COOLDOWN) &&
    (!validAttempted || now - validAttempted >= RETRY_COOLDOWN)
}

// Both entry points use the same refresh policy. Local reads never delay the first index request.
export function useResume(app: Hub) {
  const checks = usePendingChecks(app)
  const pending = useRef({
    visible: false, firstLoad: undefined as Promise<void> | undefined,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current

  function afterFirstLoad() {
    pending.firstLoad = undefined
    if (!pending.visible || app.activity.value.settings.access !== "off" || pending.timer !== undefined) return
    // Yield to the list (or its error state) before presenting a permission prompt.
    pending.timer = setTimeout(() => {
      pending.timer = undefined
      if (pending.visible) void app.enable(() => pending.visible)
    }, 0)
  }

  function stop() {
    pending.visible = false
    if (pending.timer !== undefined) clearTimeout(pending.timer)
    pending.timer = undefined
    checks.stop()
  }

  function start(initial: boolean) {
    pending.visible = true
    const current = app.activity.value
    const synced = initial && !current.cacheError
      ? { officialRefreshedAt: current.snapshots[OFFICIAL_ID]?.refreshedAt }
      : app.syncFromStorage()
    const now = Date.now()
    const state = app.activity.value
    const official = state.snapshots[OFFICIAL_ID]
    // Pre-1.3 snapshots don't carry checksums. Fetch them before the next direct install.
    const legacy = official?.entries.length && !official.entries.some((item) => item.sha256 || item.packageSha256)
    // Another entry may have just started fetching. Its cooldown isn't a loaded list.
    const firstLoad = state.starting && !state.entries.length
    if (firstLoad || shouldAutoRefresh(now, legacy ? undefined : synced?.officialRefreshedAt, loadRefreshAttempt())) {
      saveRefreshAttempt(now)
      const refresh = app.refreshAll({ silent: true }).then(() => {
        if (app.activity.value.errors[OFFICIAL_ID] || app.activity.value.cacheError) saveRefreshAttempt(Date.now())
      })
      if (firstLoad) {
        pending.firstLoad = refresh
        void refresh.then(afterFirstLoad)
      }
    }
    app.finishStarting()
    if (state.settings.fileAccessEnabled) {
      if (!scanIsRecent(now) || state.needsReload) void app.scan()
    } else if (!pending.firstLoad) {
      afterFirstLoad()
    }
    void checks.start()
  }
  return { start, stop }
}
