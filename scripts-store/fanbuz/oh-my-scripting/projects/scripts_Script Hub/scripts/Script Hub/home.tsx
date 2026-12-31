import { NavigationStack, Script, useEffect, useRef } from "scripting"
import { onSceneActive, usePendingChecks } from "./checks"
import { useHub } from "./hub"
import { DiscoverPage } from "./pages/discover"
import { OFFICIAL_ID } from "./registry"
import { loadRefreshAttempt, recentTimestamp, saveRefreshAttempt } from "./store"

const SCAN_COOLDOWN = 30_000
const REFRESH_COOLDOWN = 30 * 60_000
const RETRY_COOLDOWN = 5 * 60_000
type HomeTabEvent = "selected" | "reselected" | "deselected"
const homeScript = Script as typeof Script & {
  onHomeTabEvent?: (listener: (event: HomeTabEvent) => void) => () => void
}

export function shouldAutoRefresh(now: number, refreshedAt?: number, attemptedAt = 0) {
  const validRefreshed = recentTimestamp(refreshedAt, now)
  const validAttempted = recentTimestamp(attemptedAt, now) ?? 0
  return (validRefreshed === undefined || now - validRefreshed >= REFRESH_COOLDOWN) &&
    (!validAttempted || now - validAttempted >= RETRY_COOLDOWN)
}

export function HomeHub() {
  const reselect = useRef<(() => void) | undefined>(undefined)
  const lifecycle = useRef({
    mounted: false, selected: true, active: true,
    lastScan: -Infinity, lastAttempt: 0, lastDownloads: -Infinity, resumeId: 0,
    resumeTimer: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current
  const isVisible = () => lifecycle.mounted && lifecycle.selected && lifecycle.active
  const app = useHub()
  const checks = usePendingChecks(app)

  async function resume(initial: boolean) {
    if (!isVisible()) return
    const id = ++lifecycle.resumeId
    const isCurrent = () => id === lifecycle.resumeId && isVisible()
    // useHub just read the index on mount. Re-sync on every later return from another tab or app.
    const synced = initial && !app.data.value.cacheError
      ? { officialRefreshedAt: app.data.value.snapshots[OFFICIAL_ID]?.refreshedAt }
      : app.syncFromStorage()
    await checks.start()
    if (!isCurrent()) return
    const scanNow = Date.now()
    const lastScan = recentTimestamp(lifecycle.lastScan, scanNow)
    if (app.data.value.settings.fileAccessEnabled && (lastScan === undefined || scanNow - lastScan >= SCAN_COOLDOWN)) {
      lifecycle.lastScan = scanNow
      await app.scan()
    }
    if (!isCurrent()) return
    const now = Date.now()
    const attemptedAt = Math.max(recentTimestamp(lifecycle.lastAttempt, now) ?? 0, recentTimestamp(loadRefreshAttempt(), now) ?? 0)
    if (shouldAutoRefresh(now, synced?.officialRefreshedAt, attemptedAt)) {
      lifecycle.lastAttempt = now
      saveRefreshAttempt(now)
      lifecycle.lastDownloads = now
      await app.refreshAll({ silent: true })
      if (app.data.value.errors[OFFICIAL_ID] || app.data.value.cacheError) {
        lifecycle.lastAttempt = Date.now()
        saveRefreshAttempt(lifecycle.lastAttempt)
      }
    } else if (now - (recentTimestamp(lifecycle.lastDownloads, now) ?? -Infinity) >= RETRY_COOLDOWN) {
      lifecycle.lastDownloads = now
      await app.refreshDownloads()
    }
  }

  function pause() {
    ++lifecycle.resumeId
    if (lifecycle.resumeTimer !== undefined) clearTimeout(lifecycle.resumeTimer)
    lifecycle.resumeTimer = undefined
    checks.stop()
  }

  function scheduleResume(initial = false) {
    if (!isVisible() || lifecycle.resumeTimer !== undefined) return
    lifecycle.resumeTimer = setTimeout(() => {
      lifecycle.resumeTimer = undefined
      void resume(initial)
    }, 0)
  }

  useEffect(() => {
    lifecycle.mounted = true
    const unsubscribe = typeof homeScript.onHomeTabEvent === "function" ? homeScript.onHomeTabEvent((event) => {
      if (event === "reselected") {
        reselect.current?.()
      } else {
        lifecycle.selected = event === "selected"
        if (lifecycle.selected) scheduleResume()
        else pause()
      }
    }) : undefined

    const unsubscribeScene = onSceneActive((active) => {
      lifecycle.active = active
      if (active) scheduleResume()
      else pause()
    })
    scheduleResume(true)
    return () => {
      lifecycle.mounted = false
      pause()
      if (typeof unsubscribe === "function") unsubscribe()
      unsubscribeScene()
    }
  }, [])

  return <NavigationStack>
    <DiscoverPage app={app} home={{
      reselect,
      onOpenInstalled() {
        app.syncFromStorage()
        void app.verify()
      },
    }} />
  </NavigationStack>
}
