import { Path, Script } from "scripting"
import { cleanUrl, githubLocation, object, readAuthor, readLocalized, sanitizeDisplayText } from "./safe"
import type { Author, Entry, JsonObject, LocalScript, Match } from "./types"

export const currentHubName = () => Script.name || "Script Hub"

function parseVersion(value?: string) {
  if (!value || value.length > 80) return
  const match = /^v?(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?(?:-([\da-z-]+(?:\.[\da-z-]+)*))?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i.exec(value.trim())
  if (!match) return
  const pre = match[4]?.split(".") ?? []
  if (pre.some((part) => /^0\d+$/.test(part))) return
  return { core: [match[1], match[2] ?? "0", match[3] ?? "0"], pre }
}

const order = (a: string, b: string) => a === b ? 0 : a < b ? -1 : 1
const numericOrder = (a: string, b: string) => Math.sign(a.length - b.length) || order(a, b)

export function compareVersions(local?: string, remote?: string, versionSource?: string): { comparable: boolean; order?: number } {
  const a = parseVersion(local)
  const b = parseVersion(remote)
  if (!a || !b || versionSource === "fallback" || (b.core.every((part) => part === "0") && !b.pre.length)) return { comparable: false }
  for (let i = 0; i < a.core.length; i++) {
    const difference = numericOrder(a.core[i], b.core[i])
    if (difference) return { comparable: true, order: difference }
  }
  if (!a.pre.length || !b.pre.length) return { comparable: true, order: Math.sign(b.pre.length - a.pre.length) }
  for (let i = 0; i < Math.min(a.pre.length, b.pre.length); i++) {
    const left = a.pre[i]
    const right = b.pre[i]
    const leftNumber = /^\d+$/.test(left)
    const rightNumber = /^\d+$/.test(right)
    const difference = leftNumber && rightNumber ? numericOrder(left, right)
      : leftNumber !== rightNumber ? leftNumber ? -1 : 1
      : order(left, right)
    if (difference) return { comparable: true, order: difference }
  }
  return { comparable: true, order: Math.sign(a.pre.length - b.pre.length) }
}

export function sameAuthor(a: Author, b: Author): boolean {
  if (a.github && b.github) return a.github.toLowerCase() === b.github.toLowerCase()
  return !!a.name && !!b.name && a.name.toLocaleLowerCase() === b.name.toLocaleLowerCase()
}

function localLocation(local: LocalScript) {
  const url = cleanUrl(local.remoteUrl)
  return url ? githubLocation(url) : undefined
}

export function hasExactOrigin(local: LocalScript, remote: Entry): boolean {
  const location = localLocation(local)
  if (!location || !remote.githubVerified || !remote.repo || location.repo.toLowerCase() !== remote.repo.toLowerCase()) return false
  if (location.kind === "asset" && location.asset) {
    return [remote.packageUrl, remote.downloadUrl].some((value) => {
      const url = cleanUrl(value)
      const asset = url && githubLocation(url)
      return asset?.repo.toLowerCase() === location.repo.toLowerCase() && (asset.asset ?? asset.path?.split("/").at(-1)) === location.asset
    })
  }
  if (location.kind === "root") return remote.path === "."
  return (location.kind === "tree" || location.kind === "raw") && location.path === remote.path
}

const namesOf = (names: { name: string; localizedNames: LocalScript["localizedNames"] }) =>
  [names.name, names.localizedNames.en, names.localizedNames.zh].filter((name): name is string => !!name).map((name) => name.toLocaleLowerCase())

function directoryMatches(local: LocalScript, entry: Entry): boolean {
  const dirname = entry.path === "." ? undefined : entry.path?.split("/").at(-1)
  if (!dirname) return false
  try { return dirname === local.name || decodeURIComponent(dirname) === local.name } catch { return false }
}

function matched(local: LocalScript, entry: Entry, confidence: "exact" | "strong"): Match {
  if (local.versionStatus !== "available" || !local.version) return { local, entry, confidence, status: "versionUnknown" }
  const result = compareVersions(local.version, entry.version, entry.versionSource)
  const status = !result.comparable ? "uncomparable" : result.order === -1 ? "updateAvailable" : "upToDate"
  return { local, entry, confidence, status }
}

export function matchInstalled(local: LocalScript, entries: Entry[], bindings: Record<string, string>): Match {
  const boundId = Object.hasOwn(bindings, local.name) ? bindings[local.name] : undefined
  const bound = boundId && entries.find((entry) => entry.canonicalId === boundId)
  if (bound) return matched(local, bound, "exact")

  const exact = entries.filter((entry) => hasExactOrigin(local, entry))
  if (exact.length === 1) return matched(local, exact[0], "exact")

  const names = new Set([...namesOf(local), ...(local.displayName ? [local.displayName.toLocaleLowerCase()] : [])])
  const candidates = entries.filter((entry) => directoryMatches(local, entry) || namesOf(entry).some((name) => names.has(name)))
  const location = localLocation(local)
  if (!exact.length && candidates.length === 1) {
    const entry = candidates[0]
    const sameRepo = !location || !!entry.repo && location.repo.toLowerCase() === entry.repo.toLowerCase()
    if (entry.githubVerified && sameRepo && directoryMatches(local, entry) && sameAuthor(local.author, entry.author)) {
      return matched(local, entry, "strong")
    }
  }
  const weak = [...new Set([...exact, ...candidates])]
  return weak.length ? { local, confidence: "weak", candidates: weak } : { local, confidence: "none" }
}

const safeName = (value: string) => value !== "." && value !== ".." && !!value && !/[\/\\\u0000-\u001f\u007f]/.test(value)

const LOCAL_READ_TIMEOUT = 10_000

function withLocalReadTimeout<T>(read: (checkDeadline: () => void) => Promise<T>): Promise<T> {
  const error = new Error("Local script read timed out")
  let expired = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      expired = true
      reject(error)
    }, LOCAL_READ_TIMEOUT)
  })
  return Promise.race([read(() => { if (expired) throw error }), timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer)
  })
}

function localScript(name: string, value?: JsonObject, emptyStatus: LocalScript["versionStatus"] = "unreadable"): LocalScript {
  const version = sanitizeDisplayText(value?.version, 80) || undefined
  return {
    name, version,
    versionStatus: version ? "available" : emptyStatus,
    displayName: sanitizeDisplayText(value?.name) || undefined,
    localizedNames: readLocalized(value?.localizedNames),
    author: readAuthor(value?.author),
    remoteUrl: cleanUrl(object(value?.remoteResource).url)?.href,
  }
}

function scriptDirectories(): string[] {
  const directories = [FileManager.scriptsDirectory]
  if (FileManager.isiCloudEnabled) directories.push(Path.join(FileManager.iCloudDocumentsDirectory, "scripts"))
  directories.push(Path.join(FileManager.documentsDirectory, "scripts"))
  return [...new Set(directories.filter(Boolean).map((path) => Path.join(path)))]
}

async function readScript(directory: string, name: string): Promise<LocalScript | undefined> {
  const metaPath = Path.join(directory, name, "script.json")
  try {
    if (!FileManager.existsSync(metaPath)) return
    if (FileManager.isFileStoredIniCloud(metaPath) && !FileManager.isiCloudFileDownloaded(metaPath)) {
      return localScript(name, undefined, "icloudNotDownloaded")
    }
    const meta = object(JSON.parse(await FileManager.readAsString(metaPath)))
    return localScript(name, meta)
  } catch {
    return localScript(name)
  }
}

async function readSingleInstalled(name: string, checkDeadline: () => void): Promise<LocalScript | undefined> {
  if (!safeName(name)) return
  for (const directory of scriptDirectories()) {
    checkDeadline()
    const result = await readScript(directory, name)
    if (result) return result
  }
}

export function refreshSingleInstalled(name: string): Promise<LocalScript | undefined> {
  return withLocalReadTimeout((checkDeadline) => readSingleInstalled(name, checkDeadline))
}

async function listFromDirectories(checkDeadline: () => void): Promise<LocalScript[]> {
  const scripts = new Map<string, LocalScript>()
  let confirmed = false
  for (const directory of scriptDirectories()) {
    checkDeadline()
    let names: string[]
    try {
      if (!FileManager.existsSync(directory)) continue
      names = await FileManager.readDirectory(directory)
      confirmed = true
    } catch {
      continue
    }
    for (const item of names) {
      checkDeadline()
      const name = Path.isAbsolute(item) ? Path.basename(item) : item
      if (!safeName(name) || scripts.has(name)) continue
      const script = await readScript(directory, name)
      if (script) scripts.set(name, script)
    }
  }
  if (!confirmed) throw new Error("Script directories are unavailable")
  return [...scripts.values()]
}

// Script.list is optional and absent from the public API on some runtimes.
async function listInstalled(checkDeadline: () => void): Promise<LocalScript[]> {
  const list = (Script as unknown as { list?: () => Promise<unknown> }).list
  if (typeof list === "function") {
    try {
      const values = await list.call(Script)
      if (Array.isArray(values)) {
        const scripts = new Map<string, LocalScript>()
        for (const value of values) {
          checkDeadline()
          const item = object(value)
          const metadata = object(item.metadata)
          const name = typeof value === "string" ? value : item.name ?? metadata.name
          if (typeof name !== "string" || !safeName(name)) continue
          const disk = await readSingleInstalled(name, checkDeadline).catch(() => undefined)
          scripts.set(name, disk ?? localScript(name, { ...item, ...metadata }))
        }
        if (scripts.size || !values.length) return [...scripts.values()]
      }
    } catch {
      // Older runtimes may expose the function without supporting the call.
    }
  }
  checkDeadline()
  return listFromDirectories(checkDeadline)
}

let inProgress: Promise<LocalScript[]> | undefined
export function refreshInstalled(): Promise<LocalScript[]> {
  inProgress ??= withLocalReadTimeout(listInstalled).finally(() => { inProgress = undefined })
  return inProgress
}
