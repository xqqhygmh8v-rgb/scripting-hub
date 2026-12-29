/** One queue per invocation, one shared symlink across invocations. No TTL:
 * suspended native saves may still complete. Never unlink a different owner. */
export function createSyncLease(dir: string, files: Pick<typeof FileManager,
  'createDirectorySync' | 'createLinkSync' | 'destinationOfSymbolicLink' | 'removeSync' | 'isLinkSync'>) {
  const path = dir + '/content-sync-lock'
  let tail: Promise<void> = Promise.resolve(), closing = false
  async function acquire<T>(work: () => Promise<T>): Promise<T> {
    if (closing) throw Error('页面正在关闭，未开始本次同步')
    const owner = path + '-' + Date.now() + '-' + Math.random().toString(36).slice(2)
    files.createDirectorySync(dir, true)
    try { files.createLinkSync(path, owner) }
    catch (e) {
      if (files.isLinkSync(path)) throw new SyncLeaseBusy('另一入口正在同步，或上次同步意外中断；未抢占锁')
      throw Error('无法取得同步锁，未修改系统内容：' + String(e))
    }
    try { return await work() }
    finally {
      // Do not report success if cleanup failed. Work may already have committed.
      if (files.destinationOfSymbolicLink(path) !== owner) throw Error('同步锁归属已变，未移除；请先核对同步结果')
      try { files.removeSync(path) } catch (e) { throw Error('同步锁释放失败，请先核对同步结果：' + String(e)) }
    }
  }
  return {
    run<T>(work: () => Promise<T>): Promise<T> {
      if (closing) return Promise.reject(Error('页面正在关闭，未开始本次同步'))
      const task = tail.then(() => acquire(work))
      tail = task.then(() => {}, () => {})
      return task
    },
    // Stop queued/new work. Never unlock an active native operation to expedite exit.
    close(): Promise<void> { closing = true; return tail },
    isClosing: () => closing,
  }
}
export class SyncLeaseBusy extends Error {}
