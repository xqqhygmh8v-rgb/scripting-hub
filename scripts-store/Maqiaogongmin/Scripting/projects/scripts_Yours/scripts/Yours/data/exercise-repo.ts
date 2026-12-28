// Repository for custom_exercises.sqlite (built-in seed + user custom exercises + images).

import type { DbExecutor } from "./db"
import { boolToInt, intToBool, safeJsonParse } from "./db"
import type { CustomExercise } from "./models"
import { generateUuid, nowUnixSeconds } from "./models"

type Row = Record<string, unknown>

export interface ExerciseSeedItem {
  remoteId?: number | null
  chineseName: string
  englishName?: string
  bodyPart: string
  equipment?: string
  primaryMuscles?: string
  description?: string
  imagePaths?: string[]
  isCustom?: boolean
}

function mapExercise(r: Row): CustomExercise {
  return {
    id: Number(r.id),
    syncId: String(r.sync_id ?? ""),
    remoteId: r.remote_id == null ? null : Number(r.remote_id),
    chineseName: String(r.chinese_name ?? ""),
    englishName: String(r.english_name ?? ""),
    bodyPart: String(r.body_part ?? ""),
    equipment: String(r.equipment ?? ""),
    primaryMuscles: String(r.primary_muscles ?? ""),
    description: String(r.description ?? ""),
    imagePaths: safeJsonParse<string[]>(r.image_paths_json, []),
    isCustom: intToBool(r.is_custom),
    syncStatus: String(r.sync_status ?? "pending"),
    deleted: intToBool(r.deleted),
    createdAt: Number(r.created_at ?? 0),
    updatedAt: Number(r.updated_at ?? 0),
  }
}

export interface UpsertExerciseInput {
  id?: number
  syncId?: string
  remoteId?: number | null
  chineseName: string
  englishName?: string
  bodyPart: string
  equipment?: string
  primaryMuscles?: string
  description?: string
  imagePaths?: string[]
  isCustom?: boolean
}

export class CustomExerciseRepository {
  private readonly db: DbExecutor

  constructor(db: DbExecutor) {
    this.db = db
  }

  async countAll(): Promise<number> {
    const row = await this.db.fetchOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM custom_exercises")
    return Number(row?.cnt ?? 0)
  }

  async seedIfEmpty(seedItems: readonly ExerciseSeedItem[]): Promise<number> {
    const existing = await this.countAll()
    if (existing > 0 || seedItems.length === 0) return 0
    const now = nowUnixSeconds()
    const steps = seedItems.map((item) => ({
      sql: `INSERT INTO custom_exercises
        (sync_id, remote_id, chinese_name, english_name, body_part, equipment, primary_muscles,
         description, image_paths_json, is_custom, sync_status, deleted, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', 0, ?, ?)`,
      args: [
        generateUuid(),
        item.remoteId ?? null,
        item.chineseName.trim(),
        (item.englishName ?? "").trim(),
        item.bodyPart.trim(),
        (item.equipment ?? "").trim(),
        (item.primaryMuscles ?? "").trim(),
        (item.description ?? "").trim(),
        JSON.stringify(item.imagePaths ?? []),
        boolToInt(item.isCustom ?? false),
        now,
        now,
      ],
    }))
    await this.db.transaction(steps)
    return seedItems.length
  }

  async listExercises(options?: { includeDeleted?: boolean }): Promise<CustomExercise[]> {
    const where = options?.includeDeleted ? "" : "WHERE deleted = 0"
    const rows = await this.db.fetchAll<Row>(
      `SELECT * FROM custom_exercises ${where} ORDER BY body_part ASC, chinese_name ASC, id ASC`
    )
    return rows.map(mapExercise)
  }

  async getById(id: number): Promise<CustomExercise | null> {
    const row = await this.db.fetchOne<Row>("SELECT * FROM custom_exercises WHERE id = ?", [id])
    return row ? mapExercise(row) : null
  }

  async getBySyncId(syncId: string): Promise<CustomExercise | null> {
    const row = await this.db.fetchOne<Row>("SELECT * FROM custom_exercises WHERE sync_id = ?", [
      syncId,
    ])
    return row ? mapExercise(row) : null
  }

  async findByName(name: string): Promise<CustomExercise | null> {
    const trimmed = name.trim().toLowerCase()
    if (!trimmed) return null
    const rows = await this.listExercises()
    return (
      rows.find(
        (e) =>
          e.chineseName.trim().toLowerCase() === trimmed ||
          e.englishName.trim().toLowerCase() === trimmed
      ) ?? null
    )
  }

  async saveExercise(input: UpsertExerciseInput): Promise<CustomExercise> {
    const now = nowUnixSeconds()
    const existing =
      input.id != null
        ? await this.getById(input.id)
        : input.syncId
          ? await this.getBySyncId(input.syncId)
          : null

    const syncId = existing?.syncId || input.syncId || generateUuid()
    const chineseName = input.chineseName.trim()
    const englishName = (input.englishName ?? existing?.englishName ?? "").trim()
    const bodyPart = input.bodyPart.trim()
    const equipment = (input.equipment ?? existing?.equipment ?? "").trim()
    const primaryMuscles = (input.primaryMuscles ?? existing?.primaryMuscles ?? "").trim()
    const description = (input.description ?? existing?.description ?? "").trim()
    const imagePaths = input.imagePaths ?? existing?.imagePaths ?? []
    const isCustom = input.isCustom ?? existing?.isCustom ?? true

    if (existing) {
      await this.db.execute(
        `UPDATE custom_exercises
         SET remote_id = ?, chinese_name = ?, english_name = ?, body_part = ?,
             equipment = ?, primary_muscles = ?, description = ?, image_paths_json = ?,
             is_custom = ?, sync_status = 'pending', deleted = 0, updated_at = ?
         WHERE id = ?`,
        [
          input.remoteId ?? existing.remoteId,
          chineseName,
          englishName,
          bodyPart,
          equipment,
          primaryMuscles,
          description,
          JSON.stringify(imagePaths),
          boolToInt(isCustom),
          now,
          existing.id,
        ]
      )
    } else {
      await this.db.execute(
        `INSERT INTO custom_exercises
          (sync_id, remote_id, chinese_name, english_name, body_part, equipment, primary_muscles,
           description, image_paths_json, is_custom, sync_status, deleted, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)`,
        [
          syncId,
          input.remoteId ?? null,
          chineseName,
          englishName,
          bodyPart,
          equipment,
          primaryMuscles,
          description,
          JSON.stringify(imagePaths),
          boolToInt(isCustom),
          now,
          now,
        ]
      )
    }

    const saved = await this.getBySyncId(syncId)
    if (!saved) throw new Error("Failed to read back saved exercise")
    return saved
  }

  async deleteExercise(id: number): Promise<void> {
    const now = nowUnixSeconds()
    await this.db.execute(
      "UPDATE custom_exercises SET deleted = 1, sync_status = 'pending', updated_at = ? WHERE id = ?",
      [now, id]
    )
  }

  /** Resolves stored image paths (including legacy absolute Flutter paths) to script data dir. */
  resolveImagePath(storedPath: string, dataImagesDir: string): string {
    const trimmed = storedPath.trim()
    if (!trimmed) return ""
    const slashIdx = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"))
    const basename = slashIdx >= 0 ? trimmed.slice(slashIdx + 1) : trimmed
    const base = dataImagesDir.endsWith("/") ? dataImagesDir.slice(0, -1) : dataImagesDir
    return `${base}/${basename}`
  }
}
