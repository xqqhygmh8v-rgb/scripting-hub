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
  return matchesOrigin(localLocation(local), remote)
}

function matchesOrigin(location: ReturnType<typeof localLocation>, remote: Entry) {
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

// A refreshed GitHub subscription can be ahead of the registry. Keep the
// original binding, but compare the installed version with the selected build.
export function sameProject(a: Entry, b: Entry) {
  return a.githubVerified && b.githubVerified && !!a.repo && !!a.path &&
    a.repo.toLowerCase() === b.repo?.toLowerCase() && a.path === b.path
}

type IndexedWeak = { match: Extract<Match, { confidence: "weak" }>; index: number }

export type MatchLookup = {
  byId: Map<string, Extract<Match, { entry: Entry }>>
  byProject: Map<string, Extract<Match, { entry: Entry }>>
  weakById: Map<string, IndexedWeak>
  weakByProject: Map<string, IndexedWeak>
}

function projectKey(entry: Entry): string | undefined {
  return entry.githubVerified && entry.repo && entry.path ? `${entry.repo.toLowerCase()}\0${entry.path}` : undefined
}

export function indexMatches(matches: Match[]): MatchLookup {
  const byId = new Map<string, Extract<Match, { entry: Entry }>>()
  const byProject = new Map<string, Extract<Match, { entry: Entry }>>()
  const weakById = new Map<string, IndexedWeak>()
  const weakByProject = new Map<string, IndexedWeak>()
  for (let index = 0; index < matches.length; index++) {
    const item = matches[index]
    if ("entry" in item) {
      if (!byId.has(item.entry.canonicalId)) byId.set(item.entry.canonicalId, item)
      const key = projectKey(item.entry)
      if (key && !byProject.has(key)) byProject.set(key, item)
    } else if (item.confidence === "weak") {
      const indexed: IndexedWeak = { match: item, index }
      for (const candidate of item.candidates) {
        if (!weakById.has(candidate.canonicalId)) weakById.set(candidate.canonicalId, indexed)
        const key = projectKey(candidate)
        if (key && !weakByProject.has(key)) weakByProject.set(key, indexed)
      }
    }
  }
  return { byId, byProject, weakById, weakByProject }
}

export function matchForEntryIndexed(entry: Entry, lookup: MatchLookup): Match | undefined {
  const direct = lookup.byId.get(entry.canonicalId)
  if (direct) return direct.entry === entry ? direct : matched(direct.local, entry, direct.confidence)
  const key = projectKey(entry)
  const related = key ? lookup.byProject.get(key) : undefined
  if (related) {
    const { local } = related
    if (!sameAuthor(local.author, entry.author) && !hasExactOrigin(local, entry)) {
      return { local, confidence: "weak", candidates: [entry] }
    }
    return matched(local, entry, related.confidence)
  }
  const weakId = lookup.weakById.get(entry.canonicalId)
  const weakProject = key ? lookup.weakByProject.get(key) : undefined
  if (weakId && weakProject) return weakId.index <= weakProject.index ? weakId.match : weakProject.match
  return (weakId ?? weakProject)?.match
}

export function matchForEntry(entry: Entry, matches: Match[]): Match | undefined {
  const direct = matches.find((item) => "entry" in item && item.entry.canonicalId === entry.canonicalId)
  if (direct && "entry" in direct) return direct.entry === entry ? direct : matched(direct.local, entry, direct.confidence)
  const related = matches.find((item) => "entry" in item && sameProject(item.entry, entry))
  if (related && "entry" in related) {
    const { local } = related
    if (!sameAuthor(local.author, entry.author) && !hasExactOrigin(local, entry)) {
      return { local, confidence: "weak", candidates: [entry] }
    }
    return matched(local, entry, related.confidence)
  }
  return matches.find((item) => item.confidence === "weak" && item.candidates.some((candidate) =>
    candidate.canonicalId === entry.canonicalId || sameProject(candidate, entry)))
}

export function indexInstalled(entries: Entry[], alternatives: Entry[] = []) {
  const byId = new Map<string, Entry>()
  const byRepo = new Map<string, Entry[]>()
  const byName = new Map<string, number[]>()
  function add<T>(index: Map<string, T[]>, key: string, value: T) {
    const values = index.get(key)
    if (values) values.push(value)
    else index.set(key, [value])
  }
  for (const entry of [...entries, ...alternatives]) {
    if (!byId.has(entry.canonicalId)) byId.set(entry.canonicalId, entry)
  }
  entries.forEach((entry, index) => {
    if (entry.githubVerified && entry.repo) add(byRepo, entry.repo.toLowerCase(), entry)
    for (const name of namesOf(entry)) add(byName, name, index)
    const directory = entry.path === "." ? undefined : entry.path?.split("/").at(-1)
    if (directory) {
      add(byName, "\0" + directory, index)
      try { add(byName, "\0" + decodeURIComponent(directory), index) } catch {}
    }
  })
  return { entries, byId, byRepo, byName }
}

// App container paths can change between launches. A local and iCloud copy must never share ownership.
export function scriptScope(directory: string) {
  return FileManager.isiCloudEnabled && (directory === Path.join(FileManager.iCloudDocumentsDirectory, "scripts") ||
    FileManager.isFileStoredIniCloud(directory)) ? "icloud" : "local"
}

export function localIdentity(local: LocalScript) {
  return JSON.stringify([local.directory && scriptScope(local.directory), local.displayName, local.author.github ?? local.author.name, local.remoteUrl])
}

export function matchInstalled(local: LocalScript, index: ReturnType<typeof indexInstalled>, bindings: Record<string, string>, identities: Record<string, string> = {}): Match {
  const boundId = Object.hasOwn(bindings, local.name) ? bindings[local.name] : undefined
  const bound = boundId && index.byId.get(boundId)
  if (bound) {
    const known = Object.hasOwn(identities, local.name) && identities[local.name]
    const differentAuthor = (local.author.github || local.author.name) && (bound.author.github || bound.author.name) && !sameAuthor(local.author, bound.author)
    // A manually chosen remote address is valid once the user has confirmed this copy.
    const changed = known ? known !== localIdentity(local) : differentAuthor || (local.remoteUrl && !hasExactOrigin(local, bound))
    if (!changed) return matched(local, bound, "exact")
    const candidates = index.entries.filter((entry) => entry !== bound && hasExactOrigin(local, entry))
    return { local, confidence: "weak", candidates: [bound, ...candidates] }
  }

  const location = localLocation(local)
  const exact = location ? index.byRepo.get(location.repo.toLowerCase())?.filter((entry) => matchesOrigin(location, entry)) ?? [] : []
  if (exact.length === 1) return matched(local, exact[0], "exact")

  const names = [...namesOf(local), ...(local.displayName ? [local.displayName.toLocaleLowerCase()] : []), "\0" + local.name]
  const positions = new Set(names.flatMap((name) => index.byName.get(name) ?? []))
  const candidates = [...positions].sort((a, b) => a - b).map((position) => index.entries[position])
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

export function canUninstall(local: LocalScript) {
  const key = (name: string) => name.normalize("NFC").toLowerCase()
  return safeName(local.name) && key(local.name) !== key(currentHubName()) &&
    (!Script.directory || key(local.name) !== key(Path.basename(Script.directory)))
}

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

export function localScript(name: string, value?: JsonObject, emptyStatus: LocalScript["versionStatus"] = "unreadable"): LocalScript {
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

export function scriptDirectories(): string[] {
  const directories = [FileManager.scriptsDirectory]
  if (FileManager.isiCloudEnabled) directories.push(Path.join(FileManager.iCloudDocumentsDirectory, "scripts"))
  directories.push(Path.join(FileManager.documentsDirectory, "scripts"))
  return [...new Set(directories.filter(Boolean).map((path) => Path.join(path).replace(/\/+$/, "")))]
}

async function readScript(directory: string, name: string): Promise<LocalScript | undefined> {
  const metaPath = Path.join(directory, name, "script.json")
  try {
    if (!FileManager.existsSync(metaPath)) return
    if (FileManager.isFileStoredIniCloud(metaPath) && !FileManager.isiCloudFileDownloaded(metaPath)) {
      return { ...localScript(name, undefined, "icloudNotDownloaded"), directory }
    }
    const meta = object(JSON.parse(await FileManager.readAsString(metaPath)))
    return { ...localScript(name, meta), directory }
  } catch {
    return { ...localScript(name), directory }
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
    const candidates: string[] = []
    for (const item of names) {
      const name = Path.isAbsolute(item) ? Path.basename(item) : item
      if (safeName(name) && !scripts.has(name) && !candidates.includes(name)) candidates.push(name)
    }
    for (let start = 0; start < candidates.length; start += 8) {
      checkDeadline()
      const batch = candidates.slice(start, start + 8)
      const results = await Promise.all(batch.map((name) => readScript(directory, name)))
      for (let i = 0; i < batch.length; i++) {
        const script = results[i]
        if (script && !scripts.has(batch[i])) scripts.set(batch[i], script)
      }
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
        const items: { name: string; fallbackMeta: JsonObject }[] = []
        const seen = new Set<string>()
        for (const value of values) {
          const item = object(value)
          const metadata = object(item.metadata)
          const name = typeof value === "string" ? value : item.name ?? metadata.name
          if (typeof name !== "string" || !safeName(name) || seen.has(name)) continue
          seen.add(name)
          items.push({ name, fallbackMeta: { ...item, ...metadata } })
        }
        const scripts = new Map<string, LocalScript>()
        for (let start = 0; start < items.length; start += 8) {
          checkDeadline()
          const batch = items.slice(start, start + 8)
          const results = await Promise.all(batch.map(({ name }) => readSingleInstalled(name, checkDeadline).catch(() => undefined)))
          for (let i = 0; i < batch.length; i++) {
            const { name, fallbackMeta } = batch[i]
            scripts.set(name, results[i] ?? localScript(name, fallbackMeta))
          }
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
