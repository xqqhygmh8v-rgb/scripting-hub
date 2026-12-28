// Single source of truth for Yours workout statistics & volume calculations.
// Matches Flutter Yours training_stats_reader.dart & workout_record_helpers.dart.

import type {
  DailyTrainingRecord,
  ProfileSummary,
  TrainingStats,
  VolumeRange,
  WorkoutLog,
  WorkoutSession,
} from "./models"
import { formatLocalDateKey, normalizeRecordMode, parseWorkoutMood, userNoteOf } from "./models"

export function logVolume(log: Pick<WorkoutLog, "weight" | "reps" | "recordMode">): number {
  if (normalizeRecordMode(log.recordMode) === "free") return 0
  return (Number(log.weight) || 0) * (Number(log.reps) || 0)
}

export function startOfLocalDay(unixSeconds: number): number {
  const d = new Date(unixSeconds * 1000)
  d.setHours(0, 0, 0, 0)
  return Math.floor(d.getTime() / 1000)
}

/**
 * Returns the start Unix second of the requested volume range.
 * `firstWeekday`: 1 = Monday, 7 = Sunday (Dart DateTime.weekday convention).
 */
export function volumeRangeStart(range: VolumeRange, nowUnix: number, firstWeekday = 1): number {
  const d = new Date(nowUnix * 1000)
  d.setHours(0, 0, 0, 0)
  switch (range) {
    case "day":
      return Math.floor(d.getTime() / 1000)
    case "week": {
      const jsDay = d.getDay() // 0 = Sun..6 = Sat
      const dartWeekday = jsDay === 0 ? 7 : jsDay
      const offset = (dartWeekday - firstWeekday + 7) % 7
      d.setDate(d.getDate() - offset)
      return Math.floor(d.getTime() / 1000)
    }
    case "month":
      d.setDate(1)
      return Math.floor(d.getTime() / 1000)
    case "year":
      d.setMonth(0, 1)
      return Math.floor(d.getTime() / 1000)
  }
}

export function computeTrainingStats(
  sessions: readonly WorkoutSession[],
  logs: readonly WorkoutLog[],
): TrainingStats {
  const standardLogs = logs.filter((l) => normalizeRecordMode(l.recordMode) !== "free")
  const totalVolume = standardLogs.reduce((sum, l) => sum + logVolume(l), 0)
  const durationSeconds = sessions.reduce((sum, s) => {
    if (s.endedAt == null || s.endedAt < s.startedAt) return sum
    return sum + (s.endedAt - s.startedAt)
  }, 0)

  return {
    sessionCount: sessions.length,
    setCount: standardLogs.length,
    totalVolume,
    durationSeconds,
    freeRecordCount: logs.length - standardLogs.length,
  }
}

export interface SessionTotals {
  startedAt: number
  endedAt: number | null
  mood: string | null
  note: string
  dayName: string
  sets: number
  free: number
  volume: number
}

// Sessions arrive in chronological order, so the last recorded mood wins.
export function computeDailyRecords(sessions: SessionTotals[]): Map<string, DailyTrainingRecord> {
  const records = new Map<string, DailyTrainingRecord>()
  for (const session of sessions) {
    if (!session.sets && !session.free && session.endedAt != null) continue
    const d = new Date(session.startedAt * 1000)
    const dateKey = formatLocalDateKey(session.startedAt)
    let rec = records.get(dateKey)
    if (!rec) {
      rec = {
        dateKey,
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        day: d.getDate(),
        sessionCount: 0,
        setCount: 0,
        freeRecordCount: 0,
        totalVolume: 0,
        durationSeconds: 0,
        mood: null,
        dayNames: [],
        notes: [],
        userNotes: [],
        incomplete: false,
      }
      records.set(dateKey, rec)
    }

    rec.sessionCount += 1
    rec.setCount += session.sets
    rec.freeRecordCount += session.free
    rec.totalVolume += session.volume
    if (session.endedAt != null && session.endedAt >= session.startedAt) {
      rec.durationSeconds += session.endedAt - session.startedAt
    }
    const mood = parseWorkoutMood(session.mood)
    if (mood) {
      rec.mood = mood
    }
    const dayName = session.dayName.trim()
    if (dayName && !rec.dayNames.includes(dayName)) {
      rec.dayNames.push(dayName)
    }
    const rawNote = session.note.trim()
    if (rawNote) {
      rec.notes.push(rawNote)
      const clean = userNoteOf(rawNote)
      if (clean) rec.userNotes.push(clean)
      if (rawNote.includes("未完成训练计划")) rec.incomplete = true
    }
  }

  return records
}

export function computeProfileSummary(
  days: Map<string, DailyTrainingRecord>,
  nowUnix: number,
  firstWeekday = 1,
): ProfileSummary {
  const volumeByRange = { day: 0, week: 0, month: 0, year: 0 }
  const ranges = Object.keys(volumeByRange) as VolumeRange[]
  const starts = ranges.map((range) =>
    formatLocalDateKey(volumeRangeStart(range, nowUnix, firstWeekday)),
  )
  let firstWorkoutDayKey: string | null = null
  let totalWorkoutDays = 0
  for (const [key, day] of days) {
    if (!day.setCount && !day.freeRecordCount) continue
    if (!firstWorkoutDayKey || key < firstWorkoutDayKey) firstWorkoutDayKey = key
    totalWorkoutDays++
    ranges.forEach((range, i) => {
      if (key >= starts[i]) volumeByRange[range] += day.totalVolume
    })
  }
  return { firstWorkoutDayKey, totalWorkoutDays, volumeByRange }
}

export function formatVolume(volume: number): string {
  if (!Number.isFinite(volume) || volume === 0) return "0"
  if (Math.abs(volume - Math.round(volume)) < 0.001) {
    return Math.round(volume).toLocaleString("en-US")
  }
  return volume.toFixed(1)
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const s = safe % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
  }
  return `${m}:${String(s).padStart(2, "0")}`
}
