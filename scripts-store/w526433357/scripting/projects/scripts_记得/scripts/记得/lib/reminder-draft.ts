import type { Item, Settings } from "./types"

/** JS Date 的单向最大毫秒跨度换算为分钟；超限拒绝，不截断。
 * 这是提前量自身上限，具体 dueAt 减提前量仍须在通知清队列前预检。 */
export const MAX_REMINDER_MINUTES = Math.floor(8640000000000000 / 60000)

export type ReminderUnit = "day" | "hour" | "minute"
export interface ReminderDraftRow {
  id: string
  value: string
  unit: ReminderUnit
}
export interface ReminderDraftError { id: string; message: string }
export type ReminderDraftValidation =
  | { ok: true; offsets: number[] }
  | { ok: false; errors: ReminderDraftError[] }

let rowSequence = 0
export function createReminderDraftRow(value = "", unit: ReminderUnit = "day"): ReminderDraftRow {
  return { id: `reminder-${++rowSequence}`, value, unit }
}

/** 不排序：第一行是主提醒。旧的非整天/小时值以分钟无损呈现。 */
export function draftFromOffsets(offsets: readonly number[]): ReminderDraftRow[] {
  return offsets.map(n => {
    if (!Number.isFinite(n) || n < 0) throw new Error("提醒提前量必须是有限非负数")
    if (n > MAX_REMINDER_MINUTES) throw new Error("提醒时间太早，请缩短提前时间")
    if (n > 0 && n % 1440 === 0) return createReminderDraftRow(String(n / 1440), "day")
    if (n > 0 && n % 60 === 0) return createReminderDraftRow(String(n / 60), "hour")
    return createReminderDraftRow(String(n), "minute")
  })
}

/** 按十进制逐位乘法检查分钟精度，避免浮点误差或容差吞掉亚分钟输入。
 * 完整十进制数才有效；不接受 parseFloat 的尾随垃圾、指数、十六进制等形式。 */
function minutesOf(row: ReminderDraftRow): number {
  const value = row.value.trim()
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || !Number.isFinite(Number(value))) {
    throw new Error("请输入 0 或大于 0 的数字")
  }
  const factor = row.unit === "day" ? 1440 : row.unit === "hour" ? 60 : row.unit === "minute" ? 1 : 0
  if (!factor) throw new Error("请选择天、小时或分钟")
  const point = value.indexOf(".")
  const scale = point < 0 ? 0 : value.length - point - 1
  const digits = value.replace(".", "")
  let carry = 0
  let product = ""
  for (let i = digits.length - 1; i >= 0; i--) {
    const n = Number(digits[i]) * factor + carry
    product = String(n % 10) + product
    carry = Math.floor(n / 10)
  }
  if (carry) product = String(carry) + product
  product = product.padStart(scale + 1, "0")
  if (scale && /[1-9]/.test(product.slice(-scale))) throw new Error("请填写能换算成整分钟的时间")
  const minutes = Number(scale ? product.slice(0, -scale) : product)
  if (!Number.isSafeInteger(minutes) || minutes > MAX_REMINDER_MINUTES) throw new Error("提醒时间太早，请缩短提前时间")
  return minutes
}

/** 校验传入的所有行，去重但保留首次出现顺序；不修改行、值或单位。 */
export function validateReminderDraft(rows: readonly ReminderDraftRow[]): ReminderDraftValidation {
  const errors: ReminderDraftError[] = []
  const offsets: number[] = []
  if (!rows.length) return { ok: false, errors: [{ id: "", message: "至少保留一行提醒" }] }
  for (const row of rows) {
    try {
      const minutes = minutesOf(row)
      if (!offsets.includes(minutes)) offsets.push(minutes)
    } catch (error) {
      errors.push({ id: row.id, message: error instanceof Error ? error.message : "请检查这次提醒的时间" })
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, offsets }
}

/** 仅用户保存时调用并写入新字段，无批量迁移；不会修改页面草稿。
 * 关闭多次提醒仅校验并保存第一行，隐藏草稿的保留/恢复由页面负责。 */
export function offsetsFromDraft(rows: readonly ReminderDraftRow[], multiReminder: boolean): number[] {
  const result = validateReminderDraft(multiReminder ? rows : rows.slice(0, 1))
  if (!result.ok) throw new Error(result.errors.map(e => e.message).join("；"))
  return result.offsets
}

/** 新字段存在但非法时显式失败，不能偷偷退回旧配置或截断。 */
function storedOffsets(offsets: readonly number[]): number[] {
  if (!Array.isArray(offsets) || !offsets.length || offsets.some(n => !Number.isSafeInteger(n) || n < 0 || n > MAX_REMINDER_MINUTES)) {
    throw new Error("原提醒设置无法使用，请重新设置提醒时间")
  }
  return [...new Set(offsets)]
}

/** 草稿顺序让旧 lead 保持主提醒；通知层另行排序，不改变旧排程结果。 */
function legacyOffsets(base: number, multi: boolean): number[] {
  return [...new Set((multi ? [base, 1440, 60] : [base]).filter(n => n >= 0))]
}

export function draftOffsetsOf(settings: Settings): number[] {
  if (settings.reminderOffsetsMinutes !== undefined) return storedOffsets(settings.reminderOffsetsMinutes)
  return legacyOffsets(Math.max(0, settings.leadMinutes), settings.multiReminder)
}

/** 无条目配置才继承新全局数组；有旧条目覆盖时严格沿用旧字段组合。
 * 读取不写字段，不迁移历史条目。新数组本身即已启用配置，不再被旧开关二次裁剪。 */
export function draftOffsetsFor(item: Item, settings: Settings): number[] {
  if (item.reminderOffsetsMinutes !== undefined) return storedOffsets(item.reminderOffsetsMinutes)
  const hasLegacyOverride = item.leadMinutes !== undefined || item.multiReminder !== undefined
  if (!hasLegacyOverride && settings.reminderOffsetsMinutes !== undefined) return draftOffsetsOf(settings)
  const base = typeof item.leadMinutes === "number" && Number.isFinite(item.leadMinutes)
    ? Math.max(0, item.leadMinutes) : Math.max(0, settings.leadMinutes)
  const multi = typeof item.multiReminder === "boolean" ? item.multiReminder : settings.multiReminder
  return legacyOffsets(base, multi)
}
