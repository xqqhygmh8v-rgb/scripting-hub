export const refreshInterval: number = 15 * 60 * 1000

export interface Bucket {
  id: string
  window: string
  remaining_fraction: number
  reset_time?: string | null
}

export interface Group {
  name: string
  buckets: Bucket[]
}

export interface Snapshot {
  updatedAt: string
  groups: Group[]
}

export type Usage = { status: "setup" | "waiting" | "unavailable" } | { status: "ready"; snapshot: Snapshot; stale: boolean }

function isBucket(value: unknown): value is Bucket {
  if (!value || typeof value !== "object") return false
  const bucket: Partial<Bucket> = value
  return typeof bucket.id === "string" && typeof bucket.window === "string"
    && typeof bucket.remaining_fraction === "number"
    && Number.isFinite(bucket.remaining_fraction)
    && bucket.remaining_fraction >= 0 && bucket.remaining_fraction <= 1
    && (bucket.reset_time === undefined || bucket.reset_time === null
      || (typeof bucket.reset_time === "string" && Number.isFinite(Date.parse(bucket.reset_time))))
}

function isGroup(value: unknown): value is Group {
  if (!value || typeof value !== "object") return false
  const group: Partial<Group> = value
  return typeof group.name === "string" && Array.isArray(group.buckets)
    && group.buckets.length > 0 && group.buckets.every(isBucket)
}

export function validateUsage(value: unknown): Snapshot | null {
  if (!value || typeof value !== "object") return null
  const snapshot: Partial<Snapshot> = value
  if (typeof snapshot.updatedAt === "string" && Number.isFinite(Date.parse(snapshot.updatedAt))
    && Array.isArray(snapshot.groups) && snapshot.groups.length > 0 && snapshot.groups.every(isGroup)) {
    return { updatedAt: snapshot.updatedAt, groups: snapshot.groups }
  }
  return null
}
