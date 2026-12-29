import type { DB, Item } from './types'

export interface RecordingResult { items: Item[]; warnings: string[] }
export interface RecordingDependencies {
  commit(items: Item[]): DB
  cleanupNotifications(db: DB): Promise<void>
  synchronize(item: Item, warnings: string[]): Promise<void>
  readItem(id: string): Item | undefined
  refreshWidget(): void
}
const message = (e: unknown) => e instanceof Error ? e.message : String(e)
/** Commit is the sole failure boundary. All later failures mean recorded-with-warning.
 * External dependencies are injected; tests and every production entry run this algorithm.
 */
export async function recordItems(items: Item[], deps: RecordingDependencies,
  onCommitted?: (items: Item[]) => void): Promise<RecordingResult> {
  if (!items.length) throw new Error('没有可记录的事项')
  if (new Set(items.map(i => i.id)).size !== items.length) throw new Error('录入事项身份重复，尚未保存')
  const db = deps.commit(items)
  const warnings: string[] = []
  try { onCommitted?.(items) } catch (e) { warnings.push('内容已保存，界面更新：' + message(e)) }
  try { await deps.cleanupNotifications(db) } catch (e) { warnings.push('旧通知清理：' + message(e)) }
  const recorded: Item[] = []
  for (const item of items) {
    try { await deps.synchronize(item, warnings) }
    catch (e) { warnings.push(`「${item.title}」系统同步：` + message(e)) }
    try { recorded.push(deps.readItem(item.id) ?? item) }
    catch (e) { recorded.push(item); warnings.push(`「${item.title}」已保存，同步结果读取：` + message(e)) }
  }
  try { deps.refreshWidget() } catch (e) { warnings.push('小组件刷新：' + message(e)) }
  return { items: recorded, warnings }
}
