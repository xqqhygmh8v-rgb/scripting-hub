import { Attachment, Item } from "./types"
import { attachmentPathKey, createAttachmentCleanup, hasLinkedComponent } from "./attachment-cleanup"

const LOCAL_ROOT = FileManager.appGroupDocumentsDirectory + "/Jide/files"
const SHARED_ROOT = LOCAL_ROOT + "/shared"
const LEGACY_IMAGES = FileManager.appGroupDocumentsDirectory + "/Jide/images"
const validDirectoryId = (id: string) => /^[A-Za-z0-9_-]{1,80}$/.test(id)
let idSequence = 0

function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + "-" + (++idSequence).toString(36)
}

export function iCloudReady(): boolean {
  try {
    return FileManager.isiCloudEnabled
  } catch {
    return false
  }
}

/** iCloud Drive 里的归档目录（按条目或共享批次），Files App 里可见 */
export function archiveDirFor(itemId: string): string | null {
  if (!validDirectoryId(itemId) || !iCloudReady()) return null
  try {
    const root = FileManager.iCloudDocumentsDirectory
    const key = attachmentPathKey(root)
    return key && key !== '/' ? root + "/Jide/" + itemId : null
  } catch {
    return null
  }
}

export function localDirFor(itemId: string): string {
  if (!validDirectoryId(itemId)) throw new Error("附件保存失败：目录标识无效")
  return LOCAL_ROOT + "/" + itemId
}

function safeName(name: string): string {
  const cleaned = name.replace(/[/\\:*?"<>|]/g, "_").trim()
  return cleaned.slice(-80) || "file"
}

export function kindOfName(name: string): Attachment["kind"] {
  if (/\.pdf$/i.test(name)) return "pdf"
  if (/\.(jpe?g|png|heic|heif|gif|webp)$/i.test(name)) return "image"
  return "other"
}

/** 当前设备上的可读内容校验，不代表 iCloud 已上传。 */
function matchesData(path: string, data: Data): boolean {
  try {
    if (!FileManager.isFileSync(path)) return false
    const stored = FileManager.readAsDataSync(path)
    if (stored.size !== data.size || data.size <= 0) return false
    const expected = data.toUint8Array(), actual = stored.toUint8Array()
    return !!expected && !!actual && actual.length === expected.length && actual.every((b, i) => b === expected[i])
  } catch {
    return false
  }
}

function writeNewCopy(dir: string, filename: string, data: Data): string {
  const path = dir + "/" + filename
  if (!attachmentPathKey(path) || hasLinkedComponent(FileManager, path)) throw new Error("Unsafe attachment path")
  FileManager.createDirectorySync(dir, true)
  if (hasLinkedComponent(FileManager, path) || FileManager.existsSync(path)) throw new Error("Attachment path occupied or linked")
  FileManager.writeAsDataSync(path, data)
  if (!matchesData(path, data)) throw new Error("Attachment read-back failed")
  return path
}

/** 云盘写入并回读失败时才创建本机工作副本；回读不代表上传完成。 */
export function saveAttachment(
  itemId: string,
  name: string,
  data: Data,
  opts?: { reuseLocal?: string }
): Attachment {
  return storeAttachment(itemId, localDirFor(itemId), name, data, opts?.reuseLocal)
}

function storeAttachment(itemId: string, local: string, name: string, data: Data, reuse?: string): Attachment {
  if (!data.size) throw new Error("附件为空，尚未保存")
  const id = makeId()
  const clean = safeName(name).replace(/[\u0000-\u001f\u007f]/g, "_")
  const att: Attachment = {
    id,
    name: clean,
    kind: kindOfName(clean),
    bytes: data.size ?? 0,
    addedAt: Date.now(),
  }

  const filename = id + "-" + clean
  const dir = archiveDirFor(itemId)
  if(dir){try{att.iCloudPath=writeNewCopy(dir,filename,data);return att}catch{/* 本地兜底 */}}
  const reuseKey = reuse && attachmentPathKey(reuse)
  try {
    att.localPath = reuse && reuseKey && [LOCAL_ROOT, LEGACY_IMAGES].some(root => {
      const key = attachmentPathKey(root)
      return !!key && reuseKey.startsWith(key + "/")
    }) && !hasLinkedComponent(FileManager, reuse) && matchesData(reuse, data)
      ? reuse : writeNewCopy(local, filename, data)
  } catch {
    throw new Error("附件未能保存到本地，尚未提交，请重试")
  }

  return att
}

/** 一批条目共享一份附件；文件目录不从属于任何单条事项。 */
export function attachSharedFile(items: Item[], name: string, data: Data): Attachment | undefined {
  if (!items.length) return undefined
  const batch = "shared-" + makeId()
  const att = storeAttachment(batch, SHARED_ROOT + "/" + batch, name, data)
  for (const item of items) item.attachments = [...(item.attachments ?? []), { ...att }]
  return att
}

export function attachmentData(att: Attachment): Data | null {
  for (const p of [att.localPath, att.iCloudPath]) {
    if (!p) continue
    try {
      if (FileManager.existsSync(p)) return FileManager.readAsDataSync(p)
    } catch {}
  }
  return null
}

/**
 * 生成分享链接。文件刚写进 iCloud 时需要等上传完成，
 * 所以这里轮询；失败返回 null，由界面提示重试。
 */
export async function ensureShareUrl(att: Attachment, tries = 10): Promise<string | null> {
  if (att.shareUrl) return att.shareUrl
  const path = att.iCloudPath
  if (!path || !iCloudReady()) return null
  try {
    const root = attachmentPathKey(FileManager.iCloudDocumentsDirectory + "/Jide")
    const key = attachmentPathKey(path)
    if (!root || !key?.startsWith(root + "/") || hasLinkedComponent(FileManager, path) || !FileManager.isFileSync(path)) return null
  } catch { return null }
  for (let i = 0; i < tries; i++) {
    try {
      const url = FileManager.getShareUrlOfiCloudFile(path)
      if (url) return url
    } catch {
      if (i === tries - 1) console.log("share url failed")
    }
    if (i + 1 < tries) await new Promise<void>(resolve => setTimeout(() => resolve(), 2000))
  }
  return null
}

/** 只允许清理新版共享批次的本地单文件；旧副本、云归档和目录均不删除。 */
function cleanup() {
  return createAttachmentCleanup(FileManager, [SHARED_ROOT], true)
}

/** Explicit removal only, with the complete post-commit reference set. */
export function removeAttachmentFiles(att: Attachment, remainingItems?: readonly Item[]): void {
  cleanup().removeAttachmentFiles(att, remainingItems)
}

/** 删除最后一个引用后才清理新版共享批次的本地单文件。 */
export function deleteItemFiles(item: Item, remainingItems?: readonly Item[]): void {
  cleanup().deleteItemFiles(item, remainingItems)
}

/**
 * 当前 FileManager 没有上传完成/服务端内容校验 API，无法证明有可靠云副本。
 * iCloudPath、exists、下载状态、甚至本机读回成功都不是上传证据。
 * 不调用生成分享链接的 API 探测（有隐私副作用）。未知一律返回 false。
 */
export function itemHasCloudCopy(_att: Attachment): boolean {
  return false
}

/**
 * 附件保留至显式删除：不按年龄、完成状态或云副本状态删本地。
 * 保留签名以兼容现有调用者；不读写文件、不修改 attachments/imagePath。
 * keepDays 仅保留旧调用兼容，不再作为附件删除策略。
 */
export function pruneLocalAttachments(_items: Item[], _keepDays: number, _now = Date.now()): number {
  return 0
}

export function fmtBytes(n: number): string {
  if (!n) return "0 B"
  if (n < 1024) return n + " B"
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB"
  return (n / 1024 / 1024).toFixed(1) + " MB"
}
