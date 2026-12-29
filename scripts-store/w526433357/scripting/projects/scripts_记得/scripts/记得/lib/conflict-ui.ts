import type { SyncConflict } from "./bidirectional"
import type { SharedDate } from "./types"
import { fmtDue } from "./reminders"
function exactDate(ts: number): string {
  const d = new Date(ts), pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}/${pad(d.getMonth()+1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}${d.getSeconds() ? ":" + pad(d.getSeconds()) : ""}`
}
export function conflictValue(value: SyncConflict["local"]): string {
  if (value == null) return "未设置"
  if (typeof value === "boolean") return value ? "已完成" : "未完成"
  if (typeof value === "string") return value || "（空）"
  const d = value as SharedDate
  if (d.dueAt == null) return "未设置时间"
  if (d.allDay) return fmtDue(d.dueAt, d.endAt, true)
  return exactDate(d.dueAt) + (d.endAt == null ? "" : "\n至 " + exactDate(d.endAt))
}
export function conflictLabel(c: SyncConflict): string {
  return `${c.target === "calendar" ? "系统日历" : "系统提醒事项"} · ${{ title: "标题", date: "时间", location: "地点", note: "备注", done: "完成状态" }[c.field]}`
}
export function conflictDescription(c: SyncConflict): string {
  return `${conflictLabel(c)}\n系统：${conflictValue(c.remote)}\n记得：${conflictValue(c.local)}`
}
export async function chooseConflictVersion(c: SyncConflict): Promise<"local" | "remote" | null> {
  const selected = await Dialog.actionSheet({
    title: "选择以哪边为准", message: `${conflictLabel(c)}\n\n系统：${conflictValue(c.remote)}\n\n记得：${conflictValue(c.local)}`,
    cancelButton: true, actions: [{ label: "以系统为准" }, { label: "以记得为准" }],
  })
  return selected === 0 ? "remote" : selected === 1 ? "local" : null
}
