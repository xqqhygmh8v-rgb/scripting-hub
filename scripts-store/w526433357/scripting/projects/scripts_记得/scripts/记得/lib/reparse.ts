import { analyze, hasConfiguredAI } from "./ai"
import { parseLocalText } from "./local-parse"
import { makeId, normalizeItem } from "./store"
import type { Item, Settings } from "./types"
import { UserError } from './ui-message'

/**
 * 先完成解析和校验；失败时调用方不得保存或撤回系统对象。
 * 返回 1..n 条：第 1 条沿用原条目身份，其余是同一张证件/表格拆出来的新条目。
 */
export async function reparseItems(
  item: Item,
  raw: string,
  settings: Settings,
  parse: typeof analyze = analyze,
  imageBase64?: string
): Promise<Item[]> {
  if (!raw.trim() && !imageBase64) throw new UserError('请先补充原文或原图。')
  const isLocal = parse === analyze && !hasConfiguredAI(settings)
  let parsed
  if (isLocal) {
    if (!raw.trim()) throw new UserError('识别图片需要先在设置中配置 AI 服务')
    parsed = parseLocalText(raw, settings)
  } else {
    parsed = await parse({ text: raw, imageBase64 }, settings)
  }
  if (parsed.length === 0) throw new UserError('这次没识别出可记录的内容，请核对原文后再试。')

  const keepRaw = parsed.length === 1 ? raw : undefined
  return parsed.slice(0, 12).map((p, i) => {
    const fields = normalizeItem(p)
    const base: Item =
      i === 0
        ? item
        : {
            ...item,
            id: makeId(),
            sync: undefined,
            syncBaselines: undefined,
            restoreReview: undefined,
            calendarCompletion: undefined,
            pendingContentSync: undefined,
            pendingReminderSync: undefined,
            pendingStateSync: undefined,
            pendingCalendarMoveId: undefined,
            done: false,
            createdAt: Date.now(),
            attachments: [],
          }
    const localFirst = isLocal && i === 0
    let dueAt = fields.dueAt
    let dateOnly = fields.dateOnly
    let allDay = fields.allDay
    let endAt = fields.endAt ?? null
    if (localFirst) {
      if (fields.dueAt == null) {
        dueAt = base.dueAt
        dateOnly = base.dateOnly
        allDay = base.allDay
        endAt = base.endAt ?? null
      } else if (fields.endAt == null) {
        if (fields.dueAt === base.dueAt && !!fields.allDay === !!base.allDay) {
          endAt = base.endAt ?? null
        } else if (!fields.allDay && !base.allDay && !base.dateOnly && base.dueAt != null && base.endAt != null && base.endAt > base.dueAt) {
          endAt = fields.dueAt + (base.endAt - base.dueAt)
        }
      }
    }
    return {
      ...base,
      syncDestination: i === 0 ? base.syncDestination : fields.syncDestination,
      title: fields.title,
      kind: fields.kind,
      dueAt,
      dateOnly,
      allDay,
      endAt,
      place: localFirst ? (fields.place ?? base.place) : fields.place,
      amount: localFirst ? (fields.amount ?? base.amount) : fields.amount,
      note: localFirst ? (fields.note ?? base.note) : fields.note,
      raw: keepRaw,
    }
  })
}

/** 单条版本：多事项时只取第一条（保留给旧调用方） */
export async function reparseItem(
  item: Item,
  raw: string,
  settings: Settings,
  parse: typeof analyze = analyze
): Promise<Item> {
  const list = await reparseItems(item, raw, settings, parse)
  return list[0]
}
