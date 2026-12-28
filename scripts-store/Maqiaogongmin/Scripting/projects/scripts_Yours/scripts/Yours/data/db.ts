// Thin DbExecutor abstraction so pure business modules run identically
// on Scripting SQLite.Database and Node 24+ node:sqlite DatabaseSync in tests.

export type SqlValue = string | number | boolean | null

export interface TransactionStep {
  sql: string
  args?: SqlValue[] | null
}

export interface DbExecutor {
  schemaVersion(): Promise<number>
  execute(sql: string, args?: SqlValue[]): Promise<void>
  fetchAll<T = Record<string, unknown>>(sql: string, args?: SqlValue[]): Promise<T[]>
  fetchOne<T = Record<string, unknown>>(sql: string, args?: SqlValue[]): Promise<T | null>
  transaction(steps: TransactionStep[]): Promise<void>
}

export interface ScriptingDatabaseLike {
  schemaVersion(): Promise<number>
  execute(sql: string, args?: SqlValue[]): Promise<void>
  fetchAll<T>(sql: string, args?: SqlValue[]): Promise<T[]>
  fetchOne<T>(sql: string, args?: SqlValue[]): Promise<T>
  transaction(
    steps: { sql: string; args?: SqlValue[] | null }[],
    options?: { kind?: "deferred" | "immediate" | "exclusive" }
  ): Promise<void>
}

export function wrapScriptingDatabase(nativeDb: ScriptingDatabaseLike): DbExecutor {
  return {
    schemaVersion: () => nativeDb.schemaVersion(),
    execute: (sql, args) => nativeDb.execute(sql, args),
    fetchAll: (sql, args) => nativeDb.fetchAll(sql, args),
    async fetchOne<T>(sql: string, args?: SqlValue[]): Promise<T | null> {
      try {
        const row = await nativeDb.fetchOne<T>(sql, args)
        return row === undefined ? null : row
      } catch {
        return null
      }
    },
    transaction: (steps) =>
      nativeDb.transaction(
        steps.map((s) => ({ sql: s.sql, args: s.args ?? null })),
        { kind: "immediate" }
      ),
  }
}

export function boolToInt(value: boolean): 0 | 1 {
  return value ? 1 : 0
}

export function intToBool(value: unknown): boolean {
  return value === 1 || value === true || value === "1"
}

export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw.trim()) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
