import { Widget } from 'scripting'
import { getItem, loadDB, mutateDB, normalizeItem } from './store'
import { syncReminders } from './reminders'
import { syncItem } from './system'
import { synchronizeItem } from './sync-service'
import { attachSharedFile } from './files'
import { recordItems } from './recording'
import { settingsForRecording } from './recording-targets'
import type { DB, Item, ParsedItem } from './types'
import { withSyncLease } from './sync-coordinator'
import { isPendingDeletion, targetActionBlock, targetRefKeys } from './target-action'
import { userMessage } from './ui-message'

export function recordingWarnings(warnings: readonly string[]): string[] {
  return [...new Set(warnings.filter(Boolean).map(warning => {
    if (warning.startsWith('内容已保存，界面更新：')) return '重新打开即可查看新记录'
    if (/^「[\s\S]*」已保存，同步结果读取：/.test(warning)) return '暂时无法确认系统同步，可在详情页查看'
    return userMessage(warning, '系统同步暂未完成，可在详情页重试')
  }))]
}

export function prepareRecordedItems(parsed: ParsedItem[], raw: string, image?: UIImage): Item[] {
  const data = image && parsed.length ? image.toJPEGData(0.8) : undefined
  if (image && parsed.length && !data?.size) throw new Error('图片暂时无法读取，请重新选择')
  return prepareRecordedItemsWithImageData(parsed, raw, data ?? undefined)
}

export function prepareRecordedItemsWithImageData(parsed: ParsedItem[], raw: string, data?: Data): Item[] {
  // Multi-item splits share one batch prompt; only keep item-level raw on single-item entries
  // so batch wording never cross-contaminates per-item calendar routing or single-item reparsing.
  const itemRaw = parsed.length === 1 ? raw : undefined
  const items = parsed.map(p => normalizeItem(p, itemRaw))
  if (data) attachSharedFile(items, '截图.jpg', data)
  return items
}

/** Initial creation only runs for the untouched, newly saved item. In particular,
 * an item with a prior sync object (even empty after removal) is not new. */
export function newRecordingItem(original: Item, db: Pick<DB, 'items' | 'pendingDeletions'>): Item | undefined {
  const active = db.items.find(item => item.id === original.id)
  if (!active || isPendingDeletion(db, original.id) || active.sync != null ||
      JSON.stringify(active) !== JSON.stringify(original)) return undefined
  return active
}

async function createInitialTargets(item: Item, warnings: string[]): Promise<void> {
  await withSyncLease(async () => {
    const db = loadDB()
    const active = newRecordingItem(item, db)
    if (!active) return
    const settings = settingsForRecording(active, db.settings)
    if ((active.syncDestination === 'calendar' || active.syncDestination === 'both') && active.dueAt == null)
      warnings.push('补充日期后即可添加到日历')
    const block = (target: 'calendar' | 'reminder') => targetActionBlock({ itemId: active.id, target, action: 'add' }, db)
    const sync = { calendar: settings.sync.calendar && !block('calendar'), reminder: settings.sync.reminder && !block('reminder'), alarm: false }
    let expected = JSON.stringify(active)
    await syncItem(active, { ...settings, sync }, warnings, async (_refs, change) => {
      if (!change || change.target === 'alarm' || !change.id) throw new Error('无法确认系统同步')
      const { target, id, previousId } = change
      const key = targetRefKeys[target]
      mutateDB(latest => {
        const current = latest.items.find(i => i.id === active.id)
        if (!current || JSON.stringify(current) !== expected || current.sync?.[key] !== previousId ||
            targetActionBlock({ itemId: active.id, target, action: 'add' }, latest))
          throw new Error('记录内容已变化，请刷新后再试')
        current.sync = { ...current.sync, [key]: id }
        expected = JSON.stringify(current)
      })
    })
  })
}

export async function recordPreparedItems(items: Item[], onCommitted?: (items: Item[]) => void) {
  const localOnlyWarning = '附件已保存在本机，暂未同步到 iCloud'
  const result = await recordItems(items, {
    commit: added => mutateDB(db => { db.items = [...added, ...db.items] }),
    cleanupNotifications: db => syncReminders(db.items, db.settings),
    synchronize: async (item, warnings) => {
      if (item.attachments?.some(a => a.localPath && !a.iCloudPath) && !warnings.includes(localOnlyWarning))
        warnings.push(localOnlyWarning)
      await createInitialTargets(item, warnings)
      warnings.push(...await synchronizeItem(item.id))
    },
    readItem: getItem,
    refreshWidget: () => Widget.reloadAll(),
  }, onCommitted)
  return { ...result, warnings: recordingWarnings(result.warnings) }
}
