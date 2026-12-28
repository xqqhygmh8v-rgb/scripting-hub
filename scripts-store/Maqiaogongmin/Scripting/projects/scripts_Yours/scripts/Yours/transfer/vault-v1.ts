// yours-vault v1 export & inbox import (exercises first, then plans, archive on success).
// Mirrors Flutter Yours yours_vault_{service,export,import,exercise_import}.dart.

import type { CustomExerciseRepository } from "../data/exercise-repo"
import type { TrainingAction } from "../data/models"
import { formatLocalDateKey } from "../data/models"
import type { LocalTrainingRepository } from "../data/training-repo"
import { joinPath } from "./backup-v1"

export const VAULT_FORMAT = "yours-vault"
export const VAULT_VERSION = 1

export interface VaultFsAdapter {
  exists(path: string): Promise<boolean>
  readText(path: string): Promise<string>
  writeText(path: string, content: string): Promise<void>
  listDir(path: string): Promise<string[]>
  mkdir(path: string): Promise<void>
  move(src: string, dst: string): Promise<void>
}

export interface VaultExportResult {
  vaultDir: string
  planCount: number
  workoutCount: number
  exerciseCount: number
  exportedAt: string
}

export interface VaultImportFileResult {
  fileName: string
  type: "exercise" | "plan"
  status: "imported" | "failed" | "skipped"
  message: string
  missingExercises: string[]
}

export interface VaultImportResult {
  importedPlans: number
  importedExercises: number
  importedFiles: string[]
  fileResults: VaultImportFileResult[]
}

function safeSlug(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[\/\\:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
  return cleaned || "item"
}

export async function exportVault(
  fs: VaultFsAdapter,
  vaultDir: string,
  trainingRepo: LocalTrainingRepository,
  exerciseRepo: CustomExerciseRepository
): Promise<VaultExportResult> {
  const exportedAt = new Date().toISOString()
  const plansDir = joinPath(vaultDir, "plans")
  const logsDir = joinPath(vaultDir, "logs")
  const exercisesDir = joinPath(vaultDir, "exercises")
  const inboxDir = joinPath(vaultDir, "inbox")
  const importedDir = joinPath(vaultDir, "inbox/imported")
  const reportsDir = joinPath(vaultDir, "reports")

  for (const dir of [vaultDir, plansDir, logsDir, exercisesDir, inboxDir, importedDir, reportsDir]) {
    await fs.mkdir(dir)
  }

  // Export plans
  const routines = await trainingRepo.listRoutines({ includeArchived: true, includeDeleted: false })
  for (const r of routines) {
    const days = await trainingRepo.listDaysForRoutine(r.id)
    const planPayload = {
      format: VAULT_FORMAT,
      kind: "plan",
      schemaVersion: VAULT_VERSION,
      syncId: r.syncId,
      name: r.name,
      totalWeeks: r.totalWeeks,
      daysPerWeek: r.daysPerWeek,
      archived: r.archived,
      completedWeeks: r.completedWeeks,
      days: days.map((d) => ({
        syncId: d.syncId,
        week: d.week,
        day: d.day,
        name: d.name,
        actions: d.actions,
      })),
    }
    const fileName = `${safeSlug(r.name)}-${r.id}.plan.json`
    await fs.writeText(joinPath(plansDir, fileName), JSON.stringify(planPayload, null, 2))
  }

  // Export workout logs by year/month
  const allSessions = await trainingRepo.listAllSessionsWithLogs()
  for (const item of allSessions) {
    const { session, logs } = item
    const dateKey = formatLocalDateKey(session.startedAt)
    const [year, month] = dateKey.split("-")
    const monthDir = joinPath(logsDir, year, month)
    await fs.mkdir(monthDir)
    const payload = {
      format: VAULT_FORMAT,
      kind: "workout",
      schemaVersion: VAULT_VERSION,
      syncId: session.syncId,
      routineName: session.routineNameSnapshot,
      dayName: session.dayNameSnapshot,
      startedAt: new Date(session.startedAt * 1000).toISOString(),
      endedAt: session.endedAt ? new Date(session.endedAt * 1000).toISOString() : null,
      mood: session.mood,
      note: session.note,
      actionsSnapshot: session.actionsSnapshot,
      logs: logs.map((l) => ({
        syncId: l.syncId,
        exerciseName: l.exerciseName,
        actionIndex: l.actionIndex,
        setIndex: l.setIndex,
        recordMode: l.recordMode,
        weight: l.weight,
        reps: l.reps,
        durationSeconds: l.durationSeconds,
        restSeconds: l.restSeconds,
        note: l.note,
      })),
    }
    const fileName = `${dateKey}-session-${session.id}.workout.json`
    await fs.writeText(joinPath(monthDir, fileName), JSON.stringify(payload, null, 2))
  }

  // Export custom exercises
  const exercises = await exerciseRepo.listExercises({ includeDeleted: false })
  await fs.writeText(
    joinPath(exercisesDir, "custom-exercises.json"),
    JSON.stringify(
      {
        format: VAULT_FORMAT,
        kind: "exercises",
        schemaVersion: VAULT_VERSION,
        exportedAt,
        exercises,
      },
      null,
      2
    )
  )

  const readmePath = joinPath(inboxDir, "README.txt")
  if (!(await fs.exists(readmePath))) {
    await fs.writeText(
      readmePath,
      "将 *.exercise.json 和 *.plan.json 放入此目录，然后在「有思 Yours」中点击导入。\n" +
        "导入顺序：先动作，后计划。成功导入的文件会自动移入 imported/。\n"
    )
  }

  await fs.writeText(
    joinPath(vaultDir, "manifest.json"),
    JSON.stringify(
      {
        format: VAULT_FORMAT,
        version: VAULT_VERSION,
        exportedAt,
        counts: {
          plans: routines.length,
          workouts: allSessions.length,
          exercises: exercises.length,
        },
        directories: {
          plans: "plans",
          logs: "logs",
          exercises: "exercises",
          inbox: "inbox",
          reports: "reports",
        },
      },
      null,
      2
    )
  )

  return {
    vaultDir,
    planCount: routines.length,
    workoutCount: allSessions.length,
    exerciseCount: exercises.length,
    exportedAt,
  }
}

/**
 * Scans vault/inbox for *.exercise.json (imported first) and *.plan.json (second).
 * Updates existing plans by syncId/name while preserving workout history.
 * Only moves files into inbox/imported/ after successful DB write.
 */
export async function importVaultInbox(
  fs: VaultFsAdapter,
  vaultDir: string,
  trainingRepo: LocalTrainingRepository,
  exerciseRepo: CustomExerciseRepository
): Promise<VaultImportResult> {
  const inboxDir = joinPath(vaultDir, "inbox")
  const importedDir = joinPath(vaultDir, "inbox/imported")
  await fs.mkdir(importedDir)

  const result: VaultImportResult = {
    importedPlans: 0,
    importedExercises: 0,
    importedFiles: [],
    fileResults: [],
  }

  if (!(await fs.exists(inboxDir))) return result
  const entries = (await fs.listDir(inboxDir)).sort()
  const exerciseFiles = entries.filter((f) => f.endsWith(".exercise.json"))
  const planFiles = entries.filter((f) => f.endsWith(".plan.json"))

  // 1. Exercises first
  for (const fileName of exerciseFiles) {
    const src = joinPath(inboxDir, fileName)
    try {
      const parsed = JSON.parse(await fs.readText(src)) as Record<string, unknown>
      const items = Array.isArray(parsed.exercises)
        ? (parsed.exercises as Record<string, unknown>[])
        : [parsed]
      for (const item of items) {
        const chineseName = String(item.chineseName ?? item.name ?? "").trim()
        if (!chineseName) {
          throw new Error("缺少动作名称 chineseName/name")
        }
        await exerciseRepo.saveExercise({
          syncId: typeof item.syncId === "string" ? item.syncId : undefined,
          chineseName,
          englishName: typeof item.englishName === "string" ? item.englishName : "",
          bodyPart: typeof item.bodyPart === "string" ? item.bodyPart : "未分类",
          equipment: typeof item.equipment === "string" ? item.equipment : "",
          primaryMuscles: typeof item.primaryMuscles === "string" ? item.primaryMuscles : "",
          description: typeof item.description === "string" ? item.description : "",
          isCustom: true,
        })
        result.importedExercises += 1
      }
      await fs.move(src, joinPath(importedDir, fileName))
      result.importedFiles.push(fileName)
      result.fileResults.push({
        fileName,
        type: "exercise",
        status: "imported",
        message: "动作已导入",
        missingExercises: [],
      })
    } catch (err) {
      result.fileResults.push({
        fileName,
        type: "exercise",
        status: "failed",
        message: err instanceof Error ? err.message : String(err),
        missingExercises: [],
      })
    }
  }

  // 2. Plans second (verify referenced exercises exist)
  const knownExercises = await exerciseRepo.listExercises()
  const knownNames = new Set<string>()
  for (const ex of knownExercises) {
    if (ex.chineseName) knownNames.add(ex.chineseName.trim().toLowerCase())
    if (ex.englishName) knownNames.add(ex.englishName.trim().toLowerCase())
  }

  for (const fileName of planFiles) {
    const src = joinPath(inboxDir, fileName)
    try {
      const parsed = JSON.parse(await fs.readText(src)) as {
        syncId?: string
        name?: string
        totalWeeks?: number
        daysPerWeek?: number
        archived?: boolean
        completedWeeks?: number[]
        days?: {
          syncId?: string
          week: number
          day: number
          name: string
          actions: Partial<TrainingAction>[]
        }[]
      }
      const name = String(parsed.name ?? "").trim()
      if (!name) throw new Error("缺少计划名称 name")

      const missingExercises: string[] = []
      for (const d of parsed.days ?? []) {
        for (const a of d.actions ?? []) {
          const exName = String(a.exerciseName ?? "").trim()
          if (exName && knownExercises.length > 0 && !knownNames.has(exName.toLowerCase())) {
            if (!missingExercises.includes(exName)) missingExercises.push(exName)
          }
        }
      }
      if (missingExercises.length > 0) {
        result.fileResults.push({
          fileName,
          type: "plan",
          status: "failed",
          message: `缺少动作: ${missingExercises.join("、")}`,
          missingExercises,
        })
        continue
      }

      // Match existing routine by syncId or unique name to preserve history
      let existingId: number | undefined
      if (parsed.syncId) {
        const bySync = await trainingRepo.getRoutineBySyncId(parsed.syncId)
        if (bySync) existingId = bySync.id
      }
      if (existingId == null) {
        const all = await trainingRepo.listRoutines({ includeArchived: true })
        const matches = all.filter((r) => r.name.trim().toLowerCase() === name.toLowerCase())
        if (matches.length > 1) {
          throw new Error(`存在多个同名计划「${name}」，请提供 syncId 以避免歧义`)
        }
        if (matches.length === 1) existingId = matches[0].id
      }

      await trainingRepo.saveRoutine({
        id: existingId,
        syncId: parsed.syncId,
        name,
        totalWeeks: parsed.totalWeeks ?? 4,
        daysPerWeek: parsed.daysPerWeek ?? 4,
        archived: parsed.archived ?? false,
        completedWeeks: parsed.completedWeeks ?? [],
        days: parsed.days ?? [],
      })
      result.importedPlans += 1
      await fs.move(src, joinPath(importedDir, fileName))
      result.importedFiles.push(fileName)
      result.fileResults.push({
        fileName,
        type: "plan",
        status: "imported",
        message: "计划已导入",
        missingExercises: [],
      })
    } catch (err) {
      result.fileResults.push({
        fileName,
        type: "plan",
        status: "failed",
        message: err instanceof Error ? err.message : String(err),
        missingExercises: [],
      })
    }
  }

  return result
}
