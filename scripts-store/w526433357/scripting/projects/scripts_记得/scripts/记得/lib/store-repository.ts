import { DB, DEFAULT_SETTINGS, restoreTargets } from "./types"

export class StoreError extends Error {}

/** Only synchronous file operations used by the production transaction. */
export interface StoreFileManager {
  existsSync(path: string): boolean
  readAsStringSync(path: string): string
  writeAsStringSync(path: string, value: string): void
  createDirectorySync(path: string, recursive: boolean): void
  createLinkSync(path: string, destination: string): void
  destinationOfSymbolicLink(path: string): string
  removeSync(path: string): void
  copyFileSync(source: string, destination: string): void
}

/** Construction performs no IO; production and isolated tests share these transactions. */
export function createStoreRepository(DIR: string, files: StoreFileManager) {
  const FILE = DIR + "/data.json"
  const BACKUP = DIR + "/data.last-good.json"
  const JOURNAL = DIR + "/data.pending.json"
  const LOCK = DIR + "/data.write-lock"
  function emptyDB(): DB { return { revision: 0, items: [], settings: { ...DEFAULT_SETTINGS, sync: { ...DEFAULT_SETTINGS.sync } } } }
  function decode(raw: string): DB {
    const data = JSON.parse(raw)
    if (!data || !Array.isArray(data.items) || !data.settings || typeof data.settings !== "object" || Array.isArray(data.settings)) throw new StoreError("数据库结构不完整")
    const ids = new Set<string>()
    function validateItem(it: any) {
      if (!it || typeof it.id !== "string" || !it.id || ids.has(it.id) || typeof it.title !== "string" || typeof it.done !== "boolean" || (it.dueAt != null && (typeof it.dueAt !== "number" || !Number.isFinite(it.dueAt)))) throw new StoreError("数据库条目损坏或 ID 重复，已停止写入")
      ids.add(it.id)
      if (it.restoreReview === undefined) return
      const review = it.restoreReview
      if (!review || typeof review !== 'object' || Array.isArray(review)) throw new StoreError('恢复复核记录损坏，已停止写入')
      for (const [target, entry] of Object.entries(review) as [string, any][]) {
        if (!Object.prototype.hasOwnProperty.call(restoreTargets, target) || !entry || typeof entry.id !== 'string' || !entry.id || typeof entry.reason !== 'string' || !entry.reason ||
            (entry.verifiedRemoved !== undefined && typeof entry.verifiedRemoved !== 'boolean') || it.sync?.[restoreTargets[target as keyof typeof restoreTargets]])
          throw new StoreError('恢复复核记录损坏或与活动关联冲突，已停止写入')
      }
    }
    for (const it of data.items) validateItem(it)
    if (data.pendingDeletions !== undefined) {
      const queue = data.pendingDeletions
      if (!Array.isArray(queue) || queue.some(p => !p || typeof p.id !== 'string' || !p.id || !Number.isFinite(p.requestedAt) ||
          (p.requestId !== undefined && (typeof p.requestId !== 'string' || !p.requestId))) || new Set(queue.map(p => p.id)).size !== queue.length)
        throw new StoreError('删除请求损坏，已停止写入')
    }
    if (data.trash !== undefined) {
      if (!Array.isArray(data.trash)) throw new StoreError('回收站结构损坏，已停止写入')
      for (const entry of data.trash) {
        if (!entry || !Number.isFinite(entry.deletedAt) || entry.deletedAt < 0 || entry.deletedAt > 8.64e15) throw new StoreError('回收站记录损坏，已停止写入')
        validateItem(entry.item)
        const item = entry.item
        const refs = item.sync
        if (refs != null && (typeof refs !== 'object' || Array.isArray(refs) || Object.values(restoreTargets).some(key => refs[key] != null && typeof refs[key] !== 'string'))) throw new StoreError('回收站旧关联损坏，已停止写入')
        if ((item.imagePath != null && typeof item.imagePath !== 'string') || (item.attachments != null && (!Array.isArray(item.attachments) || item.attachments.some((a: any) => !a || typeof a !== 'object' || ['localPath', 'iCloudPath'].some(key => a[key] != null && typeof a[key] !== 'string')))))
          throw new StoreError('回收站附件引用损坏，已停止写入')
      }
    }
    if (data.revision != null && (!Number.isSafeInteger(data.revision) || data.revision < 0)) throw new StoreError("数据库版本损坏")
    return { ...data, revision: data.revision ?? 0, settings: { ...DEFAULT_SETTINGS, ...data.settings, sync: { ...DEFAULT_SETTINGS.sync, ...(data.settings.sync ?? {}) } } }
  }

  /** 不把读取失败变成空库。事务日志存在且不匹配主库时，禁止继续写入。 */
  function loadDB(): DB {
    try {
      const exists = files.existsSync(FILE)
      if (files.existsSync(JOURNAL)) {
        const pending = files.readAsStringSync(JOURNAL)
        decode(pending)
        if (!exists || files.readAsStringSync(FILE) !== pending) throw new StoreError("上次保存未完成，已保护原文件；请稍后重试或恢复备份")
      }
      if (!exists) {
        if (files.existsSync(BACKUP)) throw new StoreError("主数据库缺失但备份存在，请恢复备份，不能初始化空库")
        return emptyDB()
      }
      return decode(files.readAsStringSync(FILE))
    } catch (e) { throw new StoreError("无法安全读取数据：" + String(e)) }
  }

  /** 符号链接创建为单次独占操作；跨入口竞争失败即退出，不忙等、不自动抢过期锁。
   * 宿主探针已确认同名createLink失败且原owner保留。崩溃残留锁须人工确认后清理。
   */
  function withWriteLock<T>(fn: () => T): T {
    files.createDirectorySync(DIR, true)
    const owner = DIR + "/lock-owner-" + Date.now() + "-" + Math.random().toString(36).slice(2)
    try { files.createLinkSync(LOCK, owner) }
    catch { throw new StoreError("另一入口正在保存，或上次保存意外中断；本次未写入，请稍后重试（不要重复录入）") }
    try { return fn() }
    finally {
      try { if (files.destinationOfSymbolicLink(LOCK) === owner) files.removeSync(LOCK) } catch {}
    }
  }

  function commitLocked(db: DB, previous: DB): DB {
    const next = { ...db, revision: (previous.revision ?? 0) + 1 }
    const raw = JSON.stringify(next, null, 2)
    decode(raw)
    // 不宣称宿主支持原子覆盖。用写前日志 + 有效备份 + 回读校验，异常时停止后续写入。
    if (files.existsSync(FILE)) {
      const old = files.readAsStringSync(FILE)
      decode(old)
      files.writeAsStringSync(BACKUP, old)
      if (files.readAsStringSync(BACKUP) !== old) throw new StoreError("备份校验失败，主库未修改")
    }
    files.writeAsStringSync(JOURNAL, raw)
    if (files.readAsStringSync(JOURNAL) !== raw) throw new StoreError("写前日志校验失败，主库未修改")
    files.writeAsStringSync(FILE, raw)
    if (files.readAsStringSync(FILE) !== raw) throw new StoreError("保存回读失败，已保留日志和备份")
    try { files.removeSync(JOURNAL) } catch {}
    return next
  }

  /** 全量提交必须携带读取时的revision；推荐业务调用mutateDB只修改负责的字段。 */
  function saveDB(db: DB, file = FILE): void {
    if (file !== FILE) { files.writeAsStringSync(file, JSON.stringify(db, null, 2)); return }
    withWriteLock(() => {
      const latest = loadDB()
      if ((db.revision ?? 0) !== (latest.revision ?? 0)) throw new StoreError("数据已在另一入口更新，本次未覆盖，请重试")
      commitLocked(db, latest)
    })
  }
  function mutateDB(fn: (db: DB) => void): DB {
    return withWriteLock(() => {
      const db = loadDB()
      const revision = db.revision ?? 0
      if (fn.constructor?.name === "AsyncFunction") throw new StoreError("数据库修改回调不能是异步函数")
      const result = fn(db) as any
      if (result && typeof result.then === "function") throw new StoreError("数据库修改回调不能包含异步操作")
      return commitLocked(db, { ...db, revision })
    })
  }

  /** 明确确认后恢复上次有效备份；损坏/中断原文件另存，绝不静默回滚。 */
  function restoreDBBackup(): void {
    withWriteLock(() => {
      if (!files.existsSync(BACKUP)) throw new StoreError("没有可用的最近有效备份")
      const raw = files.readAsStringSync(BACKUP)
      decode(raw)
      const stamp = Date.now()
      let revision = Math.max(stamp, decode(raw).revision ?? 0)
      for (const path of [FILE, JOURNAL]) if (files.existsSync(path)) {
        const broken = files.readAsStringSync(path)
        try { revision = Math.max(revision, decode(broken).revision ?? 0) } catch {}
        files.copyFileSync(path, path + ".recovery-" + stamp)
      }
      const restored = JSON.stringify({ ...decode(raw), revision: revision + 1 }, null, 2)
      files.writeAsStringSync(FILE, restored)
      if (files.readAsStringSync(FILE) !== restored) throw new StoreError("恢复回读校验失败")
      if (files.existsSync(JOURNAL)) files.removeSync(JOURNAL)
    })
  }
  return { loadDB, saveDB, mutateDB, restoreDBBackup }
}
