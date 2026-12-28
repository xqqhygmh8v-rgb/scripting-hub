// Repository for local_training.sqlite (routines, days, sessions, logs, drafts, sync queue).
// Uses pre-built transaction step arrays so it works directly with Scripting SQLite.Database.

import type { DbExecutor, TransactionStep } from "./db"
import { boolToInt, intToBool, safeJsonParse } from "./db"
import type {
  DailyTrainingRecord,
  ProfileSummary,
  RecordMode,
  Routine,
  SessionWithLogs,
  TrainingAction,
  TrainingDay,
  TrainingStats,
  WorkoutLog,
  WorkoutMood,
  WorkoutSession,
  WorkoutSetDraft,
} from "./models"
import {
  formatLocalDateKey,
  generateUuid,
  normalizeRecordMode,
  normalizeTargetSetsForRecordMode,
  nowUnixSeconds,
  WORKOUT_MOODS,
  parseWorkoutMood,
} from "./models"
import {
  computeDailyRecords,
  type SessionTotals,
  computeProfileSummary,
  computeTrainingStats,
} from "./stats"

type Row = Record<string, unknown>

function mapRoutine(r: Row): Routine {
  return {
    id: Number(r.id),
    syncId: String(r.sync_id ?? ""),
    remoteId: r.remote_id == null ? null : Number(r.remote_id),
    name: String(r.name ?? ""),
    totalWeeks: Number(r.total_weeks ?? 4),
    daysPerWeek: Number(r.days_per_week ?? 4),
    archived: intToBool(r.archived),
    completedWeeks: safeJsonParse<number[]>(r.completed_weeks_json, []),
    syncStatus: String(r.sync_status ?? "pending"),
    deleted: intToBool(r.deleted),
    createdAt: Number(r.created_at ?? 0),
    updatedAt: Number(r.updated_at ?? 0),
  }
}

// Flutter builds a map keyed by week/day. Later rows replace earlier versions.
const currentDays = "SELECT MAX(id) FROM local_training_days GROUP BY routine_id, week, day"

function normalizeAction(raw: Partial<TrainingAction> & { name?: string; targetRestSeconds?: number }): TrainingAction {
  const recordMode = normalizeRecordMode(raw.recordMode)
  return {
    exerciseName: String(raw.exerciseName ?? raw.name ?? "").trim(),
    exerciseId: raw.exerciseId ?? null,
    exerciseSyncId: raw.exerciseSyncId ?? null,
    targetSets: normalizeTargetSetsForRecordMode(recordMode, raw.targetSets),
    targetReps: recordMode === "free" ? null : (raw.targetReps ?? null),
    targetWeight: raw.targetWeight ?? null,
    targetDurationSeconds:
      recordMode === "free" ? (raw.targetDurationSeconds ?? 0) : null,
    restSeconds: raw.restSeconds ?? raw.targetRestSeconds ?? null,
    recordMode,
    note: raw.note ?? "",
  }
}

function mapTrainingDay(r: Row): TrainingDay {
  const rawActions = safeJsonParse<Partial<TrainingAction>[]>(r.actions_json, [])
  return {
    id: Number(r.id),
    syncId: String(r.sync_id ?? ""),
    remoteId: r.remote_id == null ? null : Number(r.remote_id),
    routineId: Number(r.routine_id),
    week: Number(r.week),
    day: Number(r.day),
    name: String(r.name ?? ""),
    actions: rawActions.map(normalizeAction),
    syncStatus: String(r.sync_status ?? "pending"),
    updatedAt: Number(r.updated_at ?? 0),
  }
}

function mapSession(r: Row): WorkoutSession {
  const rawActions = safeJsonParse<Partial<TrainingAction>[]>(r.actions_snapshot_json, [])
  return {
    id: Number(r.id),
    syncId: String(r.sync_id ?? ""),
    remoteId: r.remote_id == null ? null : Number(r.remote_id),
    routineId: Number(r.routine_id),
    dayId: r.day_id == null ? null : Number(r.day_id),
    routineNameSnapshot: String(r.routine_name_snapshot ?? ""),
    routineSyncIdSnapshot: String(r.routine_sync_id_snapshot ?? ""),
    dayNameSnapshot: String(r.day_name_snapshot ?? ""),
    dayWeekSnapshot: r.day_week_snapshot == null ? null : Number(r.day_week_snapshot),
    dayIndexSnapshot: r.day_index_snapshot == null ? null : Number(r.day_index_snapshot),
    daySyncIdSnapshot: String(r.day_sync_id_snapshot ?? ""),
    actionsSnapshot: rawActions.map(normalizeAction),
    actionsCustomized: intToBool(r.actions_customized),
    startedAt: Number(r.started_at ?? 0),
    endedAt: r.ended_at == null ? null : Number(r.ended_at),
    note: String(r.note ?? ""),
    mood: parseWorkoutMood(r.mood as string | null),
    syncStatus: String(r.sync_status ?? "pending"),
    updatedAt: Number(r.updated_at ?? 0),
  }
}

function mapLog(r: Row): WorkoutLog {
  return {
    id: Number(r.id),
    syncId: String(r.sync_id ?? ""),
    remoteId: r.remote_id == null ? null : Number(r.remote_id),
    sessionId: Number(r.session_id),
    routineId: Number(r.routine_id),
    dayId: r.day_id == null ? null : Number(r.day_id),
    exerciseName: String(r.exercise_name ?? ""),
    actionIndex: Number(r.action_index ?? -1),
    setIndex: Number(r.set_index ?? 1),
    weight: Number(r.weight ?? 0),
    reps: Number(r.reps ?? 0),
    rir: r.rir == null ? null : Number(r.rir),
    durationSeconds: Number(r.duration_seconds ?? 0),
    actualWeight: r.actual_weight == null ? null : Number(r.actual_weight),
    actualReps: r.actual_reps == null ? null : Number(r.actual_reps),
    actualDurationSeconds:
      r.actual_duration_seconds == null ? null : Number(r.actual_duration_seconds),
    restSeconds: r.rest_seconds == null ? null : Number(r.rest_seconds),
    hasActualValues: intToBool(r.has_actual_values),
    recordMode: normalizeRecordMode(r.record_mode as string | null),
    note: String(r.note ?? ""),
    noteEdited: intToBool(r.note_edited),
    syncStatus: String(r.sync_status ?? "pending"),
    createdAt: Number(r.created_at ?? 0),
  }
}

function mapDraft(r: Row): WorkoutSetDraft {
  return {
    id: Number(r.id),
    sessionId: Number(r.session_id),
    actionIndex: Number(r.action_index),
    setIndex: Number(r.set_index),
    weightText: String(r.weight_text ?? ""),
    repsText: String(r.reps_text ?? ""),
    durationText: String(r.duration_text ?? ""),
    restText: String(r.rest_text ?? ""),
    noteText: String(r.note_text ?? ""),
    noteEdited: intToBool(r.note_edited),
    updatedAt: Number(r.updated_at ?? 0),
  }
}

export interface UpsertRoutineInput {
  id?: number
  syncId?: string
  name: string
  totalWeeks?: number
  daysPerWeek?: number
  archived?: boolean
  completedWeeks?: number[]
  days?: {
    week: number
    day: number
    name: string
    actions: Partial<TrainingAction>[]
    syncId?: string
  }[]
}

interface SetLogValues {
  weight: number
  reps: number
  durationSeconds: number
  actualWeight: number | null
  actualReps: number | null
  actualDurationSeconds: number | null
  restSeconds: number | null
  note: string
  noteEdited: boolean
  rir?: number | null
}

export interface SaveSetLogInput extends SetLogValues {
  sessionId: number
  routineId: number
  dayId: number | null
  exerciseName: string
  actionIndex: number
  setIndex: number
  recordMode: RecordMode
}

type HistoryMeta = Pick<WorkoutSession, "startedAt" | "endedAt" | "note" | "mood">
export interface HistoryChange {
  sessionId: number
  meta?: HistoryMeta
  logs: WorkoutLog[]
}

export class LocalTrainingRepository {
  private readonly db: DbExecutor
  private readonly getDeviceId: () => string

  constructor(db: DbExecutor, getDeviceId: () => string = () => "local-device") {
    this.db = db
    this.getDeviceId = getDeviceId
  }

  private queueStep(
    entityType: "routine" | "workout_session" | "workout_log",
    entityIdExpr: string,
    entitySyncId: string,
    action: "upsert" | "delete",
    payload: Record<string, unknown>,
    now: number
  ): TransactionStep {
    return {
      sql: `INSERT INTO local_sync_queue
        (event_id, device_id, entity_type, entity_id, entity_sync_id, action, payload, status, attempts, created_at, updated_at)
        VALUES (?, ?, ?, (${entityIdExpr}), ?, ?, ?, 'pending', 0, ?, ?)`,
      args: [
        generateUuid(),
        this.getDeviceId(),
        entityType,
        `${entityType}:${entitySyncId}`,
        action,
        JSON.stringify(payload),
        now,
        now,
      ],
    }
  }

  // ── Routines & Days ──────────────────────────────────────────────────────

  async listRoutines(options?: { includeArchived?: boolean; includeDeleted?: boolean }): Promise<(Routine & { scheduledDays: number })[]> {
    const clauses: string[] = []
    if (!options?.includeDeleted) clauses.push("deleted = 0")
    if (options?.includeArchived === false) clauses.push("archived = 0")
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : ""
    const rows = await this.db.fetchAll<Row>(
      `SELECT *, (SELECT count(*) FROM local_training_days d
         WHERE d.routine_id = local_routines.id AND d.id IN (${currentDays}) AND json_array_length(d.actions_json) > 0) AS scheduled_days
       FROM local_routines ${where} ORDER BY archived ASC, updated_at DESC, id DESC`
    )
    return rows.map(row => ({ ...mapRoutine(row), scheduledDays: Number(row.scheduled_days) }))
  }

  async getRoutine(id: number): Promise<Routine | null> {
    const row = await this.db.fetchOne<Row>("SELECT * FROM local_routines WHERE id = ?", [id])
    return row ? mapRoutine(row) : null
  }

  async getRoutineBySyncId(syncId: string): Promise<Routine | null> {
    const row = await this.db.fetchOne<Row>("SELECT * FROM local_routines WHERE sync_id = ?", [
      syncId,
    ])
    return row ? mapRoutine(row) : null
  }

  async listDaysForRoutine(routineId: number): Promise<TrainingDay[]> {
    const rows = await this.db.fetchAll<Row>(
      `SELECT * FROM local_training_days WHERE routine_id = ? AND id IN (${currentDays}) ORDER BY week, day`,
      [routineId]
    )
    return rows.map(mapTrainingDay)
  }

  async getTrainingDay(dayId: number): Promise<TrainingDay | null> {
    const row = await this.db.fetchOne<Row>("SELECT * FROM local_training_days WHERE id = ?", [
      dayId,
    ])
    return row ? mapTrainingDay(row) : null
  }

  /**
   * Single write path for both manual plan editing and Vault import.
   * Preserves historical session snapshots even when shortening cycles or deleting days.
   */
  async saveRoutine(input: UpsertRoutineInput): Promise<Routine> {
    const now = nowUnixSeconds()
    const totalWeeks = Math.max(1, Math.floor(input.totalWeeks ?? 4))
    const daysPerWeek = Math.max(1, Math.floor(input.daysPerWeek ?? 4))
    const archived = input.archived ?? false
    const completedWeeks = [...new Set(input.completedWeeks ?? [])].sort((a, b) => a - b)

    const existing = input.id != null
      ? await this.getRoutine(input.id)
      : input.syncId
        ? await this.getRoutineBySyncId(input.syncId)
        : null

    const syncId = existing?.syncId || input.syncId || generateUuid()
    const steps: TransactionStep[] = []

    if (existing) {
      steps.push({
        sql: `UPDATE local_routines
          SET name = ?, total_weeks = ?, days_per_week = ?, archived = ?, completed_weeks_json = ?,
              sync_status = 'pending', deleted = 0, updated_at = ?
          WHERE id = ?`,
        args: [
          input.name.trim(),
          totalWeeks,
          daysPerWeek,
          boolToInt(archived),
          JSON.stringify(completedWeeks),
          now,
          existing.id,
        ],
      })
    } else {
      steps.push({
        sql: `INSERT INTO local_routines
          (sync_id, name, total_weeks, days_per_week, archived, completed_weeks_json, sync_status, deleted, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)`,
        args: [
          syncId,
          input.name.trim(),
          totalWeeks,
          daysPerWeek,
          boolToInt(archived),
          JSON.stringify(completedWeeks),
          now,
          now,
        ],
      })
    }

    if (input.days) {
      for (const day of input.days) {
        const actionsJson = JSON.stringify(day.actions.map(normalizeAction))
        const daySyncId = day.syncId || generateUuid()
        const routineIdExpr = `SELECT id FROM local_routines WHERE sync_id = '${syncId.replace(/'/g, "''")}'`
        steps.push({
          sql: `UPDATE local_training_days
            SET name = ?, actions_json = ?, sync_status = 'pending', updated_at = ?
            WHERE routine_id = (${routineIdExpr}) AND week = ? AND day = ?`,
          args: [day.name.trim(), actionsJson, now, day.week, day.day],
        })
        steps.push({
          sql: `INSERT INTO local_training_days
            (sync_id, routine_id, week, day, name, actions_json, sync_status, updated_at)
            SELECT ?, (${routineIdExpr}), ?, ?, ?, ?, 'pending', ?
            WHERE NOT EXISTS (
              SELECT 1 FROM local_training_days
              WHERE routine_id = (${routineIdExpr}) AND week = ? AND day = ?
            )`,
          args: [daySyncId, day.week, day.day, day.name.trim(), actionsJson, now, day.week, day.day],
        })
      }
    }

    const routineIdExpr = `SELECT id FROM local_routines WHERE sync_id = '${syncId.replace(/'/g, "''")}'`
    steps.push(
      this.queueStep(
        "routine",
        routineIdExpr,
        syncId,
        "upsert",
        {
          syncId,
          name: input.name.trim(),
          totalWeeks,
          daysPerWeek,
          archived,
          completedWeeks,
          deleted: false,
          updatedAt: now,
        },
        now
      )
    )

    await this.db.transaction(steps)
    const saved = await this.getRoutineBySyncId(syncId)
    if (!saved) throw new Error("Failed to read back saved routine")
    return saved
  }

  async saveTrainingDay(
    routineId: number,
    week: number,
    day: number,
    name: string,
    actions: Partial<TrainingAction>[]
  ): Promise<TrainingDay> {
    const now = nowUnixSeconds()
    const normalized = actions.map(normalizeAction)
    const actionsJson = JSON.stringify(normalized)
    const existing = await this.db.fetchOne<Row>(
      `SELECT * FROM local_training_days WHERE routine_id = ? AND week = ? AND day = ? AND id IN (${currentDays})`,
      [routineId, week, day]
    )
    const routine = await this.getRoutine(routineId)
    if (!routine) throw new Error(`Routine ${routineId} not found`)

    const steps: TransactionStep[] = []
    if (existing) {
      steps.push({
        sql: `UPDATE local_training_days SET name = ?, actions_json = ?, sync_status = 'pending', updated_at = ? WHERE id = ?`,
        args: [name.trim(), actionsJson, now, Number(existing.id)],
      })
    } else {
      steps.push({
        sql: `INSERT INTO local_training_days (sync_id, routine_id, week, day, name, actions_json, sync_status, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
        args: [generateUuid(), routineId, week, day, name.trim(), actionsJson, now],
      })
    }
    steps.push({
      sql: "UPDATE local_routines SET updated_at = ?, sync_status = 'pending' WHERE id = ?",
      args: [now, routineId],
    })
    steps.push(
      this.queueStep(
        "routine",
        `SELECT ${routineId}`,
        routine.syncId,
        "upsert",
        { syncId: routine.syncId, updatedAt: now },
        now
      )
    )
    await this.db.transaction(steps)
    const saved = await this.db.fetchOne<Row>(
      `SELECT * FROM local_training_days WHERE routine_id = ? AND week = ? AND day = ? AND id IN (${currentDays})`,
      [routineId, week, day]
    )
    if (!saved) throw new Error("Failed to read back training day")
    return mapTrainingDay(saved)
  }

  async setRoutineArchived(routineId: number, archived: boolean): Promise<void> {
    const routine = await this.getRoutine(routineId)
    if (!routine) return
    const now = nowUnixSeconds()
    await this.db.transaction([
      {
        sql: "UPDATE local_routines SET archived = ?, sync_status = 'pending', updated_at = ? WHERE id = ?",
        args: [boolToInt(archived), now, routineId],
      },
      this.queueStep(
        "routine",
        `SELECT ${routineId}`,
        routine.syncId,
        "upsert",
        { syncId: routine.syncId, archived, updatedAt: now },
        now
      ),
    ])
  }

  async toggleRoutineWeekCompleted(routineId: number, week: number): Promise<number[]> {
    const routine = await this.getRoutine(routineId)
    if (!routine) return []
    const set = new Set(routine.completedWeeks)
    if (set.has(week)) set.delete(week)
    else set.add(week)
    const updated = [...set].sort((a, b) => a - b)
    const now = nowUnixSeconds()
    await this.db.transaction([
      {
        sql: "UPDATE local_routines SET completed_weeks_json = ?, sync_status = 'pending', updated_at = ? WHERE id = ?",
        args: [JSON.stringify(updated), now, routineId],
      },
      this.queueStep(
        "routine",
        `SELECT ${routineId}`,
        routine.syncId,
        "upsert",
        { syncId: routine.syncId, completedWeeks: updated, updatedAt: now },
        now
      ),
    ])
    return updated
  }

  async deleteRoutine(routineId: number): Promise<void> {
    const routine = await this.getRoutine(routineId)
    if (!routine) return
    const now = nowUnixSeconds()
    // Soft delete preserves historical session snapshots & foreign keys
    await this.db.transaction([
      {
        sql: "UPDATE local_routines SET deleted = 1, sync_status = 'pending', updated_at = ? WHERE id = ?",
        args: [now, routineId],
      },
      this.queueStep(
        "routine",
        `SELECT ${routineId}`,
        routine.syncId,
        "delete",
        { syncId: routine.syncId, deleted: true, updatedAt: now },
        now
      ),
    ])
  }

  // ── Sessions, Logs & Drafts ──────────────────────────────────────────────

  async startSessionFromDay(routineId: number, dayId: number): Promise<WorkoutSession> {
    const routine = await this.getRoutine(routineId)
    if (!routine) throw new Error(`Routine ${routineId} not found`)
    const day = await this.getTrainingDay(dayId)
    if (!day) throw new Error(`TrainingDay ${dayId} not found`)

    const now = nowUnixSeconds()
    const syncId = generateUuid()
    await this.db.transaction([
      {
        sql: `INSERT INTO local_workout_sessions
          (sync_id, routine_id, day_id, routine_name_snapshot, routine_sync_id_snapshot,
           day_name_snapshot, day_week_snapshot, day_index_snapshot, day_sync_id_snapshot,
           actions_snapshot_json, actions_customized, started_at, ended_at, note, mood, sync_status, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, NULL, '', '', 'pending', ?)`,
        args: [
          syncId,
          routine.id,
          day.id,
          routine.name,
          routine.syncId,
          day.name,
          day.week,
          day.day,
          day.syncId,
          JSON.stringify(day.actions),
          now,
          now,
        ],
      },
      this.queueStep(
        "workout_session",
        `SELECT id FROM local_workout_sessions WHERE sync_id = '${syncId}'`,
        syncId,
        "upsert",
        {
          syncId,
          routineSyncId: routine.syncId,
          daySyncId: day.syncId,
          routineNameSnapshot: routine.name,
          dayNameSnapshot: day.name,
          startedAt: now,
          updatedAt: now,
        },
        now
      ),
    ])
    const row = await this.db.fetchOne<Row>(
      "SELECT * FROM local_workout_sessions WHERE sync_id = ?",
      [syncId]
    )
    if (!row) throw new Error("Failed to read back created session")
    return mapSession(row)
  }

  async getSession(sessionId: number): Promise<WorkoutSession | null> {
    const row = await this.db.fetchOne<Row>(
      "SELECT * FROM local_workout_sessions WHERE id = ?",
      [sessionId]
    )
    return row ? mapSession(row) : null
  }

  async getSessionWithLogs(sessionId: number): Promise<SessionWithLogs | null> {
    const session = await this.getSession(sessionId)
    if (!session) return null
    const logs = await this.getLogsForSession(sessionId)
    const drafts = await this.getDraftsForSession(sessionId)
    return { session, logs, drafts }
  }

  async getLogsForSession(sessionId: number): Promise<WorkoutLog[]> {
    const rows = await this.db.fetchAll<Row>(
      `SELECT * FROM local_workout_logs
       WHERE session_id = ?
       ORDER BY created_at ASC, id ASC, set_index ASC`,
      [sessionId]
    )
    return rows.map(mapLog)
  }

  async getDraftsForSession(sessionId: number): Promise<WorkoutSetDraft[]> {
    const rows = await this.db.fetchAll<Row>(
      `SELECT * FROM local_workout_set_drafts
       WHERE session_id = ?
       ORDER BY action_index ASC, set_index ASC`,
      [sessionId]
    )
    return rows.map(mapDraft)
  }

  // A rolling day allows overnight workouts without reviving old backup rows.
  async findResumableSession(): Promise<SessionWithLogs | null> {
    const now = nowUnixSeconds()
    const row = await this.db.fetchOne<Row>(
      `SELECT s.* FROM local_workout_sessions s
       WHERE s.ended_at IS NULL AND s.started_at BETWEEN ? AND ?
         AND CASE WHEN json_valid(s.actions_snapshot_json) THEN json_array_length(s.actions_snapshot_json) > 0 ELSE 0 END
         AND (
         EXISTS (SELECT 1 FROM local_workout_logs WHERE session_id = s.id) OR
         EXISTS (SELECT 1 FROM local_workout_set_drafts WHERE session_id = s.id)
       )
       ORDER BY s.started_at DESC, s.id DESC LIMIT 1`,
      [now - 24 * 60 * 60, now]
    )
    if (!row) return null
    const session = mapSession(row)
    const logs = await this.getLogsForSession(session.id)
    const drafts = await this.getDraftsForSession(session.id)
    return { session, logs, drafts }
  }

  async upsertSetDraft(draft: Omit<WorkoutSetDraft, "id" | "updatedAt">): Promise<void> {
    const step = this.draftStep(draft)
    await this.db.execute(step.sql, step.args)
  }

  private draftStep(draft: Omit<WorkoutSetDraft, "id" | "updatedAt">) {
    return {
      sql: `INSERT INTO local_workout_set_drafts
        (session_id, action_index, set_index, weight_text, reps_text, duration_text, rest_text, note_text, note_edited, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (session_id, action_index, set_index)
       DO UPDATE SET
         weight_text = excluded.weight_text,
         reps_text = excluded.reps_text,
         duration_text = excluded.duration_text,
         rest_text = excluded.rest_text,
         note_text = excluded.note_text,
         note_edited = excluded.note_edited,
         updated_at = excluded.updated_at`,
      args: [
        draft.sessionId,
        draft.actionIndex,
        draft.setIndex,
        draft.weightText,
        draft.repsText,
        draft.durationText,
        draft.restText,
        draft.noteText,
        boolToInt(draft.noteEdited),
        nowUnixSeconds(),
      ],
    }
  }

  async deleteSetDraft(sessionId: number, actionIndex: number, setIndex: number): Promise<void> {
    await this.db.execute(
      "DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ? AND set_index = ?",
      [sessionId, actionIndex, setIndex]
    )
  }

  async deleteDraftsForAction(sessionId: number, actionIndex: number): Promise<void> {
    await this.db.execute(
      "DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ?",
      [sessionId, actionIndex]
    )
  }

  /**
   * Atomically saves or replaces a completed set log by (sessionId, actionIndex, setIndex)
   * and clears its corresponding draft. Never matches by exercise name alone so duplicate
   * exercise blocks remain strictly isolated.
   */
  async saveSetLog(input: SaveSetLogInput, previousRest?: { logId: number; seconds: number }): Promise<WorkoutLog> {
    const existing = await this.db.fetchOne<Row>(
      `SELECT * FROM local_workout_logs
       WHERE session_id = ? AND action_index = ? AND set_index = ?
       ORDER BY id DESC LIMIT 1`,
      [input.sessionId, input.actionIndex, input.setIndex]
    )
    const steps = previousRest && !existing
      ? await this.restUpdateSteps(previousRest.logId, previousRest.seconds)
      : []
    return this.writeSetLog(input, existing, true, steps)
  }

  private completedNoteSteps(log: WorkoutLog, draft: WorkoutSetDraft, now: number) {
    const syncId = log.syncId || generateUuid()
    const steps: TransactionStep[] = [
      this.draftStep(draft),
      {
        sql: `UPDATE local_workout_logs SET note = ?, note_edited = 1, sync_id = ?, sync_status = 'pending'
              WHERE id = ? AND session_id = ?`,
        args: [draft.noteText, syncId, log.id, draft.sessionId],
      },
      {
        sql: "UPDATE local_workout_sessions SET updated_at = ?, sync_status = 'pending' WHERE id = ?",
        args: [now, draft.sessionId],
      },
      this.queueStep("workout_log", `SELECT ${Number(log.id)}`, syncId, "upsert",
        { ...log, syncId, note: draft.noteText, noteEdited: true, updatedAt: now }, now),
    ]
    return { steps, apply: () => Object.assign(log, { syncId, note: draft.noteText, noteEdited: true }) }
  }

  async saveCompletedNote(log: WorkoutLog, draft: WorkoutSetDraft): Promise<void> {
    const change = this.completedNoteSteps(log, draft, nowUnixSeconds())
    await this.db.transaction(change.steps)
    change.apply()
  }

  async updateSetLog(logId: number, values: SetLogValues): Promise<WorkoutLog> {
    const existing = await this.db.fetchOne<Row>(
      "SELECT * FROM local_workout_logs WHERE id = ?",
      [logId]
    )
    if (!existing) throw new Error(`Workout log ${logId} not found`)
    return this.writeSetLog({ ...mapLog(existing), ...values }, existing, false)
  }

  private async writeSetLog(
    input: SaveSetLogInput,
    existing: Row | null,
    clearDraft: boolean,
    steps: TransactionStep[] = [],
  ): Promise<WorkoutLog> {
    const syncId = this.appendLogSteps(input, existing, clearDraft, steps)
    await this.db.transaction(steps)
    const saved = existing
      ? await this.db.fetchOne<Row>("SELECT * FROM local_workout_logs WHERE id = ?", [Number(existing.id)])
      : await this.db.fetchOne<Row>("SELECT * FROM local_workout_logs WHERE sync_id = ?", [syncId])
    if (!saved) throw new Error("Failed to read back saved log")
    return mapLog(saved)
  }

  private appendLogSteps(input: SaveSetLogInput, existing: Row | null, clearDraft: boolean,
    steps: TransactionStep[], createdAt?: number): string {
    const now = nowUnixSeconds()
    const syncId = existing ? String(existing.sync_id || generateUuid()) : generateUuid()
    const mode = normalizeRecordMode(input.recordMode)

    if (existing) {
      steps.push({
        sql: `UPDATE local_workout_logs
          SET exercise_name = ?, weight = ?, reps = ?, rir = ?, duration_seconds = ?,
              actual_weight = ?, actual_reps = ?, actual_duration_seconds = ?,
              rest_seconds = ?, has_actual_values = 1, record_mode = ?,
              note = ?, note_edited = ?, sync_status = 'pending', sync_id = ?
          WHERE id = ?`,
        args: [
          input.exerciseName,
          input.weight,
          input.reps,
          input.rir ?? null,
          input.durationSeconds,
          input.actualWeight,
          input.actualReps,
          input.actualDurationSeconds,
          input.restSeconds,
          mode,
          input.note,
          boolToInt(input.noteEdited),
          syncId,
          Number(existing.id),
        ],
      })
    } else {
      steps.push({
        sql: `INSERT INTO local_workout_logs
          (sync_id, session_id, routine_id, day_id, exercise_name, action_index, set_index,
           weight, reps, rir, duration_seconds, actual_weight, actual_reps, actual_duration_seconds,
           rest_seconds, has_actual_values, record_mode, note, note_edited, sync_status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'pending', ?)`,
        args: [
          syncId,
          input.sessionId,
          input.routineId,
          input.dayId,
          input.exerciseName,
          input.actionIndex,
          input.setIndex,
          input.weight,
          input.reps,
          input.rir ?? null,
          input.durationSeconds,
          input.actualWeight,
          input.actualReps,
          input.actualDurationSeconds,
          input.restSeconds,
          mode,
          input.note,
          boolToInt(input.noteEdited),
          createdAt ?? now,
        ],
      })
    }

    if (clearDraft) {
      steps.push({
        sql: "DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ? AND set_index = ?",
        args: [input.sessionId, input.actionIndex, input.setIndex],
      })
    }
    steps.push({
      sql: "UPDATE local_workout_sessions SET updated_at = ?, sync_status = 'pending' WHERE id = ?",
      args: [now, input.sessionId],
    })
    steps.push(
      this.queueStep(
        "workout_log",
        existing
          ? `SELECT id FROM local_workout_logs WHERE id = ${Number(existing.id)}`
          : `SELECT id FROM local_workout_logs WHERE sync_id = '${syncId.replace(/'/g, "''")}'`,
        syncId,
        "upsert",
        {
          syncId,
          sessionId: input.sessionId,
          actionIndex: input.actionIndex,
          setIndex: input.setIndex,
          exerciseName: input.exerciseName,
          recordMode: mode,
          weight: input.weight,
          reps: input.reps,
          durationSeconds: input.durationSeconds,
          restSeconds: input.restSeconds,
          note: input.note,
          noteEdited: input.noteEdited,
          updatedAt: now,
        },
        now
      )
    )

    return syncId
  }

  async saveHistory(changes: HistoryChange[]): Promise<void> {
    const steps: TransactionStep[] = []
    for (const { sessionId, meta, logs } of changes) {
      const session = await this.getSession(sessionId)
      if (session?.endedAt == null) throw new Error("Session missing or still active")
      if (meta) steps.push(...this.metaSteps(session, meta))
      if (!logs.length) continue
      const rows = await this.getLogsForSession(sessionId)
      let nextAction = rows.reduce((n, row) => Math.max(n, row.actionIndex + 1), session.actionsSnapshot.length)
      for (const log of logs) {
        if (log.id > 0) {
          const old = rows.find(r => r.id === log.id)
          if (!old || old.syncId !== log.syncId) throw new Error("Workout log changed")
          this.appendLogSteps(log, { id: old.id, sync_id: old.syncId }, false, steps)
        } else {
          const input = { ...log, sessionId, routineId: session.routineId, dayId: session.dayId,
            actionIndex: nextAction++, setIndex: 1 }
          this.appendLogSteps(input, null, false, steps, meta?.startedAt ?? session.startedAt)
        }
      }
    }
    if (steps.length) await this.db.transaction(steps)
  }

  async undoSetLog(draft: WorkoutSetDraft): Promise<void> {
    const { sessionId, actionIndex, setIndex } = draft
    const existing = await this.db.fetchOne<Row>(
      `SELECT * FROM local_workout_logs
       WHERE session_id = ? AND action_index = ? AND set_index = ?
       LIMIT 1`,
      [sessionId, actionIndex, setIndex]
    )
    if (!existing) throw new Error("Workout log not found")
    const now = nowUnixSeconds()
    const syncId = String(existing.sync_id || "")
    const steps: TransactionStep[] = [
      this.draftStep(draft),
      {
        sql: "DELETE FROM local_workout_logs WHERE id = ?",
        args: [Number(existing.id)],
      },
      {
        sql: "UPDATE local_workout_sessions SET updated_at = ?, sync_status = 'pending' WHERE id = ?",
        args: [now, sessionId],
      },
    ]
    if (syncId) {
      steps.push(
        this.queueStep(
          "workout_log",
          `SELECT ${Number(existing.id)}`,
          syncId,
          "delete",
          { syncId, deleted: true, updatedAt: now },
          now
        )
      )
    }
    await this.db.transaction(steps)
  }

  async updateLogRestSeconds(logId: number, restSeconds: number): Promise<void> {
    const steps = await this.restUpdateSteps(logId, restSeconds)
    if (steps.length) await this.db.transaction(steps)
  }

  private async restUpdateSteps(logId: number, restSeconds: number): Promise<TransactionStep[]> {
    const existing = await this.db.fetchOne<Row>(
      "SELECT * FROM local_workout_logs WHERE id = ?",
      [logId]
    )
    if (!existing || existing.rest_seconds === restSeconds) return []
    const now = nowUnixSeconds()
    const syncId = String(existing.sync_id || "")
    const steps: TransactionStep[] = [
      {
        sql: "UPDATE local_workout_logs SET rest_seconds = ?, sync_status = 'pending' WHERE id = ?",
        args: [restSeconds, logId],
      },
    ]
    if (syncId) {
      steps.push(
        this.queueStep(
          "workout_log",
          `SELECT ${logId}`,
          syncId,
          "upsert",
          { syncId, restSeconds, updatedAt: now },
          now
        )
      )
    }
    return steps
  }

  async updateSessionActionsSnapshot(
    sessionId: number,
    actions: TrainingAction[],
    replacedActionIndex: number
  ): Promise<void> {
    const session = await this.getSession(sessionId)
    if (!session || session.endedAt != null) throw new Error("Workout session is no longer active")
    const now = nowUnixSeconds()
    await this.db.transaction([
      {
        sql: `UPDATE local_workout_sessions
          SET actions_snapshot_json = ?, actions_customized = 1, sync_status = 'pending', updated_at = ?
          WHERE id = ?`,
        args: [JSON.stringify(actions), now, sessionId],
      },
      {
        sql: "DELETE FROM local_workout_set_drafts WHERE session_id = ? AND action_index = ?",
        args: [sessionId, replacedActionIndex],
      },
      this.queueStep(
        "workout_session",
        `SELECT ${sessionId}`,
        session.syncId,
        "upsert",
        {
          syncId: session.syncId,
          actionsCustomized: true,
          actionsSnapshot: actions,
          updatedAt: now,
        },
        now
      ),
    ])
  }

  async finishSession(
    sessionId: number,
    options: { endedAt?: number; note?: string; mood?: WorkoutMood | null } = {},
    notes: { log: WorkoutLog; draft: WorkoutSetDraft }[] = []
  ): Promise<void> {
    const session = await this.getSession(sessionId)
    if (!session) return
    const now = nowUnixSeconds()
    const endedAt = options.endedAt ?? now
    const note = options.note !== undefined ? options.note : session.note
    const moodKey = options.mood !== undefined ? (options.mood ?? "") : (session.mood ?? "")
    const changes = notes.map(({ log, draft }) => this.completedNoteSteps(log, draft, now))
    await this.db.transaction([
      ...changes.flatMap(change => change.steps),
      {
        sql: `UPDATE local_workout_sessions
          SET ended_at = ?, note = ?, mood = ?, sync_status = 'pending', updated_at = ?
          WHERE id = ?`,
        args: [endedAt, note, moodKey, now, sessionId],
      },
      this.queueStep(
        "workout_session",
        `SELECT ${sessionId}`,
        session.syncId,
        "upsert",
        { syncId: session.syncId, endedAt, note, mood: moodKey, updatedAt: now },
        now
      ),
    ])
    for (const change of changes) change.apply()
  }

  async updateSessionMeta(
    sessionId: number,
    patch: {
      startedAt?: number
      endedAt?: number | null
      note?: string
      mood?: WorkoutMood | null
    }
  ): Promise<void> {
    const session = await this.getSession(sessionId)
    if (!session) return
    await this.db.transaction(this.metaSteps(session, patch))
  }

  private metaSteps(session: WorkoutSession, patch: Partial<HistoryMeta>): TransactionStep[] {
    const sessionId = session.id
    const now = nowUnixSeconds()
    const startedAt = patch.startedAt ?? session.startedAt
    const endedAt = patch.endedAt !== undefined ? patch.endedAt : session.endedAt
    const note = patch.note !== undefined ? patch.note : session.note
    const moodKey = patch.mood !== undefined ? (patch.mood ?? "") : (session.mood ?? "")
    return [
      {
        sql: `UPDATE local_workout_sessions
          SET started_at = ?, ended_at = ?, note = ?, mood = ?, sync_status = 'pending', updated_at = ?
          WHERE id = ?`,
        args: [startedAt, endedAt, note, moodKey, now, sessionId],
      },
      this.queueStep(
        "workout_session",
        `SELECT ${sessionId}`,
        session.syncId,
        "upsert",
        { syncId: session.syncId, startedAt, endedAt, note, mood: moodKey, updatedAt: now },
        now
      ),
    ]
  }

  async deleteSession(sessionId: number): Promise<void> {
    const session = await this.getSession(sessionId)
    if (!session) return
    const logs = await this.getLogsForSession(sessionId)
    const now = nowUnixSeconds()
    const steps: TransactionStep[] = [
      { sql: "DELETE FROM local_workout_set_drafts WHERE session_id = ?", args: [sessionId] },
      { sql: "DELETE FROM local_workout_logs WHERE session_id = ?", args: [sessionId] },
      { sql: "DELETE FROM local_workout_sessions WHERE id = ?", args: [sessionId] },
    ]
    for (const log of logs) {
      if (log.syncId) {
        steps.push(
          this.queueStep(
            "workout_log",
            `SELECT ${log.id}`,
            log.syncId,
            "delete",
            { syncId: log.syncId, deleted: true, updatedAt: now },
            now
          )
        )
      }
    }
    steps.push(
      this.queueStep(
        "workout_session",
        `SELECT ${sessionId}`,
        session.syncId,
        "delete",
        { syncId: session.syncId, deleted: true, updatedAt: now },
        now
      )
    )
    await this.db.transaction(steps)
  }

  // ── Queries & Stats ──────────────────────────────────────────────────────

  async listSessionsInRange(fromUnix: number, toUnix: number): Promise<WorkoutSession[]> {
    const rows = await this.db.fetchAll<Row>(
      `SELECT * FROM local_workout_sessions
       WHERE started_at >= ? AND started_at <= ?
       ORDER BY started_at ASC, id ASC`,
      [fromUnix, toUnix]
    )
    return rows.map(mapSession)
  }

  async listSessionsForDate(dateKey: string): Promise<SessionWithLogs[]> {
    const [y, m, d] = dateKey.split("-").map(Number)
    const start = Math.floor(new Date(y, m - 1, d, 0, 0, 0, 0).getTime() / 1000)
    const end = Math.floor(new Date(y, m - 1, d, 23, 59, 59, 999).getTime() / 1000)
    const sessions = await this.listSessionsInRange(start, end)
    const result: SessionWithLogs[] = []
    for (const session of sessions) {
      if (formatLocalDateKey(session.startedAt) !== dateKey) continue
      const logs = await this.getLogsForSession(session.id)
      const drafts = await this.getDraftsForSession(session.id)
      result.push({ session, logs, drafts })
    }
    return result
  }

  async listAllSessionsWithLogs(): Promise<SessionWithLogs[]> {
    const sessionRows = await this.db.fetchAll<Row>(
      "SELECT * FROM local_workout_sessions ORDER BY started_at DESC, id DESC"
    )
    const sessions = sessionRows.map(mapSession)
    const result: SessionWithLogs[] = []
    for (const session of sessions) {
      const logs = await this.getLogsForSession(session.id)
      const drafts = await this.getDraftsForSession(session.id)
      result.push({ session, logs, drafts })
    }
    return result
  }

  async getStats(fromUnix: number, toUnix: number): Promise<TrainingStats> {
    const sessions = await this.listSessionsInRange(fromUnix, toUnix)
    const logRows = await this.db.fetchAll<Row>(
      "SELECT * FROM local_workout_logs WHERE created_at >= ? AND created_at <= ?",
      [fromUnix, toUnix]
    )
    return computeTrainingStats(sessions, logRows.map(mapLog))
  }

  async getMonthRecords(year: number, month: number) {
    const start = new Date(year, month - 1, 1).getTime() / 1000
    const end = new Date(year, month, 1).getTime() / 1000 - 1
    return this.getDailyRecords(start, end)
  }

  async latestMood(today: Date): Promise<WorkoutMood | null> {
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
    const row = await this.db.fetchOne<Row>(
      `SELECT mood FROM local_workout_sessions s WHERE started_at < ?
       AND mood IN (${WORKOUT_MOODS.map(() => "?").join(",")})
       AND (ended_at IS NULL OR EXISTS (SELECT 1 FROM local_workout_logs WHERE session_id=s.id))
       ORDER BY started_at DESC, id DESC LIMIT 1`,
      [tomorrow.getTime() / 1000, ...WORKOUT_MOODS]
    )
    return parseWorkoutMood(row?.mood as string | null)
  }

  async getDailyRecords(
    fromUnix: number,
    toUnix: number
  ): Promise<Map<string, DailyTrainingRecord>> {
    const rows = await this.db.fetchAll<SessionTotals>(
      `SELECT s.started_at AS startedAt, s.ended_at AS endedAt, s.mood, s.note,
              COALESCE(NULLIF(TRIM(s.day_name_snapshot), ''), d.name, '') AS dayName,
              COUNT(l.id) - COUNT(CASE WHEN l.record_mode='free' THEN 1 END) AS sets,
              COUNT(CASE WHEN l.record_mode='free' THEN 1 END) AS free,
              TOTAL(CASE WHEN l.record_mode='free' THEN 0 ELSE l.weight*l.reps END) AS volume
       FROM local_workout_sessions s
       LEFT JOIN local_training_days d ON d.id=s.day_id
       LEFT JOIN local_workout_logs l ON l.session_id=s.id
       WHERE s.started_at BETWEEN ? AND ?
       GROUP BY s.id ORDER BY s.started_at, s.id`, [fromUnix, toUnix]
    )
    return computeDailyRecords(rows)
  }

  async getProfileSummary(nowUnix: number, firstWeekday = 1): Promise<ProfileSummary> {
    return computeProfileSummary(await this.getDailyRecords(0, nowUnix + 86400), nowUnix, firstWeekday)
  }

  // ── Sync Queue ───────────────────────────────────────────────────────────

  async listPendingSyncEvents(limit = 50): Promise<Row[]> {
    return this.db.fetchAll<Row>(
      "SELECT * FROM local_sync_queue WHERE status = 'pending' ORDER BY id ASC LIMIT ?",
      [limit]
    )
  }

  async countPendingSyncEvents(): Promise<number> {
    const row = await this.db.fetchOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM local_sync_queue WHERE status = 'pending'"
    )
    return Number(row?.cnt ?? 0)
  }

  async markSyncEventsSynced(eventIds: string[], serverSeq?: number | null): Promise<void> {
    if (eventIds.length === 0) return
    const now = nowUnixSeconds()
    const steps: TransactionStep[] = eventIds.map((eventId) => ({
      sql: `UPDATE local_sync_queue
        SET status = 'synced', server_seq = COALESCE(?, server_seq), updated_at = ?
        WHERE event_id = ?`,
      args: [serverSeq ?? null, now, eventId],
    }))
    await this.db.transaction(steps)
  }

  async hasAnyVisibleData(): Promise<boolean> {
    const r = await this.db.fetchOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM local_routines WHERE deleted = 0"
    )
    const s = await this.db.fetchOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM local_workout_sessions"
    )
    const l = await this.db.fetchOne<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM local_workout_logs"
    )
    return Number(r?.cnt ?? 0) > 0 || Number(s?.cnt ?? 0) > 0 || Number(l?.cnt ?? 0) > 0
  }
}
