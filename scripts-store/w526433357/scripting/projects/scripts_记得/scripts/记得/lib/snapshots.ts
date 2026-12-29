import type { DB } from './types'

export function snapshotText(db: DB, at: number) {
  const { apiKey, ...settings } = db.settings
  return JSON.stringify({ format: 'Jide-1', at, revision: db.revision, settings, items: db.items, trash: db.trash ?? [] },
    (key, value) => /^(apiKey|raw|shareUrl|token|password|authorization)$/i.test(key) ? undefined : value)
}

export function stats(db: DB) {
  const refs = new Map<string, number>()
  let local = 0
  for (const item of [...db.items, ...(db.trash ?? []).map(t => t.item)]) {
    for (const attachment of item.attachments ?? []) {
      if (refs.has(attachment.id)) continue
      refs.set(attachment.id, attachment.bytes || 0)
      if (!attachment.iCloudPath) local++
    }
  }
  const size = ([...refs.values()].reduce((total, bytes) => total + bytes, 0) / 1048576).toFixed(1)
  return `${db.items.length} 条记录 · ${refs.size} 份附件 · ${size} MB` + (local ? `\n${local} 份附件仅保存在本机` : '')
}

type SnapshotFiles = Pick<typeof FileManager, 'isiCloudEnabled' | 'iCloudDocumentsDirectory' | 'existsSync' | 'createDirectorySync' | 'writeAsStringSync' | 'readAsStringSync'>
type SnapshotReviewFiles = Pick<typeof FileManager, 'isiCloudEnabled' | 'iCloudDocumentsDirectory' | 'existsSync' | 'readDirectory' | 'readAsString'>
const directoryOf = (files: Pick<typeof FileManager, 'iCloudDocumentsDirectory'>) => files.iCloudDocumentsDirectory + '/Jide/Backups'
const dayOf = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')

export function snapshot(db: DB, manual = false, files: SnapshotFiles = FileManager, now = new Date()) {
  if (!files.isiCloudEnabled) throw Error('iCloud Drive 不可用')
  const dir = directoryOf(files)
  const path = dir + '/' + dayOf(now) + (manual ? '-' + now.getTime() : '') + '.json'
  if (files.existsSync(path)) return false
  if (!manual && !db.items.length && !db.trash?.length) return false
  files.createDirectorySync(dir, true)
  const data = snapshotText(db, +now)
  files.writeAsStringSync(path, data)
  if (files.readAsStringSync(path) !== data) throw Error('备份回读失败')
  return true
}

/** Read existing snapshots; no sidecar, listing exposed to the UI, or change to the database. */
export async function latestSnapshotTime(files: SnapshotReviewFiles = FileManager): Promise<number | null> {
  if (!files.isiCloudEnabled) return null
  const dir = directoryOf(files)
  if (!files.existsSync(dir)) return null
  const candidates = (await files.readDirectory(dir)).flatMap(path => {
    const name = path.slice(path.lastIndexOf('/') + 1)
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:-(\d+))?\.json$/.exec(name)
    if (!match) return []
    const day = new Date(+match[1], +match[2] - 1, +match[3])
    if (dayOf(day) !== `${match[1]}-${match[2]}-${match[3]}`) return []
    const until = match[4] ? +match[4] : new Date(+match[1], +match[2] - 1, +match[3] + 1).getTime() - 1
    return [{ path: `${dir}/${name}`, day: dayOf(day), until }]
  }).sort((a, b) => b.until - a.until)
  let latest: number | null = null
  for (const candidate of candidates) {
    if (latest != null && candidate.until <= latest) break
    try {
      const data = JSON.parse(await files.readAsString(candidate.path))
      if (data?.format === 'Jide-1' && Number.isSafeInteger(data.at) && data.at <= candidate.until &&
          dayOf(new Date(data.at)) === candidate.day && Array.isArray(data.items) && Array.isArray(data.trash) &&
          data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings)) latest = Math.max(latest ?? data.at, data.at)
    } catch { /* Ignore unreadable or incomplete files. */ }
  }
  return latest
}
