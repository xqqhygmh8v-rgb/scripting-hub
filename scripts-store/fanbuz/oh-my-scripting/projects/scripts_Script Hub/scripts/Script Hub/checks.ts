import { AppEvents, useEffect, useRef } from "scripting"
import type { Hub } from "./hub"
import type { Settings } from "./types"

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
    await app.verify()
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
