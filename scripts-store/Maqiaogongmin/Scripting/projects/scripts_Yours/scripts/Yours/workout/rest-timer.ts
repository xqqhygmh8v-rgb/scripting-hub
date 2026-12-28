// Rest timer state machine (deadline-based, clamp [5, 3600], single-fire overtime haptics).
// Mirrors local_gym_session_navigation.dart:31-68,213-245 & session_actions.dart:30-58.

export const MIN_REST_SECONDS = 5
export const MAX_REST_SECONDS = 3600
export const REST_STEP_SECONDS = 15
export const OVERTIME_HIGHLIGHT_MS = 1100
export const OVERTIME_HAPTIC_GAP_MS = 120

export interface RestTimerState {
  active: boolean
  startedAtMs: number
  plannedSeconds: number
  deadlineMs: number
  targetFlat: number | null
  sourceLogId: number | null
  adjusted?: boolean
  overtimeTriggered: boolean
  highlightUntilMs: number | null
}

export const SHEEN_MS = 1000

export function sheenStart(timer: RestTimerState, index: number, now: number): number | null {
  if (!timer.active || timer.targetFlat !== index || timer.highlightUntilMs == null) return null
  const start = timer.highlightUntilMs - OVERTIME_HIGHLIGHT_MS
  return now >= start && now < start + SHEEN_MS ? start : null
}

export interface RestTimerSnapshot {
  active: boolean
  targetFlat: number | null
  remainingSeconds: number // negative when in overtime
  overtimeSeconds: number
  isOvertime: boolean
  progress: number // 1.0 -> 0.0 draining liquid fill
  elapsedSeconds: number
  plannedSeconds: number
  shouldFireOvertimeHaptic: boolean
  isHighlighted: boolean
}

export function createIdleRestTimer(): RestTimerState {
  return {
    active: false,
    startedAtMs: 0,
    plannedSeconds: 0,
    deadlineMs: 0,
    targetFlat: null,
    sourceLogId: null,
    overtimeTriggered: false,
    highlightUntilMs: null,
  }
}

export function startRestTimer(
  nowMs: number,
  plannedSeconds: number,
  targetFlat: number | null,
  sourceLogId: number | null
): RestTimerState {
  const clamped = Math.max(0, Math.min(MAX_REST_SECONDS, Math.round(plannedSeconds)))
  if (clamped <= 0 || targetFlat == null) {
    return createIdleRestTimer()
  }
  return {
    active: true,
    startedAtMs: nowMs,
    plannedSeconds: clamped,
    deadlineMs: nowMs + clamped * 1000,
    targetFlat,
    sourceLogId,
    overtimeTriggered: false,
    highlightUntilMs: null,
  }
}

export function adjustRestTimer(
  state: RestTimerState,
  deltaSeconds: number,
  nowMs: number
): RestTimerState {
  if (!state.active) return state
  const elapsedSeconds = Math.max(0, (nowMs - state.startedAtMs) / 1000)
  let nextPlanned = state.plannedSeconds + deltaSeconds
  // Clamp within [5, 3600] while trying to keep at least 5s remaining from now
  const minFromNow = Math.ceil(elapsedSeconds) + MIN_REST_SECONDS
  if (deltaSeconds < 0) {
    if (state.plannedSeconds <= minFromNow) return state
    nextPlanned = Math.max(minFromNow, nextPlanned)
  } else {
    nextPlanned = Math.min(MAX_REST_SECONDS, Math.max(MIN_REST_SECONDS, nextPlanned))
  }
  const nextDeadlineMs = state.startedAtMs + nextPlanned * 1000
  const stillOvertime = nowMs >= nextDeadlineMs
  return {
    ...state,
    plannedSeconds: nextPlanned,
    deadlineMs: nextDeadlineMs,
    adjusted: state.adjusted || nextPlanned !== state.plannedSeconds,
    highlightUntilMs: stillOvertime ? state.highlightUntilMs : null,
  }
}

export function evaluateRestTimer(
  state: RestTimerState,
  nowMs: number
): { nextState: RestTimerState; snapshot: RestTimerSnapshot } {
  if (!state.active || state.plannedSeconds <= 0) {
    return {
      nextState: state,
      snapshot: {
        active: false,
        targetFlat: null,
        remainingSeconds: 0,
        overtimeSeconds: 0,
        isOvertime: false,
        progress: 0,
        elapsedSeconds: 0,
        plannedSeconds: 0,
        shouldFireOvertimeHaptic: false,
        isHighlighted: false,
      },
    }
  }

  const elapsedMs = Math.max(0, nowMs - state.startedAtMs)
  const remainingMs = state.deadlineMs - nowMs
  const isOvertime = remainingMs <= 0
  let shouldFireOvertimeHaptic = false
  let nextState = state

  if (isOvertime && !state.overtimeTriggered) {
    shouldFireOvertimeHaptic = true
    nextState = {
      ...state,
      overtimeTriggered: true,
      highlightUntilMs: nowMs + OVERTIME_HIGHLIGHT_MS,
    }
  }

  const remainingSeconds = isOvertime
    ? -Math.floor(-remainingMs / 1000)
    : Math.ceil(remainingMs / 1000)
  const overtimeSeconds = isOvertime ? Math.floor(-remainingMs / 1000) : 0
  const progress = Math.max(0, Math.min(1, remainingMs / (state.plannedSeconds * 1000)))
  const isHighlighted =
    nextState.highlightUntilMs != null && nowMs < nextState.highlightUntilMs

  return {
    nextState,
    snapshot: {
      active: true,
      targetFlat: state.targetFlat,
      remainingSeconds,
      overtimeSeconds,
      isOvertime,
      progress,
      elapsedSeconds: Math.floor(elapsedMs / 1000),
      plannedSeconds: state.plannedSeconds,
      shouldFireOvertimeHaptic,
      isHighlighted,
    },
  }
}

export function formatRestCountdown(remainingSeconds: number): string {
  const isNeg = remainingSeconds < 0
  const abs = Math.abs(Math.floor(remainingSeconds))
  const m = Math.floor(abs / 60)
  const s = abs % 60
  const core = `${m}:${String(s).padStart(2, "0")}`
  return isNeg ? `+${core}` : core
}
