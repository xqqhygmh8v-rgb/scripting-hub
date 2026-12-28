// Exact SQLite schema definitions matching Drift v11 (local_training.sqlite)
// and Drift v2 (custom_exercises.sqlite). All DateTime columns store Unix seconds (INTEGER).

export const LOCAL_TRAINING_SCHEMA_VERSION = 11
export const CUSTOM_EXERCISES_SCHEMA_VERSION = 2

const LOCAL_TRAINING_TABLE_SQL: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS local_routines (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    name TEXT NOT NULL,
    total_weeks INTEGER NOT NULL DEFAULT 4,
    days_per_week INTEGER NOT NULL DEFAULT 4,
    archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
    completed_weeks_json TEXT NOT NULL DEFAULT '[]',
    sync_status TEXT NOT NULL DEFAULT 'pending',
    deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS local_training_days (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    routine_id INTEGER NOT NULL REFERENCES local_routines (id),
    week INTEGER NOT NULL,
    day INTEGER NOT NULL,
    name TEXT NOT NULL,
    actions_json TEXT NOT NULL DEFAULT '[]',
    sync_status TEXT NOT NULL DEFAULT 'pending',
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS local_slots (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    day_id INTEGER NOT NULL REFERENCES local_training_days (id),
    "order" INTEGER NOT NULL,
    sync_status TEXT NOT NULL DEFAULT 'pending'
  )`,
  `CREATE TABLE IF NOT EXISTS local_slot_entries (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    slot_id INTEGER NOT NULL REFERENCES local_slots (id),
    exercise_name TEXT NOT NULL,
    exercise_id INTEGER NULL,
    target_sets INTEGER NOT NULL DEFAULT 3,
    target_reps INTEGER NULL,
    target_weight REAL NULL,
    record_mode TEXT NOT NULL DEFAULT 'standard',
    sync_status TEXT NOT NULL DEFAULT 'pending'
  )`,
  `CREATE TABLE IF NOT EXISTS local_workout_sessions (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    routine_id INTEGER NOT NULL REFERENCES local_routines (id),
    day_id INTEGER NULL REFERENCES local_training_days (id),
    routine_name_snapshot TEXT NOT NULL DEFAULT '',
    routine_sync_id_snapshot TEXT NOT NULL DEFAULT '',
    day_name_snapshot TEXT NOT NULL DEFAULT '',
    day_week_snapshot INTEGER NULL,
    day_index_snapshot INTEGER NULL,
    day_sync_id_snapshot TEXT NOT NULL DEFAULT '',
    actions_snapshot_json TEXT NOT NULL DEFAULT '[]',
    actions_customized INTEGER NOT NULL DEFAULT 0 CHECK (actions_customized IN (0, 1)),
    started_at INTEGER NOT NULL,
    ended_at INTEGER NULL,
    note TEXT NOT NULL DEFAULT '',
    mood TEXT NOT NULL DEFAULT '',
    sync_status TEXT NOT NULL DEFAULT 'pending',
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS local_workout_logs (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    session_id INTEGER NOT NULL REFERENCES local_workout_sessions (id),
    routine_id INTEGER NOT NULL REFERENCES local_routines (id),
    day_id INTEGER NULL REFERENCES local_training_days (id),
    exercise_name TEXT NOT NULL,
    action_index INTEGER NOT NULL DEFAULT -1,
    set_index INTEGER NOT NULL,
    weight REAL NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    rir REAL NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    actual_weight REAL NULL,
    actual_reps INTEGER NULL,
    actual_duration_seconds INTEGER NULL,
    rest_seconds INTEGER NULL,
    has_actual_values INTEGER NOT NULL DEFAULT 0 CHECK (has_actual_values IN (0, 1)),
    record_mode TEXT NOT NULL DEFAULT 'standard',
    note TEXT NOT NULL DEFAULT '',
    note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1)),
    sync_status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS local_workout_set_drafts (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES local_workout_sessions (id),
    action_index INTEGER NOT NULL,
    set_index INTEGER NOT NULL,
    weight_text TEXT NOT NULL DEFAULT '',
    reps_text TEXT NOT NULL DEFAULT '',
    duration_text TEXT NOT NULL DEFAULT '',
    rest_text TEXT NOT NULL DEFAULT '',
    note_text TEXT NOT NULL DEFAULT '',
    note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1)),
    updated_at INTEGER NOT NULL,
    UNIQUE (session_id, action_index, set_index)
  )`,
  `CREATE TABLE IF NOT EXISTS local_sync_queue (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    event_id TEXT NOT NULL DEFAULT '',
    device_id TEXT NOT NULL DEFAULT '',
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    entity_sync_id TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    payload TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    server_seq INTEGER NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
]

const LOCAL_TRAINING_INDEX_SQL: readonly string[] = [
  `CREATE INDEX IF NOT EXISTS idx_training_days_routine ON local_training_days (routine_id, week, day)`,
  `CREATE INDEX IF NOT EXISTS idx_workout_sessions_started ON local_workout_sessions (started_at)`,
  `CREATE INDEX IF NOT EXISTS idx_workout_logs_session ON local_workout_logs (session_id, action_index, set_index)`,
  `CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON local_sync_queue (status, id)`,
]

const CUSTOM_EXERCISES_TABLE_SQL: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS custom_exercises (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL DEFAULT '',
    remote_id INTEGER NULL,
    chinese_name TEXT NOT NULL,
    english_name TEXT NOT NULL DEFAULT '',
    body_part TEXT NOT NULL,
    equipment TEXT NOT NULL,
    primary_muscles TEXT NOT NULL,
    description TEXT NOT NULL,
    image_paths_json TEXT NOT NULL DEFAULT '[]',
    is_custom INTEGER NOT NULL DEFAULT 1 CHECK (is_custom IN (0, 1)),
    sync_status TEXT NOT NULL DEFAULT 'pending',
    deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)),
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS custom_exercise_images (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    exercise_id INTEGER NOT NULL REFERENCES custom_exercises (id),
    path TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    caption TEXT NULL,
    created_at INTEGER NOT NULL
  )`,
]

const CUSTOM_EXERCISES_INDEX_SQL: readonly string[] = [
  `CREATE INDEX IF NOT EXISTS idx_custom_exercises_sync_id ON custom_exercises (sync_id)`,
  `CREATE INDEX IF NOT EXISTS idx_custom_exercise_images_ex ON custom_exercise_images (exercise_id, sort_order)`,
]

const UUID_SQL_EXPR =
  "lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))"

export interface MigrationDbLike {
  execute(sql: string, args?: (string | number | boolean | null)[]): Promise<void>
  fetchAll<T = Record<string, unknown>>(
    sql: string,
    args?: (string | number | boolean | null)[]
  ): Promise<T[]>
  schemaVersion(): Promise<number>
}

async function hasTable(db: MigrationDbLike, tableName: string): Promise<boolean> {
  const rows = await db.fetchAll<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
    [tableName]
  )
  return rows.length > 0
}

async function hasColumn(
  db: MigrationDbLike,
  tableName: string,
  columnName: string
): Promise<boolean> {
  const rows = await db.fetchAll<{ name: string }>(`PRAGMA table_info(${tableName})`)
  return rows.some((r) => r.name === columnName)
}

async function addColumnIfMissing(
  db: MigrationDbLike,
  tableName: string,
  columnName: string,
  definition: string
): Promise<void> {
  if (!(await hasColumn(db, tableName, columnName))) {
    await db.execute(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`)
  }
}

export async function migrateLocalTrainingDatabase(db: MigrationDbLike): Promise<void> {
  const currentVersion = await db.schemaVersion()
  for (const stmt of LOCAL_TRAINING_TABLE_SQL) {
    await db.execute(stmt)
  }
  if (currentVersion > 0) {
    await upgradeLocalTrainingColumns(db)
  }
  for (const stmt of LOCAL_TRAINING_INDEX_SQL) {
    await db.execute(stmt)
  }
  if (currentVersion < LOCAL_TRAINING_SCHEMA_VERSION) {
    await db.execute(`PRAGMA user_version = ${LOCAL_TRAINING_SCHEMA_VERSION}`)
  }
}

async function upgradeLocalTrainingColumns(db: MigrationDbLike): Promise<void> {
  // Older schema columns matching local_training_database.dart onUpgrade
  await addColumnIfMissing(db, "local_slot_entries", "target_weight", "REAL NULL")
  await addColumnIfMissing(db, "local_slot_entries", "record_mode", "TEXT NOT NULL DEFAULT 'standard'")

  await addColumnIfMissing(db, "local_workout_logs", "record_mode", "TEXT NOT NULL DEFAULT 'standard'")
  await addColumnIfMissing(db, "local_workout_logs", "actual_weight", "REAL NULL")
  await addColumnIfMissing(db, "local_workout_logs", "actual_reps", "INTEGER NULL")
  await addColumnIfMissing(db, "local_workout_logs", "actual_duration_seconds", "INTEGER NULL")
  await addColumnIfMissing(db, "local_workout_logs", "rest_seconds", "INTEGER NULL")
  await addColumnIfMissing(
    db,
    "local_workout_logs",
    "has_actual_values",
    "INTEGER NOT NULL DEFAULT 0 CHECK (has_actual_values IN (0, 1))"
  )
  await addColumnIfMissing(db, "local_workout_sessions", "note", "TEXT NOT NULL DEFAULT ''")
  await addColumnIfMissing(db, "local_workout_logs", "note", "TEXT NOT NULL DEFAULT ''")

  if (!(await hasColumn(db, "local_workout_logs", "note_edited"))) {
    await db.execute(
      "ALTER TABLE local_workout_logs ADD COLUMN note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1))"
    )
    await db.execute("UPDATE local_workout_logs SET note_edited = 1 WHERE TRIM(note) <> ''")
  }

  await addColumnIfMissing(
    db,
    "local_workout_sessions",
    "actions_snapshot_json",
    "TEXT NOT NULL DEFAULT '[]'"
  )
  await addColumnIfMissing(
    db,
    "local_workout_sessions",
    "actions_customized",
    "INTEGER NOT NULL DEFAULT 0 CHECK (actions_customized IN (0, 1))"
  )
  await addColumnIfMissing(db, "local_workout_logs", "action_index", "INTEGER NOT NULL DEFAULT -1")

  if (await hasTable(db, "local_workout_set_drafts")) {
    if (!(await hasColumn(db, "local_workout_set_drafts", "note_edited"))) {
      await db.execute(
        "ALTER TABLE local_workout_set_drafts ADD COLUMN note_edited INTEGER NOT NULL DEFAULT 0 CHECK (note_edited IN (0, 1))"
      )
      await db.execute(
        "UPDATE local_workout_set_drafts SET note_edited = 1 WHERE TRIM(note_text) <> ''"
      )
    }
  }

  // Snapshot columns on local_workout_sessions
  await addColumnIfMissing(
    db,
    "local_workout_sessions",
    "routine_name_snapshot",
    "TEXT NOT NULL DEFAULT ''"
  )
  await addColumnIfMissing(
    db,
    "local_workout_sessions",
    "routine_sync_id_snapshot",
    "TEXT NOT NULL DEFAULT ''"
  )
  await addColumnIfMissing(
    db,
    "local_workout_sessions",
    "day_name_snapshot",
    "TEXT NOT NULL DEFAULT ''"
  )
  await addColumnIfMissing(db, "local_workout_sessions", "day_week_snapshot", "INTEGER NULL")
  await addColumnIfMissing(db, "local_workout_sessions", "day_index_snapshot", "INTEGER NULL")
  await addColumnIfMissing(
    db,
    "local_workout_sessions",
    "day_sync_id_snapshot",
    "TEXT NOT NULL DEFAULT ''"
  )

  // Routine archive & completed weeks
  await addColumnIfMissing(
    db,
    "local_routines",
    "archived",
    "INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1))"
  )
  await addColumnIfMissing(
    db,
    "local_routines",
    "completed_weeks_json",
    "TEXT NOT NULL DEFAULT '[]'"
  )

  // v10 -> v11: mood column (preserves all rows, defaults to '')
  await addColumnIfMissing(db, "local_workout_sessions", "mood", "TEXT NOT NULL DEFAULT ''")

  // sync_id columns + backfill
  for (const t of [
    "local_routines",
    "local_training_days",
    "local_slots",
    "local_slot_entries",
    "local_workout_sessions",
    "local_workout_logs",
  ]) {
    await addColumnIfMissing(db, t, "sync_id", "TEXT NOT NULL DEFAULT ''")
    await db.execute(
      `UPDATE ${t} SET sync_id = ${UUID_SQL_EXPR} WHERE sync_id IS NULL OR sync_id = ''`
    )
  }

  // Queue v2 columns + backfill
  await addColumnIfMissing(db, "local_sync_queue", "event_id", "TEXT NOT NULL DEFAULT ''")
  await addColumnIfMissing(db, "local_sync_queue", "device_id", "TEXT NOT NULL DEFAULT ''")
  await addColumnIfMissing(db, "local_sync_queue", "entity_sync_id", "TEXT NOT NULL DEFAULT ''")
  await addColumnIfMissing(db, "local_sync_queue", "server_seq", "INTEGER NULL")
  await db.execute(
    `UPDATE local_sync_queue SET event_id = ${UUID_SQL_EXPR} WHERE event_id IS NULL OR event_id = ''`
  )
  await db.execute(
    "UPDATE local_sync_queue SET device_id = 'legacy-' || lower(hex(randomblob(16))) WHERE device_id IS NULL OR device_id = ''"
  )
  await db.execute(
    `UPDATE local_sync_queue SET entity_sync_id = entity_type || ':' || (SELECT sync_id FROM local_routines WHERE local_routines.id = local_sync_queue.entity_id)
     WHERE (entity_sync_id IS NULL OR entity_sync_id = '') AND entity_type = 'routine'
     AND EXISTS (SELECT 1 FROM local_routines WHERE local_routines.id = local_sync_queue.entity_id)`
  )
  await db.execute(
    `UPDATE local_sync_queue SET entity_sync_id = entity_type || ':' || (SELECT sync_id FROM local_workout_sessions WHERE local_workout_sessions.id = local_sync_queue.entity_id)
     WHERE (entity_sync_id IS NULL OR entity_sync_id = '') AND entity_type = 'workout_session'
     AND EXISTS (SELECT 1 FROM local_workout_sessions WHERE local_workout_sessions.id = local_sync_queue.entity_id)`
  )
  await db.execute(
    `UPDATE local_sync_queue SET entity_sync_id = entity_type || ':' || (SELECT sync_id FROM local_workout_logs WHERE local_workout_logs.id = local_sync_queue.entity_id)
     WHERE (entity_sync_id IS NULL OR entity_sync_id = '') AND entity_type = 'workout_log'
     AND EXISTS (SELECT 1 FROM local_workout_logs WHERE local_workout_logs.id = local_sync_queue.entity_id)`
  )
  await db.execute(
    "UPDATE local_sync_queue SET status = 'synced' WHERE entity_sync_id IS NULL OR entity_sync_id = ''"
  )
}

export async function migrateCustomExercisesDatabase(db: MigrationDbLike): Promise<void> {
  const currentVersion = await db.schemaVersion()
  for (const stmt of CUSTOM_EXERCISES_TABLE_SQL) {
    await db.execute(stmt)
  }
  await addColumnIfMissing(db, "custom_exercises", "sync_id", "TEXT NOT NULL DEFAULT ''")
  await db.execute(
    `UPDATE custom_exercises SET sync_id = ${UUID_SQL_EXPR} WHERE sync_id IS NULL OR sync_id = ''`
  )
  for (const stmt of CUSTOM_EXERCISES_INDEX_SQL) {
    await db.execute(stmt)
  }
  if (currentVersion < CUSTOM_EXERCISES_SCHEMA_VERSION) {
    await db.execute(`PRAGMA user_version = ${CUSTOM_EXERCISES_SCHEMA_VERSION}`)
  }
}
