// Pure TypeScript workout session controller managing active deck state, drafts,
// set completion/update/rollback, undo, rest timer, and mid-workout exercise replacement.

import type {
  TrainingAction,
  WorkoutLog,
  WorkoutMood,
  WorkoutSession,
  WorkoutSetDraft,
} from "../data/models"
import { normalizeRecordMode, normalizeTargetSetsForRecordMode } from "../data/models"
import type { LocalTrainingRepository } from "../data/training-repo"
import type { GymSetRef, GymSetStatus } from "./deck"
import {
  buildFlatSets,
  findFlatIndex,
  isFlatDone,
  nextPendingAfter,
  resolveExpectedFlat,
  statusOfFlat,
} from "./deck"
import type { RestTimerState } from "./rest-timer"
import {
  adjustRestTimer,
  createIdleRestTimer,
  evaluateRestTimer,
  startRestTimer,
} from "./rest-timer"

export interface SetInputValues {
  weightText: string
  repsText: string
  durationText: string
  restText: string
  noteText: string
  noteEdited: boolean
}

export interface GymSetCardViewModel {
  flatIndex: number
  exerciseIndex: number
  setIndex: number
  targetSets: number
  action: TrainingAction
  status: GymSetStatus
  isDone: boolean
  isFreeRecord: boolean
  inputs: SetInputValues
  savedLog: WorkoutLog | null
}

function draftKey(actionIndex: number, setIndex: number): string {
  return `${actionIndex}:${setIndex}`
}

function formatNumberInput(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return ""
  return Number.isInteger(n) ? String(n) : String(n)
}

function parseOptionalNumber(text: string): number | null {
  const t = text.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

function parseOptionalInt(text: string): number | null {
  const n = parseOptionalNumber(text)
  return n == null ? null : Math.round(n)
}

export interface WorkoutSessionControllerOptions {
  repo: LocalTrainingRepository
  nowMs?: () => number
  onRestOvertimeHaptic?: () => void
  onChange?: () => void
}

export class WorkoutSessionController {
  private readonly repo: LocalTrainingRepository
  private readonly nowMs: () => number
  private readonly onRestOvertimeHaptic?: () => void
  private readonly onChange?: () => void

  session: WorkoutSession | null = null
  actions: TrainingAction[] = []
  logs: WorkoutLog[] = []
  drafts: Map<string, WorkoutSetDraft> = new Map()
  flatSets: GymSetRef[] = []

  exerciseIndex = 0
  setIndex = 1
  finished = false
  saving = false
  lastError: string | null = null

  private readonly freeStarts = new Map<string, number>()
  private expectedFlatState: number | null = null
  restTimer: RestTimerState = createIdleRestTimer()

  constructor(options: WorkoutSessionControllerOptions) {
    this.repo = options.repo
    this.nowMs = options.nowMs ?? (() => Date.now())
    this.onRestOvertimeHaptic = options.onRestOvertimeHaptic
    this.onChange = options.onChange
  }

  private emit() {
    this.onChange?.()
  }

  load(session: WorkoutSession, logs: WorkoutLog[], drafts: WorkoutSetDraft[]): void {
    this.freeStarts.clear()
    this.session = session
    this.actions = session.actionsSnapshot.map((a) => ({ ...a }))
    this.logs = [...logs]
    this.drafts = new Map()
    for (const d of drafts) {
      this.drafts.set(draftKey(d.actionIndex, d.setIndex), { ...d })
    }
    this.flatSets = buildFlatSets(this.actions)
    this.restTimer = createIdleRestTimer()
    this.lastError = null

    const next = nextPendingAfter(this.flatSets, this.logs, -1)
    if (this.flatSets.length === 0) {
      this.finished = true
      this.expectedFlatState = null
      this.exerciseIndex = 0
      this.setIndex = 1
    } else if (next == null) {
      this.finished = true
      this.expectedFlatState = null
      const last = this.flatSets[this.flatSets.length - 1]
      this.exerciseIndex = last.exerciseIndex
      this.setIndex = last.setIndex
    } else {
      this.finished = false
      this.expectedFlatState = next
      const ref = this.flatSets[next]
      this.exerciseIndex = ref.exerciseIndex
      this.setIndex = ref.setIndex
    }
    this.emit()
  }

  clear(): void {
    this.session = null
    this.actions = []
    this.logs = []
    this.drafts.clear()
    this.flatSets = []
    this.exerciseIndex = 0
    this.setIndex = 1
    this.finished = false
    this.expectedFlatState = null
    this.restTimer = createIdleRestTimer()
    this.lastError = null
    this.emit()
  }

  get flatIndex(): number {
    return findFlatIndex(this.flatSets, this.exerciseIndex, this.setIndex)
  }

  get expectedFlat(): number | null {
    return resolveExpectedFlat(
      this.flatSets,
      this.logs,
      this.expectedFlatState,
      this.restTimer.active ? this.restTimer.targetFlat : null
    )
  }

  get isActive(): boolean {
    return this.session != null && this.session.endedAt == null
  }

  get currentAction(): TrainingAction | null {
    return this.actions[this.exerciseIndex] ?? null
  }

  get savedLogForCurrent(): WorkoutLog | null {
    return this.getSavedLog(this.exerciseIndex, this.setIndex)
  }

  getSavedLog(actionIndex: number, setIndex: number): WorkoutLog | null {
    for (let i = this.logs.length - 1; i >= 0; i--) {
      const l = this.logs[i]
      if (l.actionIndex === actionIndex && l.setIndex === setIndex) return l
    }
    return null
  }

  /**
   * Resolves input display strings in exact priority order:
   * 1. Set draft (preserves raw half-typed decimals & blanks)
   * 2. Saved log value
   * 3. Plan target
   */
  resolveInputs(actionIndex: number, setIndex: number): SetInputValues {
    const action = this.actions[actionIndex]
    const draft = this.drafts.get(draftKey(actionIndex, setIndex))
    const log = this.getSavedLog(actionIndex, setIndex)
    const isFree = normalizeRecordMode(action?.recordMode) === "free"

    const weightText =
      draft != null
        ? draft.weightText
        : log != null
          ? formatNumberInput(log.hasActualValues ? log.actualWeight : log.weight)
          : formatNumberInput(action?.targetWeight)

    const repsText =
      draft != null
        ? draft.repsText
        : log != null
          ? formatNumberInput(log.hasActualValues ? log.actualReps : log.reps)
          : isFree
            ? ""
            : formatNumberInput(action?.targetReps)

    const durationText =
      draft != null
        ? draft.durationText
        : log != null
          ? formatNumberInput(
              log.hasActualValues ? log.actualDurationSeconds : log.durationSeconds
            )
          : isFree
            ? formatNumberInput(action?.targetDurationSeconds ?? 0)
            : ""

    const restText =
      draft != null
        ? draft.restText
        : log?.restSeconds != null
          ? formatNumberInput(log.restSeconds)
          : formatNumberInput(action?.restSeconds)

    const noteText = draft != null ? draft.noteText : log != null ? log.note : ""
    const noteEdited = draft != null ? draft.noteEdited : log != null ? log.noteEdited : false

    return { weightText, repsText, durationText, restText, noteText, noteEdited }
  }

  getCardViewModels(): GymSetCardViewModel[] {
    const exp = this.expectedFlat
    return this.flatSets.map((ref, idx) => {
      const action = this.actions[ref.exerciseIndex]
      const status = statusOfFlat(this.flatSets, this.logs, idx, exp)
      const isFreeRecord = normalizeRecordMode(action.recordMode) === "free"
      return {
        flatIndex: idx,
        exerciseIndex: ref.exerciseIndex,
        setIndex: ref.setIndex,
        targetSets: normalizeTargetSetsForRecordMode(action.recordMode, action.targetSets),
        action,
        status,
        isDone: status === "done",
        isFreeRecord,
        inputs: this.resolveInputs(ref.exerciseIndex, ref.setIndex),
        savedLog: this.getSavedLog(ref.exerciseIndex, ref.setIndex),
      }
    })
  }

  /**
   * Viewing/swiping to another card ONLY moves the viewport cursor.
   * It never changes `expectedFlat` and never resets an active rest timer.
   */
  jumpToFlat(i: number): boolean {
    if (this.flatSets.length === 0 || i < 0 || i >= this.flatSets.length) return false
    const ref = this.flatSets[i]
    this.finished = false
    this.exerciseIndex = ref.exerciseIndex
    this.setIndex = ref.setIndex
    this.emit()
    return true
  }

  freeSeconds(actionIndex: number, setIndex: number): number | null {
    const start = this.freeStarts.get(draftKey(actionIndex, setIndex))
    return start == null ? null : Math.max(0, Math.floor((this.nowMs() - start) / 1000))
  }

  startFreeClock(actionIndex: number, setIndex: number): void {
    if (!this.isActive || this.saving || this.exerciseIndex !== actionIndex || this.setIndex !== setIndex ||
        this.actions[actionIndex]?.recordMode !== "free" || this.getSavedLog(actionIndex, setIndex) ||
        this.freeSeconds(actionIndex, setIndex) != null) return
    this.freeStarts.set(draftKey(actionIndex, setIndex), this.nowMs())
    this.emit()
  }

  async stopFreeClock(actionIndex: number, setIndex: number): Promise<void> {
    const seconds = this.freeSeconds(actionIndex, setIndex)
    if (seconds == null || this.saving) return
    try {
      await this.updateDraft(actionIndex, setIndex, { durationText: String(seconds) })
    } catch (err) {
      this.lastError = String(err)
      this.emit()
    }
  }

  private noteWrites = Promise.resolve()

  async saveNote(actionIndex: number, setIndex: number): Promise<boolean> {
    if (!this.isActive || this.saving) return false
    this.saving = true
    this.lastError = null
    this.emit()
    try {
      await this.noteWrites
      const draft = this.drafts.get(draftKey(actionIndex, setIndex))
      if (!draft) return true
      const log = this.getSavedLog(actionIndex, setIndex)
      if (log && (draft.noteText !== log.note || draft.noteEdited !== log.noteEdited)) {
        await this.repo.saveCompletedNote(log, draft)
      } else {
        await this.repo.upsertSetDraft(draft)
      }
      return true
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
      return false
    } finally {
      this.saving = false
      this.emit()
    }
  }

  /** Persist raw input from typing and steppers without normalizing partial numbers. */
  async updateDraft(
    actionIndex: number,
    setIndex: number,
    patch: Partial<SetInputValues>
  ): Promise<void> {
    if (!this.session) return
    const current = this.resolveInputs(actionIndex, setIndex)
    const next: WorkoutSetDraft = {
      sessionId: this.session.id,
      actionIndex,
      setIndex,
      weightText: patch.weightText !== undefined ? patch.weightText : current.weightText,
      repsText: patch.repsText !== undefined ? patch.repsText : current.repsText,
      durationText: patch.durationText !== undefined ? patch.durationText : current.durationText,
      restText: patch.restText !== undefined ? patch.restText : current.restText,
      noteText: patch.noteText !== undefined ? patch.noteText : current.noteText,
      noteEdited: patch.noteEdited !== undefined ? patch.noteEdited : current.noteEdited,
      updatedAt: Math.floor(this.nowMs() / 1000),
    }
    if (patch.durationText !== undefined) this.freeStarts.delete(draftKey(actionIndex, setIndex))
    this.drafts.set(draftKey(actionIndex, setIndex), next)
    this.emit()
    if (patch.noteText === undefined) {
      await this.repo.upsertSetDraft(next)
      return
    }
    // Persist only the latest pending edit, in order, before the sheet closes.
    this.noteWrites = this.noteWrites.then(async () => {
      if (this.drafts.get(draftKey(actionIndex, setIndex)) === next) await this.repo.upsertSetDraft(next)
    }).catch(err => {
      this.lastError = err instanceof Error ? err.message : String(err)
      this.emit()
    })
    await this.noteWrites
  }

  /**
   * Completes a pending set or atomically updates an already-completed set.
   * - Updating a done set does NOT duplicate logs, restart rest, or move expectedFlat.
   * - On failure, rolls back UI error state cleanly and keeps previous values.
   */
  async submitSet(
    actionIndex: number,
    setIndex: number,
    overrideInputs?: Partial<SetInputValues>
  ): Promise<{ ok: boolean; isUpdate: boolean; targetFlat: number | null; finishedNow: boolean }> {
    if (!this.session || this.saving) {
      return { ok: false, isUpdate: false, targetFlat: null, finishedNow: false }
    }
    const action = this.actions[actionIndex]
    if (!action) {
      return { ok: false, isUpdate: false, targetFlat: null, finishedNow: false }
    }

    const existing = this.getSavedLog(actionIndex, setIndex)
    const isUpdate = existing != null
    const base = this.resolveInputs(actionIndex, setIndex)
    const inputs: SetInputValues = { ...base, ...overrideInputs }
    const mode = normalizeRecordMode(action.recordMode)

    const timed = this.freeSeconds(actionIndex, setIndex)
    if (timed != null && overrideInputs?.durationText === undefined) inputs.durationText = String(timed)
    const actualWeight = parseOptionalNumber(inputs.weightText)
    const actualReps = mode === "free" ? null : parseOptionalInt(inputs.repsText)
    const actualDurationSeconds = mode === "free" ? parseOptionalInt(inputs.durationText) : null
    const restSeconds = parseOptionalInt(inputs.restText) ?? action.restSeconds ?? null

    const weight = actualWeight ?? 0
    const reps = mode === "free" ? 0 : (actualReps ?? 0)
    const durationSeconds = mode === "free" ? (actualDurationSeconds ?? 0) : 0

    const currentFlat = findFlatIndex(this.flatSets, actionIndex, setIndex)
    this.saving = true
    this.lastError = null
    this.emit()

    try {
      const timer = this.restTimer
      const source = !isUpdate && timer.active && timer.adjusted
        ? this.logs.find((log) => log.id === timer.sourceLogId)
        : undefined
      const saved = await this.repo.saveSetLog({
        sessionId: this.session.id,
        routineId: this.session.routineId,
        dayId: this.session.dayId,
        exerciseName: action.exerciseName,
        actionIndex,
        setIndex,
        recordMode: mode,
        weight,
        reps,
        durationSeconds,
        actualWeight,
        actualReps,
        actualDurationSeconds,
        restSeconds,
        note: inputs.noteText,
        noteEdited: inputs.noteEdited || inputs.noteText.trim().length > 0,
      }, source ? { logId: source.id, seconds: timer.plannedSeconds } : undefined)
      if (source) source.restSeconds = timer.plannedSeconds

      // Update local state atomically
      const idx = this.logs.findIndex(
        (l) => l.actionIndex === actionIndex && l.setIndex === setIndex
      )
      if (idx >= 0) this.logs[idx] = saved
      else this.logs.push(saved)
      this.freeStarts.delete(draftKey(actionIndex, setIndex))
      this.drafts.delete(draftKey(actionIndex, setIndex))

      if (isUpdate) {
        // Atomic update: preserve expectedFlat and restTimer
        return { ok: true, isUpdate: true, targetFlat: null, finishedNow: this.finished }
      }

      const nextFlat = nextPendingAfter(this.flatSets, this.logs, currentFlat)
      if (nextFlat == null) {
        this.finished = true
        this.expectedFlatState = null
        this.restTimer = createIdleRestTimer()
        return { ok: true, isUpdate: false, targetFlat: null, finishedNow: true }
      }

      this.finished = false
      this.expectedFlatState = nextFlat
      if (restSeconds != null && restSeconds > 0) {
        this.restTimer = startRestTimer(this.nowMs(), restSeconds, nextFlat, saved.id)
      } else {
        this.restTimer = createIdleRestTimer()
      }
      return { ok: true, isUpdate: false, targetFlat: nextFlat, finishedNow: false }
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
      return { ok: false, isUpdate, targetFlat: null, finishedNow: false }
    } finally {
      this.saving = false
      this.emit()
    }
  }

  /**
   * Moves the cursor to the target flat set after the 260ms success dwell.
   * Persistence never depends on this being called.
   */
  advanceToFlat(targetFlat: number): void {
    const ref = this.flatSets[targetFlat]
    if (!ref) return
    this.finished = false
    this.exerciseIndex = ref.exerciseIndex
    this.setIndex = ref.setIndex
    this.emit()
  }

  async undoSet(actionIndex: number, setIndex: number): Promise<void> {
    if (!this.isActive || !this.session || this.saving) return
    const log = this.getSavedLog(actionIndex, setIndex)
    if (!log) return
    const draft: WorkoutSetDraft = {
      sessionId: this.session.id, actionIndex, setIndex,
      ...this.resolveInputs(actionIndex, setIndex),
      updatedAt: Math.floor(this.nowMs() / 1000),
    }
    this.saving = true
    this.lastError = null
    this.emit()
    try {
      await this.repo.undoSetLog(draft)
      this.drafts.set(draftKey(actionIndex, setIndex), draft)
      this.logs = this.logs.filter(l => l.id !== log.id)
      this.finished = false
      this.expectedFlatState = findFlatIndex(this.flatSets, actionIndex, setIndex)
      this.exerciseIndex = actionIndex
      this.setIndex = setIndex
      this.restTimer = createIdleRestTimer()
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
    } finally {
      this.saving = false
      this.emit()
    }
  }

  async undoLastFromCompletion(): Promise<void> {
    if (!this.finished || !this.logs.length) return
    const log = this.logs[this.logs.length - 1]
    await this.undoSet(log.actionIndex, log.setIndex)
  }

  adjustRest(deltaSeconds: number): void {
    if (!this.restTimer.active || this.saving) return
    this.restTimer = adjustRestTimer(this.restTimer, deltaSeconds, this.nowMs())
    this.emit()
  }

  async skipRest(): Promise<void> {
    if (!this.restTimer.active || this.saving) return
    const { snapshot } = evaluateRestTimer(this.restTimer, this.nowMs())
    const sourceLogId = this.restTimer.sourceLogId
    this.saving = true
    this.lastError = null
    this.emit()
    try {
      if (sourceLogId != null) {
        await this.repo.updateLogRestSeconds(sourceLogId, snapshot.elapsedSeconds)
        const log = this.logs.find((l) => l.id === sourceLogId)
        if (log) log.restSeconds = snapshot.elapsedSeconds
      }
      this.restTimer = createIdleRestTimer()
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
    } finally {
      this.saving = false
      this.emit()
    }
  }

  tickRest(nowMs?: number): void {
    if (!this.restTimer.active) return
    const t = nowMs ?? this.nowMs()
    const { nextState, snapshot } = evaluateRestTimer(this.restTimer, t)
    this.restTimer = nextState
    if (snapshot.shouldFireOvertimeHaptic) {
      this.onRestOvertimeHaptic?.()
    }
  }

  /**
   * Replaces ONLY the targeted action block inside this session's snapshot.
   * Clears stale drafts for that block; leaves duplicate-named blocks, routine,
   * and historical sessions completely untouched.
   */
  async replaceAction(
    actionIndex: number,
    newExercise: {
      name: string
      id?: number | null
      syncId?: string | null
      targetSets?: number
      targetReps?: number | null
      targetWeight?: number | null
      targetDurationSeconds?: number | null
      restSeconds?: number | null
      recordMode?: "standard" | "free"
      note?: string
    }
  ): Promise<boolean> {
    if (!this.session || !this.isActive || this.finished || this.saving || !newExercise.name.trim()) return false
    const current = this.actions[actionIndex]
    if (!current) return false
    const nextMode =
      newExercise.recordMode !== undefined
        ? normalizeRecordMode(newExercise.recordMode)
        : normalizeRecordMode(current.recordMode)
    const nextSets =
      newExercise.targetSets !== undefined
        ? Math.max(1, Math.min(20, Math.round(newExercise.targetSets)))
        : normalizeTargetSetsForRecordMode(nextMode, current.targetSets)
    const updatedActions = this.actions.map((a, idx) =>
      idx === actionIndex
        ? {
            ...a,
            exerciseName: newExercise.name.trim(),
            exerciseId: newExercise.id ?? null,
            exerciseSyncId: newExercise.syncId ?? null,
            recordMode: nextMode,
            targetSets: nextSets,
            targetReps:
              nextMode === "free"
                ? null
                : newExercise.targetReps !== undefined
                  ? newExercise.targetReps
                  : a.targetReps,
            targetWeight:
              newExercise.targetWeight !== undefined ? newExercise.targetWeight : a.targetWeight,
            targetDurationSeconds:
              nextMode === "free"
                ? newExercise.targetDurationSeconds !== undefined
                  ? newExercise.targetDurationSeconds
                  : (a.targetDurationSeconds ?? 0)
                : null,
            restSeconds:
              newExercise.restSeconds !== undefined ? newExercise.restSeconds : a.restSeconds,
            note: newExercise.note !== undefined ? newExercise.note : a.note,
          }
        : a
    )
    const session = this.session
    this.saving = true
    this.lastError = null
    this.emit()
    try {
      await this.repo.updateSessionActionsSnapshot(session.id, updatedActions, actionIndex)
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
      this.saving = false
      this.emit()
      return false
    }
    this.saving = false
    if (this.session !== session) return false
    const rest = this.restTimer
    const target = rest.active && rest.targetFlat != null ? this.flatSets[rest.targetFlat] : null
    this.actions = updatedActions
    this.session = {
      ...this.session,
      actionsSnapshot: updatedActions,
      actionsCustomized: true,
    }
    for (const map of [this.drafts, this.freeStarts]) {
      for (const key of map.keys()) {
        if (key.startsWith(`${actionIndex}:`)) map.delete(key)
      }
    }
    this.flatSets = buildFlatSets(this.actions)
    if (this.exerciseIndex === actionIndex && this.setIndex > nextSets) {
      this.setIndex = nextSets
    }
    this.expectedFlatState = nextPendingAfter(this.flatSets, this.logs, this.flatIndex - 1)
    if (target) {
      const set = target.exerciseIndex === actionIndex ? Math.min(target.setIndex, nextSets) : target.setIndex
      const flat = findFlatIndex(this.flatSets, target.exerciseIndex, set)
      const targetFlat = nextPendingAfter(this.flatSets, this.logs, flat - 1)
      this.restTimer = targetFlat == null ? createIdleRestTimer() : { ...rest, targetFlat }
    }
    this.emit()
    return true
  }

  async finishWorkout(options: { note?: string; mood?: WorkoutMood | null } = {}): Promise<boolean> {
    const session = this.session
    if (!session || !this.isActive || this.saving) return false
    this.saving = true
    this.emit()
    try {
      await this.noteWrites
      const notes: { log: WorkoutLog; draft: WorkoutSetDraft }[] = []
      for (const draft of this.drafts.values()) {
        if (!draft.noteEdited || draft.sessionId !== session.id) continue
        const log = this.getSavedLog(draft.actionIndex, draft.setIndex)
        if (log && (!log.noteEdited || draft.noteText !== log.note)) notes.push({ log, draft })
      }
      const endedAt = Math.floor(this.nowMs() / 1000)
      await this.repo.finishSession(session.id, { ...options, endedAt }, notes)
      this.session = {
        ...session, endedAt,
        note: options.note ?? session.note,
        mood: options.mood !== undefined ? options.mood : session.mood,
      }
      this.restTimer = createIdleRestTimer()
      this.finished = true
      return true
    } finally {
      this.saving = false
      this.emit()
    }
  }

  get elapsedSeconds(): number {
    const nowSec = Math.floor(this.nowMs() / 1000)
    const startSec = this.session?.startedAt ?? nowSec
    const endSec = this.session?.endedAt ?? nowSec
    return Math.max(0, endSec - startSec)
  }

  getSummaryCounts(): {
    doneStandardSets: number
    totalStandardSets: number
    doneFreeRecords: number
    totalVolume: number
    totalElapsedSeconds: number
  } {
    let totalStandardSets = 0
    for (const ref of this.flatSets) {
      if (normalizeRecordMode(this.actions[ref.exerciseIndex].recordMode) !== "free") {
        totalStandardSets += 1
      }
    }
    let doneStandardSets = 0
    let doneFreeRecords = 0
    let totalVolume = 0
    for (const l of this.logs) {
      if (normalizeRecordMode(l.recordMode) === "free") {
        doneFreeRecords += 1
      } else {
        doneStandardSets += 1
        totalVolume += (l.weight || 0) * (l.reps || 0)
      }
    }
    return {
      doneStandardSets,
      totalStandardSets,
      doneFreeRecords,
      totalVolume,
      totalElapsedSeconds: this.elapsedSeconds,
    }
  }

  isSetDoneAt(flatIdx: number): boolean {
    return isFlatDone(this.flatSets, this.logs, flatIdx)
  }
}
