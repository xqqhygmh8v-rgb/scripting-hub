import type { FitnessData } from "./core"

export type DailyGoals = Readonly<{ steps: number; sleepMinutes: number; waterMl: number }>
// Attach goals at the rendering boundary only. Health caches never store them.
export type DisplayData = FitnessData & { goals: DailyGoals }
export const DEFAULT_GOALS: DailyGoals = { steps: 8000, sleepMinutes: 480, waterMl: 2000 }
const KEY = "fitness-widget-studio.goals.v1"

function valid(n: unknown, max: number): n is number {
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= max
}

export function normalizeGoals(input: unknown): DailyGoals {
  if (!input || typeof input !== "object") return DEFAULT_GOALS
  const { steps, sleepMinutes, waterMl } = input as Partial<DailyGoals>
  return {
    steps: valid(steps, 99999) ? steps : DEFAULT_GOALS.steps,
    sleepMinutes: valid(sleepMinutes, 1440) ? sleepMinutes : DEFAULT_GOALS.sleepMinutes,
    waterMl: valid(waterMl, 99999) ? waterMl : DEFAULT_GOALS.waterMl,
  }
}

export function loadGoals(): DailyGoals {
  try {
    const raw = Storage.get<unknown>(KEY)
    return normalizeGoals(typeof raw === "string" ? JSON.parse(raw) : raw)
  } catch {
    return DEFAULT_GOALS
  }
}

export function saveGoals({ steps, sleepMinutes, waterMl }: DailyGoals): boolean {
  if (!valid(steps, 99999) || !valid(sleepMinutes, 1440) || !valid(waterMl, 99999)) return false
  try {
    return Storage.set(KEY, JSON.stringify({ steps, sleepMinutes, waterMl }))
  } catch {
    return false
  }
}

export function goalFields(goals: DailyGoals) {
  return {
    steps: String(goals.steps), hours: String(Math.floor(goals.sleepMinutes / 60)),
    minutes: String(goals.sleepMinutes % 60), waterMl: String(goals.waterMl),
  }
}

export type GoalFields = ReturnType<typeof goalFields>

function integer(text: string) {
  const digits = text.trim().replace(/[０-９]/g, c => String(c.charCodeAt(0) - 0xff10))
  return /^\d+$/.test(digits) ? Number(digits) : NaN
}

export function parseGoals(fields: GoalFields): DailyGoals | string {
  const steps = integer(fields.steps), waterMl = integer(fields.waterMl)
  const hours = integer(fields.hours), minutes = integer(fields.minutes)
  const sleepMinutes = hours * 60 + minutes
  if (!valid(steps, 99999)) return "步数请输入 1 至 99,999 之间的整数。"
  if (!(minutes >= 0 && minutes < 60)) return "睡眠的分钟数请输入 0 至 59 之间的整数。"
  if (!valid(sleepMinutes, 1440)) return "睡眠时长应在 1 分钟至 24 小时之间。"
  if (!valid(waterMl, 99999)) return "饮水量请输入 1 至 99,999 之间的整数。"
  return { steps, sleepMinutes, waterMl }
}
