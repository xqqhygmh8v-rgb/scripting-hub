import { Path } from "scripting"
import { confirmInstall } from "./actions"
import { localized, t } from "./i18n"
import { canUninstall, compareVersions, localIdentity, localScript, scriptDirectories, scriptScope } from "./installed"
import { checksum, githubJson, githubRawUrl, githubTreeUrl, officialHosts, OFFICIAL_ID } from "./registry"
import { fetchDataSafe, githubInstallUrl, HttpError, METADATA_LIMIT, object, repoPath, repository, sanitizeDisplayText, SizeLimitError, stableId } from "./safe"
import { loadSettings } from "./store"
import type { Entry, JsonObject, LocalScript } from "./types"

const MAX_FILES = 400
const MAX_BYTES = 24 * 1024 * 1024
const META = "script.json"
const manifestKey = (target: string) => stableId("script-hub.manifest", scriptScope(Path.dirname(target)), Path.basename(target))
const legacyKey = (target: string) => stableId("script-hub.manifest", target)
const changed = new Error("Local files changed")
const temporaryPath = () => Path.join(FileManager.temporaryDirectory, "script-hub-" + Date.now() + "-" + Math.random().toString(36).slice(2))
const fallback = new Error("Use native import")
const rateLimited = (error: unknown) => error instanceof HttpError && error.status === 429
const hash = (data: Data) => Crypto.sha256(data).toHexString().toLowerCase()
const fileKey = (path: string) => path.normalize("NFC").toLowerCase()

function safePath(path: unknown): path is string {
  return typeof path === "string" && !!repoPath(path) && path !== "." && !/^[a-z]:|[\u0080-\u009f]/i.test(path)
}

function validateFiles(files: { path: string; size: number }[]) {
  if (files.length > MAX_FILES || !files.some(({ path }) => path === META)) throw fallback
  const seen = new Set<string>()
  let total = 0
  for (const { path, size } of files) {
    if (!safePath(path) || seen.has(fileKey(path)) || !Number.isSafeInteger(size) || size < 0) throw fallback
    seen.add(fileKey(path))
    total += size
    if (total > MAX_BYTES || (path === META && size > METADATA_LIMIT)) throw fallback
  }
  for (const { path } of files) {
    const parts = fileKey(path).split("/")
    while (parts.length > 1) {
      parts.pop()
      if (seen.has(parts.join("/"))) throw fallback
    }
  }
}

async function unpack(data: Data, work: string, stage: string) {
  if (typeof Archive === "undefined" || typeof Archive.openForMode !== "function") throw fallback
  const zip = Path.join(work, "package.zip")
  await FileManager.writeAsData(zip, data)
  let archive: Archive
  try { archive = Archive.openForMode(zip, "read") } catch { throw fallback }
  const entries = archive.entries()
  if (entries.length > MAX_FILES * 2) throw fallback
  const files = []
  for (const item of entries) {
    if (item.type === "directory" && safePath(item.path.replace(/\/$/, ""))) continue
    if (item.type !== "file") throw fallback
    files.push({ path: item.path, size: item.uncompressedSize })
  }
  validateFiles(files)
  await FileManager.unzip(zip, stage)
  return files.map(({ path }) => path)
}

const trees = new Map<string, JsonObject[]>()

async function sourceTree(repo: string, commit: string) {
  const address = `https://api.github.com/repos/${repo}/git/trees/${commit}?recursive=1`
  const cached = trees.get(address)
  if (cached) return cached
  const body = object(await githubJson(address).catch(() => { throw fallback }))
  if (body.truncated || !Array.isArray(body.tree)) throw fallback
  const tree = body.tree.map(object)
  if (trees.size >= 4) trees.delete(trees.keys().next().value!)
  trees.set(address, tree)
  return tree
}

async function listSource(repo: string, commit: string, prefix: string) {
  const files = []
  for (const item of await sourceTree(repo, commit)) {
    if (typeof item.path !== "string" || !item.path.startsWith(prefix)) continue
    const path = item.path.slice(prefix.length)
    if (!safePath(path)) throw fallback
    if (item.type === "tree" && item.mode === "040000") continue
    if (item.type !== "blob" || (item.mode !== "100644" && item.mode !== "100755")) throw fallback
    if (/(^|\/)(\.git|node_modules)\/|(^|\/)(\.DS_Store|\.gitkeep)$/.test(path)) continue
    if (typeof item.size !== "number") throw fallback
    files.push({ path, size: item.size })
  }
  validateFiles(files)
  return files
}

async function sourceFiles(repo: string, commit: string, directory: string, expected: string, stage: string) {
  const prefix = directory === "." ? "" : directory + "/"
  const files = await listSource(repo, commit, prefix)
  const lines: { key: string; line: string }[] = []
  for (let start = 0; start < files.length; start += 4) {
    // Wait for all writers before cleaning up a failed batch.
    const batch = files.slice(start, start + 4)
    const results = await Promise.allSettled(batch.map(async ({ path, size }) => {
      const address = githubRawUrl(repo, commit, prefix + path)
      // Compression makes tiny files larger in transit, so allow some headroom and compare the exact size afterwards.
      const data = await fetchDataSafe(address, { maxBytes: size + 1024, allowUrl: (url) => url.href === address }).catch((error) => {
        if (error instanceof SizeLimitError) throw new Error(t.checksumFailed)
        throw error
      })
      if (data.size !== size) throw new Error(t.checksumFailed)
      const name = path.normalize("NFC")
      lines.push({ key: Data.fromString(name)!.toHexString(), line: `${hash(data)}  ${name}\n` })
      const destination = Path.join(stage, path)
      await FileManager.createDirectory(Path.dirname(destination), true)
      await FileManager.writeAsData(destination, data)
    }))
    if (results.some((result) => result.status === "rejected" && rateLimited(result.reason))) throw fallback
    for (const result of results) if (result.status === "rejected") throw result.reason
  }
  const tree = lines.sort((a, b) => a.key < b.key ? -1 : 1).map(({ line }) => line).join("")
  if (hash(Data.fromString(tree)!) !== expected) throw new Error(t.checksumFailed)
  return files.map(({ path }) => path)
}

async function download(entry: Entry, work: string, stage: string) {
  const repo = repository(entry.repo)
  if (!repo) throw fallback
  const url = githubInstallUrl(entry.packageUrl ?? entry.downloadUrl, repo, "asset")
  const packaged = checksum(entry.packageSha256)
  let mismatched = false
  if (url && packaged) {
    if ((entry.packageSize ?? 0) > MAX_BYTES) throw fallback
    const data = await fetchDataSafe(url.href, {
      maxBytes: MAX_BYTES, timeout: 30, allowUrl: (target) => !target.port && officialHosts.has(target.hostname),
    })
    if (hash(data) === packaged) {
      try { return { url, files: await unpack(data, work, stage), mismatched: false } } catch (error) { if (error !== fallback) throw error }
    } else mismatched = true
  }
  const commit = checksum(entry.commitSha, 40)
  const expected = checksum(entry.sha256)
  if (!commit || !expected || !(entry.path === "." || safePath(entry.path))) {
    if (mismatched) throw new Error(t.checksumFailed)
    throw fallback
  }
  try {
    return {
      url: new URL(githubTreeUrl(repo, commit, entry.path)), mismatched,
      files: await sourceFiles(repo, commit, entry.path, expected, stage),
    }
  } catch (error) {
    // A failed alternate download must never send the rejected package to the native importer.
    if (mismatched) throw new Error(t.checksumFailed)
    throw error
  }
}

async function ensureDownloaded(path: string) {
  if (FileManager.isFileStoredIniCloud(path) && !FileManager.isiCloudFileDownloaded(path)) {
    if (!await FileManager.downloadFileFromiCloud(path).catch(() => false) || !FileManager.isiCloudFileDownloaded(path)) throw changed
  }
}

function findTarget(name: string, local?: LocalScript) {
  if (!local) {
    const target = Path.join(FileManager.scriptsDirectory, name)
    for (const directory of scriptDirectories()) {
      if (FileManager.isLinkSync(directory)) throw changed
      const path = Path.join(directory, name)
      if (FileManager.existsSync(path) || FileManager.isLinkSync(path)) throw changed
    }
    return target
  }
  if (!safePath(local.name) || local.name.includes("/")) throw changed
  for (const directory of scriptDirectories()) {
    if (local.directory && local.directory !== directory) continue
    if (FileManager.isLinkSync(directory)) throw changed
    const target = Path.join(directory, local.name)
    if (Path.dirname(target) !== directory || FileManager.isLinkSync(target)) throw changed
    const path = Path.join(target, META)
    if (FileManager.isLinkSync(path)) throw changed
    if (!FileManager.existsSync(path)) continue
    if (!FileManager.isDirectorySync(target)) throw changed
    return target
  }
  throw changed
}

function permissions(meta: JsonObject) {
  if (meta.permissions == null) return []
  if (!Array.isArray(meta.permissions) || meta.permissions.some((key) => typeof key !== "string" || sanitizeDisplayText(key) !== key)) throw fallback
  return (meta.permissions as string[]).filter(Boolean)
}

class RestoreError extends Error {}

type Manifest = { canonicalId: string; version?: string; identity?: string; files: Record<string, string> }
type Change = { file: string; before?: string; after?: string }
type Interrupted = { key: string; name: string; canonicalId: string; version?: string; backup: string; owner?: string; updatedAt?: number }
const INTERRUPTED = "script-hub.unfinished"
const ACTIVE_LEASE_MS = 120_000
const interrupted = () => Storage.get<Interrupted[]>(INTERRUPTED) ?? []
const lockDirectory = (key: string) => Path.join(FileManager.documentsDirectory, ".script-hub-lock-" + hash(Data.fromString(key)!).slice(0, 16))
const isActiveTransaction = (item?: Interrupted) => !!item?.updatedAt && Date.now() - item.updatedAt < ACTIVE_LEASE_MS

async function acquireTargetLock(key: string, owner: string): Promise<(() => Promise<void>) | undefined> {
  const dir = lockDirectory(key)
  const metaPath = Path.join(dir, "owner.json")
  const tryCreate = async () => {
    await FileManager.createDirectory(dir, false)
    await FileManager.writeAsString(metaPath, JSON.stringify({ owner, updatedAt: Date.now() }))
  }
  try {
    await tryCreate()
  } catch {
    // Only reclaim an abandoned or explicitly released lock; never interrupt an active instance.
    try {
      const info = object(JSON.parse(await FileManager.readAsString(metaPath)))
      if (typeof info.updatedAt === "number" && info.updatedAt > 0 && Date.now() - info.updatedAt < ACTIVE_LEASE_MS) return undefined
    } catch {
      // Lock directory exists without readable owner yet (another instance is mid-acquire).
      return undefined
    }
    try {
      const stale = dir + "-stale-" + owner
      await FileManager.rename(dir, stale)
      await clean(stale)
      await tryCreate()
    } catch {
      return undefined
    }
  }
  return async () => {
    try {
      const info = object(JSON.parse(await FileManager.readAsString(metaPath)))
      if (info.owner !== owner) return
    } catch {}
    // Expire the lease before removing so a failed directory removal never leaves a 2-minute lock.
    try { await FileManager.writeAsString(metaPath, JSON.stringify({ owner, updatedAt: 0 })) } catch {}
    await clean(dir)
  }
}

// Keep notification state separate. The other entry point may still be
// writing, so acknowledging a notice must never clear the transaction marker.
const NOTICES = "script-hub.update-notices"
type NoticeState = Record<string, "shown" | "dismissed">

function markNotices(backups: string[], state: "shown" | "dismissed") {
  const previous = Storage.get<NoticeState>(NOTICES) ?? {}
  const next: NoticeState = {}
  for (const { backup } of interrupted()) {
    if (backups.includes(backup)) next[backup] = state
    else if (previous[backup]) next[backup] = previous[backup]
  }
  return Storage.set(NOTICES, next)
}

export function unfinishedNotices(startup = false) {
  const pending = interrupted()
  if (!pending.length) return []
  const states = Storage.get<NoticeState>(NOTICES) ?? {}
  const notices = pending.filter(({ backup }) => startup ? !states[backup] : states[backup] !== "dismissed")
    .map(({ name, backup }) => {
      const path = Path.join(FileManager.documentsDirectory, backup)
      return { backup, message: t.unfinished(sanitizeDisplayText(name), FileManager.existsSync(path) ? path : "") }
    })
  if (startup && notices.length) markNotices(notices.map((notice) => notice.backup), "shown")
  return notices
}

export const dismissNotice = (backup: string) => markNotices([backup], "dismissed")

function finishUpdate(key: string, backup: string) {
  const pending = interrupted()
  const rest = pending.filter((item) => item.key !== key || item.backup !== backup)
  if (rest.length !== pending.length && !Storage.set(INTERRUPTED, rest)) throw new Error(t.settingsError)
}

const fingerprint = async (path: string) => hash(await FileManager.readAsData(path)).slice(0, 16)

function writtenFiles(target: string, canonicalId: string, local: LocalScript) {
  const manifest = Storage.get<Manifest>(manifestKey(target)) ?? Storage.get<Manifest>(legacyKey(target))
  if (!local.version || manifest?.canonicalId !== canonicalId || manifest.version !== local.version ||
      (manifest.identity && manifest.identity !== localIdentity(local))) return
  return new Map(Object.entries(manifest.files).filter(([path]) => safePath(path)).map(([path, value]) => [fileKey(path), { path, value }]))
}

// Check links before any read, including reads used only for the confirmation dialog.
async function inspect(target: string, file: string) {
  let path = target
  const destination = Path.join(target, file)
  if (FileManager.isLinkSync(Path.dirname(target)) || FileManager.isLinkSync(target) || !FileManager.isDirectorySync(target)) throw changed
  for (const part of file.split("/")) {
    path = Path.join(path, part)
    if (FileManager.isLinkSync(path)) throw changed
    if (!FileManager.existsSync(path)) return undefined
    if (path !== destination && !FileManager.isDirectorySync(path)) throw changed
  }
  await ensureDownloaded(path)
  if (!FileManager.isFileSync(path)) throw changed
  return fingerprint(path)
}

async function planUpdate(target: string, stage: string, files: string[], written: ReturnType<typeof writtenFiles>) {
  const retained = new Set(files.map(fileKey))
  const removed = [...(written?.values() ?? [])].filter(({ path }) => !retained.has(fileKey(path))).map(({ path }) => path)
  const changes: Change[] = []
  const edited: string[] = []
  const fingerprints: Record<string, string> = Object.create(null)
  for (const file of [...files.filter((path) => path !== META), ...removed, META]) {
    const key = fileKey(file)
    const before = await inspect(target, file)
    const after = retained.has(key) ? await fingerprint(Path.join(stage, file)) : undefined
    const original = written?.get(key)?.value
    if (file === META && !before) throw changed
    // Do not claim an identical pre-existing personal file for future deletion.
    if (after && (before !== after || original || file === META)) fingerprints[file] = after
    if (before === after) continue
    if (file !== META && before && before !== original) edited.push(file)
    changes.push({ file, before, after })
  }
  return { changes, edited, fingerprints }
}

async function restore(target: string, backup: string, touched: Change[], created: string[]) {
  let failed = false
  for (const { file, before, after } of touched.reverse()) {
    try {
      const now = await inspect(target, file)
      if (now === before) continue
      // Never undo a concurrent save by the script, the editor or iCloud.
      if (now !== after) { failed = true; continue }
      const path = Path.join(target, file)
      if (before) {
        const data = await FileManager.readAsData(Path.join(backup, file))
        if (hash(data).slice(0, 16) !== before || await inspect(target, file) !== after) throw changed
        await FileManager.writeAsData(path, data)
      } else await FileManager.remove(path)
    } catch { failed = true }
  }
  for (const path of created.reverse()) {
    try {
      if (!FileManager.isLinkSync(path) && !(await FileManager.readDirectory(path)).length) await FileManager.remove(path)
    } catch { failed = true }
  }
  if (failed) throw new RestoreError(backup)
}

async function applyUpdate(
  target: string,
  stage: string,
  backup: string,
  changes: Change[],
  next: Manifest,
  owner: string,
  previous?: Interrupted,
) {
  const key = manifestKey(target)
  const marker: Interrupted = {
    key, name: Path.basename(target), canonicalId: next.canonicalId, version: next.version,
    backup: Path.basename(backup), owner, updatedAt: Date.now(),
  }
  const touched: Change[] = []
  const created: string[] = []
  await FileManager.createDirectory(backup, false)
  for (const { file, before } of changes) {
    if (await inspect(target, file) !== before) throw changed
    if (!before) continue
    const copy = Path.join(backup, file)
    await FileManager.createDirectory(Path.dirname(copy), true)
    await FileManager.copyFile(Path.join(target, file), copy)
    if (await fingerprint(copy) !== before) throw changed
  }
  const pending = interrupted()
  const currentMarker = pending.find((item) => item.key === key)
  if (currentMarker?.backup !== previous?.backup || isActiveTransaction(currentMarker)) throw changed
  if (!loadSettings().fileAccessEnabled) throw changed
  if (!Storage.set(INTERRUPTED, [...pending.filter((item) => item.key !== key), marker])) throw new Error(t.settingsError)
  const ownsTransaction = () => interrupted().some((item) => item.backup === marker.backup && item.owner === owner)
  try {
    for (const change of changes) {
      const { file, before, after } = change
      const path = Path.join(target, file)
      const data = after ? await FileManager.readAsData(Path.join(stage, file)) : undefined
      if (data && hash(data).slice(0, 16) !== after) throw changed
      if (await inspect(target, file) !== before || !ownsTransaction()) throw changed
      if (data) {
        let parent = target
        for (const part of file.split("/").slice(0, -1)) {
          parent = Path.join(parent, part)
          if (!FileManager.existsSync(parent)) {
            await FileManager.createDirectory(parent, false)
            created.push(parent)
          }
        }
        if (!before && (FileManager.existsSync(path) || FileManager.isLinkSync(path))) throw changed
        touched.push(change)
        await FileManager.writeAsData(path, data)
      } else {
        touched.push(change)
        await FileManager.remove(path)
      }
    }
    if (!ownsTransaction()) throw changed
    if (!Storage.set(key, next)) throw new Error(t.settingsError)
  } catch (error) {
    // Never roll back files if another instance has already taken over or cleared ownership.
    if (!ownsTransaction()) throw new RestoreError(backup)
    await restore(target, backup, touched, created)
    const outstanding = interrupted()
    if (!outstanding.some((item) => item.backup === marker.backup && item.owner === owner)) throw new RestoreError(backup)
    const remaining = outstanding.filter((item) => item.backup !== marker.backup)
    if (previous && remaining.length !== outstanding.length) remaining.push(previous)
    if (!Storage.set(INTERRUPTED, remaining)) throw new RestoreError(backup)
    throw error
  }
}

async function clean(path: string) {
  try {
    if (FileManager.existsSync(path)) await FileManager.remove(path)
  } catch {
    // A cleanup failure must not change a completed installation into a failed one.
  }
}

async function preserveLocalMetadata(staged: string, meta: JsonObject, old: JsonObject) {
  const resource = object(old.remoteResource)
  const shipped = object(meta.remoteResource)
  const sameResource = Object.keys(resource).length === Object.keys(shipped).length &&
    Object.keys(resource).every((key) => resource[key] === shipped[key])
  const keepResource = typeof resource.url === "string" && resource.url && !sameResource
  const keepName = old.name !== meta.name
  if (!keepResource && !keepName) return
  if (keepResource) meta.remoteResource = old.remoteResource
  if (keepName) meta.name = old.name
  await FileManager.writeAsString(staged, JSON.stringify(meta, null, 2))
}

type DirectResult = LocalScript | "fallback" | "cancelled" | "downloadFailed" | "writeFailed"
export type DirectStage = "downloading" | "confirming" | "writing"
export type DirectHooks = ((stage: DirectStage) => void) | {
  onStage?: (stage: DirectStage) => void
  onBookkeepingError?: () => void
}

export async function installDirect(
  entry: Entry,
  local?: LocalScript,
  strong = false,
  hooks?: DirectHooks,
): Promise<DirectResult> {
  if (entry.sourceId !== OFFICIAL_ID || (!checksum(entry.packageSha256) && !checksum(entry.sha256))) return "fallback"
  if (typeof FileManager.isLinkSync !== "function" || typeof Crypto === "undefined") return "fallback"
  const onStage = typeof hooks === "function" ? hooks : hooks?.onStage
  const onBookkeepingError = typeof hooks === "object" ? hooks.onBookkeepingError : undefined
  const work = temporaryPath()
  const owner = Path.basename(work)
  const backup = Path.join(FileManager.documentsDirectory, owner + "-backup")
  let releaseLock: (() => Promise<void>) | undefined
  let keepBackup = false
  let rejectedPackage = false
  let failure: "downloadFailed" | "writeFailed" = "downloadFailed"
  try {
    onStage?.("downloading")
    const stage = Path.join(work, "stage")
    await FileManager.createDirectory(stage, true)
    const { url, files, mismatched } = await download(entry, work, stage)
    rejectedPackage = mismatched
    const staged = Path.join(stage, META)
    const meta = object(JSON.parse(await FileManager.readAsString(staged)))
    if (!safePath(meta.name) || meta.name.includes("/") || !meta.name.trim()) throw fallback
    const shippedName = meta.name
    const name = local?.name ?? shippedName
    const installed = localScript(name, meta)
    const versions = compareVersions(installed.version, entry.version, entry.versionSource)
    if (entry.version && entry.versionSource !== "fallback") {
      if (installed.versionStatus !== "available" || (versions.comparable ? versions.order !== 0 : installed.version !== entry.version)) {
        throw new Error(t.versionMismatch)
      }
    } else if (versions.comparable ? versions.order !== 0 : local && installed.version !== entry.version) {
      throw new Error(t.versionMismatch)
    }
    const target = findTarget(shippedName, local)
    const path = Path.join(target, META)
    if (local) await ensureDownloaded(path)
    const original = local ? await FileManager.readAsString(path) : undefined
    const old = original === undefined ? {} : object(JSON.parse(original))
    const directory = Path.dirname(target)
    // The installed copy can have a user-chosen name. Check it against the
    // scanned copy, and the downloaded metadata against the selected entry.
    if (local && (!safePath(old.name) || old.name.includes("/") || !old.name.trim() ||
        (old.name !== shippedName && entry.name !== sanitizeDisplayText(shippedName)) || old.version !== local.version ||
        localIdentity({ ...localScript(name, old), directory }) !== localIdentity({ ...local, directory }))) throw changed
    const declared = permissions(meta)
    const before = new Set(permissions(old))
    const added = local ? declared.filter((key) => !before.has(key)) : []
    if (local) await preserveLocalMetadata(staged, meta, old)
    const result = { ...localScript(name, meta), directory }
    const written = local && writtenFiles(target, entry.canonicalId, { ...local, directory })
    const plan = local ? await planUpdate(target, stage, files, written) : undefined
    const key = manifestKey(target)
    const previous = interrupted().find((item) => item.key === key)
    if (previous && (previous.canonicalId !== entry.canonicalId || isActiveTransaction(previous))) throw changed
    if (!local || !written || strong || added.length || plan?.edited.length || previous) {
      onStage?.("confirming")
      const confirmed = await confirmInstall({ ...entry, name: shippedName, permissions: declared, permissionsAdded: added },
        url, { update: !!local, strong, edited: plan?.edited, local, untracked: !!local && !written })
      if (!confirmed) return "cancelled"
    }
    onStage?.("writing")
    failure = "writeFailed"
    releaseLock = await acquireTargetLock(key, owner)
    if (!releaseLock) throw changed
    if (!loadSettings().fileAccessEnabled || findTarget(shippedName, local) !== target) throw changed
    if (local && await FileManager.readAsString(path) !== original) throw changed
    let nextFiles: Record<string, string> | undefined
    const next = { canonicalId: entry.canonicalId, version: installed.version, identity: localIdentity(result) }
    if (plan) {
      await applyUpdate(target, stage, backup, plan.changes, { ...next, files: plan.fingerprints }, owner, previous)
    } else {
      // Publish a complete new directory, never a collection of partially installed files.
      const fingerprints: Record<string, string> = Object.create(null)
      for (const file of files) fingerprints[file] = await fingerprint(Path.join(stage, file))
      if (!loadSettings().fileAccessEnabled || findTarget(shippedName) !== target) throw changed
      await FileManager.rename(stage, target)
      nextFiles = fingerprints
    }
    // The directory is committed. A bookkeeping error must never launch a second install.
    try {
      if (nextFiles && !Storage.set(key, { ...next, files: nextFiles })) throw new Error(t.settingsError)
      if (plan) finishUpdate(key, Path.basename(backup))
      else if (previous) finishUpdate(key, previous.backup)
      Storage.remove(legacyKey(target))
    } catch {
      keepBackup = !!plan
      if (onBookkeepingError) onBookkeepingError()
      else void Dialog.alert({ message: t.settingsError, buttonLabel: t.ok })
    }
    return result
  } catch (error) {
    if (!rejectedPackage && (error === fallback || error instanceof SizeLimitError || rateLimited(error))) return "fallback"
    keepBackup = error instanceof RestoreError
    const mismatch = error instanceof Error && [t.checksumFailed, t.versionMismatch].includes(error.message) ? error.message : undefined
    if (keepBackup || error === changed || mismatch || rejectedPackage) {
      const message = keepBackup ? t.restoreFailed(backup) : error === changed ? t.localChanged : t.checkAgain
      await Dialog.alert({ title: keepBackup || error === changed ? t.writeFailed : mismatch ?? t.checksumFailed, message, buttonLabel: t.ok })
      return "cancelled"
    }
    // The importer shows this reason together with the actual destination and permissions.
    return failure
  } finally {
    await releaseLock?.()
    await clean(work)
    if (!keepBackup) await clean(backup)
  }
}

function checkedTarget(local: LocalScript) {
  if (!canUninstall(local) || !loadSettings().fileAccessEnabled) throw fallback
  return findTarget(local.name, local)
}

type UninstallHooks = (() => Promise<void> | void) | {
  onConfirming?: () => Promise<void> | void
  onRemoving?: () => Promise<void> | void
  onBeforeAlert?: () => Promise<void> | void
  onCleanupFailed?: () => void
}

export async function uninstallLocal(local: LocalScript, hasSource: boolean, hooks?: UninstallHooks) {
  const onConfirming = typeof hooks === "object" ? hooks.onConfirming : undefined
  const onRemoving = typeof hooks === "function" ? hooks : hooks?.onRemoving
  const onBeforeAlert = typeof hooks === "object" ? (hooks.onBeforeAlert ?? hooks.onConfirming) : undefined
  const onCleanupFailed = typeof hooks === "object" ? hooks.onCleanupFailed : undefined
  let releaseLock: (() => Promise<void>) | undefined
  try {
    const target = checkedTarget(local)
    const key = manifestKey(target)
    const path = Path.join(target, META)
    await ensureDownloaded(path)
    if (!FileManager.isFileSync(path)) throw fallback
    const original = await FileManager.readAsString(path)
    const meta = object(JSON.parse(original))
    const script = localScript(local.name, meta)
    if (!script.displayName || (local.displayName && localIdentity(local) !== localIdentity({ ...script, directory: local.directory })) ||
        (local.version && local.version !== script.version)) throw fallback
    const display = localized(script.localizedNames, script.displayName)
    const folder = sanitizeDisplayText(local.name, 255)
    const name = display === folder ? display : `${display} (${folder})`
    const inCloud = FileManager.isFileStoredIniCloud(target) || FileManager.isFileStoredIniCloud(path)
    const pending = interrupted().find((item) => item.key === key)
    if (isActiveTransaction(pending)) throw changed
    // Clear any checking HUD and allow it to dismiss before presenting the native action sheet.
    await onConfirming?.()
    const choice = await Dialog.actionSheet({
      title: `${t.uninstallTitle(name)}${script.version ? ` · ${script.version}` : ""}`,
      message: [pending && t.unfinished(name, Path.join(FileManager.documentsDirectory, pending.backup)), t.deleteFolder, inCloud && t.deleteCloud, !hasSource && t.noReinstall, t.removeWidgets].filter(Boolean).join("\n"),
      actions: [{ label: t.uninstall, destructive: true }], cancelButton: true,
    })
    if (choice !== 0) return
    await onRemoving?.()
    releaseLock = await acquireTargetLock(key, Path.basename(temporaryPath()))
    if (!releaseLock) throw changed
    if (checkedTarget(local) !== target || FileManager.readAsStringSync(path) !== original ||
        interrupted().find((item) => item.key === key)?.backup !== pending?.backup) throw changed
    // Moving out is the uninstall. Recursive deletion can fail after deleting some files.
    const temporary = Path.join(FileManager.documentsDirectory, Path.basename(temporaryPath()) + "-removed")
    await FileManager.rename(target, temporary)
    try {
      await FileManager.remove(temporary)
    } catch {
      onCleanupFailed?.()
      await onBeforeAlert?.()
      await Dialog.alert({ message: t.uninstallCleanupFailed(temporary), buttonLabel: t.ok })
    }
    try {
      if (pending) finishUpdate(pending.key, pending.backup)
      Storage.remove(key)
      Storage.remove(legacyKey(target))
    } catch {}
    return script
  } catch {
    await onBeforeAlert?.()
    await Dialog.alert({ message: t.uninstallFailed, buttonLabel: t.ok })
  } finally {
    await releaseLock?.()
  }
}
