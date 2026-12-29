import { Attachment, Item } from './types'

export type CleanupFiles = {
  isLinkSync(path: string): boolean
  isFileSync(path: string): boolean
  removeSync(path: string): void
}

/** Only lexical absolute paths. Reject traversal rather than resolve it through possible links. */
export function attachmentPathKey(path: string): string | null {
  if (typeof path !== 'string' || !path.startsWith('/') || path.includes('\0') || path.includes('\\')) return null
  const parts = path.split('/').filter(p => p && p !== '.')
  if (parts.includes('..')) return null
  // iOS exposes the same container through /var and /private/var.
  return ('/' + parts.join('/')).replace(/^\/private\/var\//, '/var/')
}
// Case/Unicode aliases can name the same file on iOS. Overprotect on case-sensitive volumes.
const referenceKey = (path: string) => path.normalize('NFC').toLowerCase()

export function hasLinkedComponent(files: Pick<CleanupFiles, 'isLinkSync'>, path: string): boolean {
  let prefix = ''
  for (const part of path.split('/').filter(Boolean)) {
    prefix += '/' + part
    if (prefix === '/var' || prefix === '/private' || prefix === '/private/var') continue
    if (files.isLinkSync(prefix)) return true
  }
  return false
}

function pathsOf(item: Item): (string | undefined)[] {
  return [item.imagePath, ...(item.attachments ?? []).flatMap(a => [a.localPath, a.iCloudPath])]
}

export function createAttachmentCleanup(files: CleanupFiles, roots: readonly string[], localOnly = false) {
  const managed = roots.map(attachmentPathKey).filter((p): p is string => !!p && p !== '/')
  function remove(paths: (string | undefined)[], remaining?: readonly Item[]) {
    if (!remaining) return // Missing full reference context is never permission to delete.
    const protectedPaths = new Set<string>()
    for (const item of remaining) {
      if (item.attachments != null && (!Array.isArray(item.attachments) || item.attachments.some(a => !a))) return
      for (const path of pathsOf(item)) {
        if (path == null || path === '') continue
        if (typeof path !== 'string') return
        // Normalize .. for reference protection only; never use this result as a delete target.
        const parts: string[] = []
        for (const part of path.split('/')) { if (part === '..') parts.pop(); else if (part && part !== '.') parts.push(part) }
        const normalized = attachmentPathKey('/' + parts.join('/'))
        if (normalized) protectedPaths.add(referenceKey(normalized))
      }
    }
    const seen = new Set<string>()
    for (const path of paths) {
      if (typeof path !== 'string' || !path) continue
      const normalized = attachmentPathKey(path)
      if (!normalized || !managed.some(root => normalized.startsWith(root + '/'))) continue
      const ref = referenceKey(normalized)
      if (protectedPaths.has(ref) || seen.has(normalized)) continue
      seen.add(normalized)
      try {
        // Never recurse or follow links; check the original /var or /private/var spelling.
        if (!hasLinkedComponent(files, path) && files.isFileSync(path)) files.removeSync(path)
      } catch { console.log('removeAttachment failed; file retained if still present') }
    }
  }
  return {
    removeAttachmentFiles(att: Attachment, remaining?: readonly Item[]) {
      remove(localOnly ? [att.localPath] : [att.localPath, att.iCloudPath], remaining)
    },
    deleteItemFiles(item: Item, remaining?: readonly Item[]) {
      if (item.attachments != null && (!Array.isArray(item.attachments) || item.attachments.some(a => !a))) return
      const cloudPaths = new Set((item.attachments ?? []).map(a => attachmentPathKey(a.iCloudPath ?? '')).filter(Boolean).map(p => referenceKey(p!)))
      const localPaths = [item.imagePath, ...(item.attachments ?? []).map(a => a.localPath)]
      remove(localOnly ? localPaths.filter(p => typeof p === 'string' && !cloudPaths.has(referenceKey(attachmentPathKey(p) ?? ''))) : pathsOf(item), remaining)
    },
  }
}
