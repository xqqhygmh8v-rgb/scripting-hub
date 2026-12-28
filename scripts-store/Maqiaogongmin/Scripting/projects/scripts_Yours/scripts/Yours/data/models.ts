// Core domain models mirroring Flutter Yours lib/redesign/data/

export type WorkoutMood = "great" | "good" | "meh" | "tired" | "sore"

export const WORKOUT_MOODS: readonly WorkoutMood[] = ["great", "good", "meh", "tired", "sore"]

export function parseWorkoutMood(key: string | null | undefined): WorkoutMood | null {
  if (!key) return null
  return WORKOUT_MOODS.includes(key as WorkoutMood) ? (key as WorkoutMood) : null
}

export type RecordMode = "standard" | "free"

export function normalizeRecordMode(mode: string | null | undefined): RecordMode {
  return mode === "free" ? "free" : "standard"
}

export function normalizeTargetSetsForRecordMode(
  recordMode: string | null | undefined,
  targetSets: number | null | undefined
): number {
  const mode = normalizeRecordMode(recordMode)
  if (mode === "free") {
    return typeof targetSets === "number" && Number.isFinite(targetSets) && targetSets > 0
      ? Math.floor(targetSets)
      : 1
  }
  return typeof targetSets === "number" && Number.isFinite(targetSets) && targetSets > 0
    ? Math.floor(targetSets)
    : 3
}

export interface TrainingAction {
  exerciseName: string
  exerciseId?: number | null
  exerciseSyncId?: string | null
  targetSets: number
  targetReps?: number | null
  targetWeight?: number | null
  targetDurationSeconds?: number | null
  restSeconds?: number | null
  recordMode: RecordMode
  note?: string
}

export interface Routine {
  id: number
  syncId: string
  remoteId: number | null
  name: string
  totalWeeks: number
  daysPerWeek: number
  archived: boolean
  completedWeeks: number[]
  syncStatus: string
  deleted: boolean
  createdAt: number // Unix seconds
  updatedAt: number // Unix seconds
}

export interface TrainingDay {
  id: number
  syncId: string
  remoteId: number | null
  routineId: number
  week: number
  day: number
  name: string
  actions: TrainingAction[]
  syncStatus: string
  updatedAt: number // Unix seconds
}

export interface WorkoutSession {
  id: number
  syncId: string
  remoteId: number | null
  routineId: number
  dayId: number | null
  routineNameSnapshot: string
  routineSyncIdSnapshot: string
  dayNameSnapshot: string
  dayWeekSnapshot: number | null
  dayIndexSnapshot: number | null
  daySyncIdSnapshot: string
  actionsSnapshot: TrainingAction[]
  actionsCustomized: boolean
  startedAt: number // Unix seconds
  endedAt: number | null // Unix seconds
  note: string
  mood: WorkoutMood | null
  syncStatus: string
  updatedAt: number // Unix seconds
}

export interface WorkoutLog {
  id: number
  syncId: string
  remoteId: number | null
  sessionId: number
  routineId: number
  dayId: number | null
  exerciseName: string
  actionIndex: number
  setIndex: number
  weight: number
  reps: number
  rir: number | null
  durationSeconds: number
  actualWeight: number | null
  actualReps: number | null
  actualDurationSeconds: number | null
  restSeconds: number | null
  hasActualValues: boolean
  recordMode: RecordMode
  note: string
  noteEdited: boolean
  syncStatus: string
  createdAt: number // Unix seconds
}

export interface WorkoutSetDraft {
  id?: number
  sessionId: number
  actionIndex: number
  setIndex: number
  weightText: string
  repsText: string
  durationText: string
  restText: string
  noteText: string
  noteEdited: boolean
  updatedAt: number // Unix seconds
}

export interface CustomExercise {
  id: number
  syncId: string
  remoteId: number | null
  chineseName: string
  englishName: string
  bodyPart: string
  equipment: string
  primaryMuscles: string
  description: string
  imagePaths: string[]
  isCustom: boolean
  syncStatus: string
  deleted: boolean
  createdAt: number // Unix seconds
  updatedAt: number // Unix seconds
}

export interface CustomExerciseImage {
  id: number
  exerciseId: number
  path: string
  sortOrder: number
  caption: string | null
  createdAt: number // Unix seconds
}

export interface SyncQueueEvent {
  id: number
  eventId: string
  deviceId: string
  entityType: "routine" | "workout_session" | "workout_log" | "custom_exercise" | string
  entityId: number
  entitySyncId: string
  action: "upsert" | "delete" | string
  payload: string
  status: "pending" | "synced" | "failed" | string
  serverSeq: number | null
  attempts: number
  createdAt: number // Unix seconds
  updatedAt: number // Unix seconds
}

export type VolumeRange = "day" | "week" | "month" | "year"

export interface TrainingStats {
  sessionCount: number
  setCount: number
  totalVolume: number
  durationSeconds: number
  freeRecordCount: number
}

export interface DailyTrainingRecord {
  dateKey: string // YYYY-MM-DD in local time
  year: number
  month: number
  day: number
  sessionCount: number
  setCount: number
  freeRecordCount: number
  totalVolume: number
  durationSeconds: number
  mood: WorkoutMood | null
  dayNames: string[]
  notes: string[]
  userNotes: string[]
  incomplete: boolean
}

export interface ProfileSummary {
  firstWorkoutDayKey: string | null
  totalWorkoutDays: number
  volumeByRange: Record<VolumeRange, number>
}

export interface SessionWithLogs {
  session: WorkoutSession
  logs: WorkoutLog[]
  drafts: WorkoutSetDraft[]
}

export function generateUuid(): string {
  // Works in both Scripting JSC and Node 24+
  const g = globalThis as { crypto?: { randomUUID?: () => string } }
  if (typeof g.crypto?.randomUUID === "function") {
    return g.crypto.randomUUID()
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    const v = c === "x" ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function nowUnixSeconds(): number {
  return Math.floor(Date.now() / 1000)
}

export function formatLocalDateKey(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function userNoteOf(rawNote: string | null | undefined): string {
  if (!rawNote) return ""
  const lines = rawNote
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.includes("未完成训练计划"))
  return lines.join("\n")
}
