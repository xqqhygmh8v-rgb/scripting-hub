import {
  cleanUrl, ENTRY_LIMIT, encodePath, fetchJsonSafe, githubInstallUrl, githubLocation, gitRef,
  HttpError, inBackground, INDEX_LIMIT, matchesRelease, METADATA_LIMIT, object, readAuthor, readLabels, readLocalized, repoPath,
  repository, sameOriginUrl, sanitizeDisplayText, sanitizeMultilineText, stableId, systemColorNames,
} from "./safe"
import { loadClearedAt, loadCooldown, loadPeaks, loadReleaseCache, recentTimestamp, saveCooldown, savePeaks, saveReleaseCache } from "./store"
import { compareVersions } from "./installed"
import type { Asset, Peaks } from "./store"
import { OFFICIAL_ID } from "./types"
import type { Entry, ReleaseRecord, Snapshot, Source, Trust } from "./types"

export { OFFICIAL_ID }
const OFFICIAL_URLS = [
  "https://raw.githubusercontent.com/ScriptingApp/scripts/registry/registry.json",
  "https://github.com/ScriptingApp/scripts/releases/latest/download/registry.json",
]
const STATS_URL = "https://raw.githubusercontent.com/fanbuz/oh-my-scripting/stats/downloads.json"
const RELEASE_TTL = 4 * 60 * 60 * 1000
const MAX_COOLDOWN = 60 * 60 * 1000
// GitHub allows 60 anonymous requests an hour, shared with the user’s own sources.
const PEAK_REPO_LIMIT = 30
export const officialHosts = new Set(["raw.githubusercontent.com", "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"])

export function sourceTitle(source: Source) {
  if (source.kind === "registry") return cleanUrl(source.url)?.host
  return source.ref === "HEAD" ? source.repo : `${source.repo} · ${sanitizeDisplayText(source.ref)}`
}

export function parseSource(input: string): Source | undefined {
  const shortened = repository(input.trim())
  if (shortened) return { id: stableId("github", shortened.toLowerCase(), "HEAD"), kind: "github", repo: shortened, ref: "HEAD" }
  const url = cleanUrl(input.trim())
  if (!url) return
  if (url.hostname === "github.com") {
    const location = githubLocation(url)
    if (!url.search && location && (location.kind === "root" || location.kind === "tree")) {
      const ref = location.kind === "tree"
        ? gitRef(location.path === "." ? location.ref : `${location.ref}/${location.path}`)
        : "HEAD"
      if (ref) return { id: stableId("github", location.repo.toLowerCase(), ref), kind: "github", repo: location.repo, ref }
    }
    if (!url.search && location?.kind === "blob" && location.ref && location.path?.endsWith(".json")) {
      const raw = githubRawUrl(location.repo, location.ref, location.path)
      return { id: stableId("registry", raw), kind: "registry", url: raw }
    }
  }
  return { id: stableId("registry", url.href), kind: "registry", url: url.href }
}

const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0
const date = (value: unknown) => typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value)) ? value : undefined
const byPublishedAt = (a: { publishedAt?: string }, b: { publishedAt?: string }) =>
  (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0)

function readReleaseHistory(value: unknown): ReleaseRecord[] | undefined {
  if (!Array.isArray(value)) return
  const byTag = new Map<string, ReleaseRecord>()
  for (const raw of value.slice(0, 20)) {
    const release = object(raw)
    const tag = sanitizeDisplayText(release.tag)
    if (!tag || byTag.has(tag)) continue
    byTag.set(tag, {
      tag, downloads: count(release.downloads), publishedAt: date(release.publishedAt),
      size: count(release.size) || undefined, notes: sanitizeMultilineText(release.notes) || undefined,
    })
  }
  if (byTag.size) return [...byTag.values()].sort(byPublishedAt).slice(0, 10)
}

function readColor(value: unknown) {
  if (typeof value !== "string") return
  if (systemColorNames.some((name) => name === value) ||
      /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value)) return value
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0(?:\.\d{1,3})?|1(?:\.0{1,3})?|\.\d{1,3}))?\s*\)$/i.exec(value)
  if (rgb && rgb.slice(1, 4).every((channel) => Number(channel) <= 255)) return value
}

function trustOf(value: unknown, sourceId: string): Trust {
  if (sourceId !== OFFICIAL_ID) return "custom"
  return value === "official" || value === "community" ? value : "unverified"
}

export function checksum(value: unknown, length = 64) {
  return typeof value === "string" && value.length === length && /^[a-f0-9]+$/.test(value) ? value : undefined
}

export function normalizeEntry(value: unknown, sourceId: string, github?: { repo: string; ref: string; path: string }, registryOrigin?: string): Entry | undefined {
  const item = object(value)
  const name = sanitizeDisplayText(item.name)
  const slug = sanitizeDisplayText(item.slug)
  if (!name || !slug) return
  const source = cleanUrl(item.sourceUrl)
  const location = source && githubLocation(source)
  const repo = github?.repo ?? (item.repo == null ? location?.repo : repository(item.repo))
  const ref = github?.ref ?? gitRef(item.ref) ?? gitRef(location?.ref)
  const path = github?.path ?? repoPath(item.path)
  const rawId = sanitizeDisplayText(item.id, 240)
  const canonicalId = sourceId === OFFICIAL_ID
    ? rawId || `official:${slug}`
    : github ? `github:${github.repo.toLowerCase()}:${github.path}`
      : stableId("custom", sourceId, rawId || slug)
  const icon = object(item.icon)
  const symbol = sanitizeDisplayText(icon.symbol ?? item.icon, 80)
  const changes = object(item.accessChanges)
  const packageUrl = githubInstallUrl(object(item.package).url, repo, "asset")?.href
  const downloadCount = count(item.downloadCount)
  return {
    canonicalId, sourceId, name, slug, repo, ref, path,
    trust: trustOf(item.trust, sourceId),
    localizedNames: readLocalized(item.localizedNames, undefined, 120),
    summary: readLocalized(item.summary ?? item.localizedDescriptions, item.description ?? item.summary),
    author: readAuthor(item.author),
    icon: /^[a-z\d][a-z\d.]*$/i.test(symbol) ? symbol : undefined,
    color: readColor(icon.color ?? item.color),
    version: sanitizeDisplayText(item.version, 80) || undefined,
    versionSource: sanitizeDisplayText(item.versionSource, 40) || undefined,
    previousVersion: sanitizeDisplayText(item.previousVersion, 80) || undefined,
    sourceUrl: githubInstallUrl(source?.href, repo, "source")?.href
      ?? (item.repo == null && !repo ? sameOriginUrl(source?.href, registryOrigin)?.href : undefined),
    registryOrigin,
    ...(sourceId === OFFICIAL_ID ? {
      commitSha: checksum(item.commitSha, 40), sha256: checksum(item.sha256),
      packageSha256: checksum(packageUrl ? object(item.package).sha256 : item.packageSha256),
    } : {}),
    packageUrl,
    downloadUrl: githubInstallUrl(item.downloadUrl, repo, "asset")?.href,
    readmeUrl: cleanUrl(item.readmeUrl)?.href,
    homepage: cleanUrl(item.homepage ?? item.repoHomepage)?.href,
    hasReadme: typeof item.hasReadme === "boolean" ? item.hasReadme : undefined,
    installMethod: sanitizeDisplayText(item.installMethod, 40) || undefined,
    capabilities: readLabels(item.capabilities),
    languages: readLabels(item.languages),
    license: sanitizeDisplayText(item.license, 80) || undefined,
    fileCount: count(item.fileCount) || undefined,
    sourceSize: count(item.sourceSize) || undefined,
    packageSize: count(item.packageSize ?? object(item.package).size) || undefined,
    releaseTag: sanitizeDisplayText(item.releaseTag) || undefined,
    releasePublishedAt: date(item.releasePublishedAt),
    versionUpdatedAt: date(item.versionUpdatedAt),
    changeType: sanitizeDisplayText(item.changeType, 40) || undefined,
    releaseNotes: sanitizeMultilineText(item.releaseNotes) || undefined,
    changelog: sanitizeMultilineText(item.changelog) || undefined,
    changelogUrl: cleanUrl(item.changelogUrl)?.href,
    hasChangelog: typeof item.hasChangelog === "boolean" ? item.hasChangelog : undefined,
    lastCommitMessage: sanitizeDisplayText(item.lastCommitMessage, 220) || undefined,
    lastCommitUrl: cleanUrl(item.lastCommitUrl)?.href,
    releaseHistory: readReleaseHistory(item.releaseHistory),
    permissions: readLabels(item.permissions),
    permissionsAdded: readLabels(changes.permissionsAdded),
    permissionsRemoved: readLabels(changes.permissionsRemoved),
    capabilitiesAdded: readLabels(changes.capabilitiesAdded),
    capabilitiesRemoved: readLabels(changes.capabilitiesRemoved),
    tags: readLabels(item.tags),
    downloadCount,
    downloadScope: downloadCount > 0 ? "release" : undefined,
    // Stars are shown as GitHub’s, so ignore counts that don’t belong to a GitHub repository.
    stars: repo ? count(item.repoStars ?? item.stars) : 0,
    addedAt: date(item.addedAt),
    updatedAt: date(item.updatedAt),
    githubVerified: sourceId === OFFICIAL_ID || !!github,
  }
}

function indexEntries(value: unknown): unknown[] {
  const entries = object(value).scripts
  if (!Array.isArray(entries)) throw new Error("Missing scripts array")
  return entries.slice(0, ENTRY_LIMIT)
}

async function registryEntries(value: unknown, id: string, origin?: string): Promise<Entry[]> {
  const items = indexEntries(value)
  return inBackground(() => deduplicate(items.flatMap((item) => {
    const entry = normalizeEntry(item, id, undefined, origin)
    return entry ? [entry] : []
  })))
}

function snapshot(entries: Entry[], notice?: Snapshot["notice"]): Snapshot {
  if (!entries.length) throw new Error("No scripts found")
  return { entries, refreshedAt: Date.now(), notice }
}

async function fetchPeaks(): Promise<Peaks | undefined> {
  const data = object(await fetchJsonSafe(STATS_URL, {
    maxBytes: METADATA_LIMIT, allowUrl: (url) => url.href === STATS_URL,
  }))
  if (data.schemaVersion !== 1) return
  const peaks: Peaks = {}
  for (const [repo, scripts] of Object.entries(object(data.scripts))) {
    if (!repository(repo)) return
    const counts: [string, number][] = []
    for (const [key, item] of Object.entries(object(scripts))) {
      const peak = object(item).peak
      if (!key || typeof peak !== "number" || !Number.isSafeInteger(peak) || peak < 0) return
      counts.push([key, peak])
    }
    if (!counts.length) return
    peaks[repo.toLowerCase()] = Object.fromEntries(counts)
  }
  return Object.keys(peaks).length ? peaks : undefined
}

// Start the deadline only once the registry arrives. Late responses never write to storage.
async function waitForPeaks(request: Promise<Peaks | undefined>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([request, new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), 1500)
    })])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

export async function loadOfficial(): Promise<Snapshot> {
  const clearedAt = loadClearedAt()
  const stats = fetchPeaks().catch(() => undefined)
  let lastError: unknown
  for (const url of OFFICIAL_URLS) {
    try {
      const value = await fetchJsonSafe(url, {
        maxBytes: INDEX_LIMIT,
        allowUrl: (target) => !target.port && officialHosts.has(target.hostname),
      })
      const [entries, peaks] = await Promise.all([registryEntries(value, OFFICIAL_ID), waitForPeaks(stats)])
      const official = snapshot(entries)
      if (peaks && loadClearedAt() === clearedAt) {
        try { savePeaks(peaks) } catch {}
      }
      return withCachedPeaks(official, peaks)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

export function githubRawUrl(repo: string, ref: string, path: string) {
  return `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(ref)}/${encodePath(path)}`
}

export function githubTreeUrl(repo: string, ref: string, path: string) {
  return `https://github.com/${repo}/tree/${encodeURIComponent(ref)}${path === "." ? "" : `/${encodePath(path)}`}`
}

async function inGroups<T, U>(values: T[], work: (value: T) => Promise<U>): Promise<PromiseSettledResult<U>[]> {
  const results: PromiseSettledResult<U>[] = []
  // Work in groups of four to keep slow repositories from monopolizing requests.
  for (let start = 0; start < values.length; start += 4) {
    results.push(...await Promise.allSettled(values.slice(start, start + 4).map(work)))
  }
  return results
}

type Releases = { fetchedAt?: number; assets: Asset[]; notesByTag: Record<string, string>; notice?: Snapshot["notice"] }
const releaseRequests = new Map<string, Promise<Releases>>()
let githubCooldown = 0
let reserveUntil = 0

// Leave the last few anonymous requests for installing scripts.
function trackQuota(headers: { get(name: string): string | null }) {
  const remaining = headers.get("x-ratelimit-remaining")
  if (!remaining || !Number.isFinite(Number(remaining)) || Number(remaining) > 15) return
  const now = Date.now()
  const reset = Number(headers.get("x-ratelimit-reset")) * 1000
  reserveUntil = reset > now ? Math.min(reset, now + MAX_COOLDOWN) : now + MAX_COOLDOWN
}

export async function githubJson(address: string) {
  const now = Date.now()
  const cooldown = Math.max(...[githubCooldown, loadCooldown()].filter((until) => until <= now + MAX_COOLDOWN))
  if (now < cooldown) throw new HttpError(429)
  try {
    return await fetchJsonSafe(address, {
      maxBytes: INDEX_LIMIT, onHeaders: trackQuota,
      allowUrl: (url) => url.href === address, allowRedirect: () => false,
    })
  } catch (error) {
    if (error instanceof HttpError && (error.status === 403 || error.status === 429)) {
      const failedAt = Date.now()
      githubCooldown = Math.min(Math.max(failedAt + 60_000, (error.rateLimitReset ?? 0) * 1000), failedAt + MAX_COOLDOWN)
      saveCooldown(githubCooldown)
    }
    throw error
  }
}

function releasesFor(repo: string, cache?: ReturnType<typeof loadReleaseCache>) {
  const key = repo.toLowerCase()
  const active = releaseRequests.get(key)
  if (active) return active
  const request = loadReleases(repo, key, cache).finally(() => releaseRequests.delete(key))
  releaseRequests.set(key, request)
  return request
}

async function loadReleases(repo: string, key: string, cache?: ReturnType<typeof loadReleaseCache>): Promise<Releases> {
  const now = Date.now()
  const old = (cache ?? loadReleaseCache())[key]
  const fetchedAt = recentTimestamp(old?.fetchedAt, now)
  if (old && fetchedAt !== undefined && now - fetchedAt < RELEASE_TTL) return old
  const cached = { assets: old?.assets ?? [], notesByTag: old?.notesByTag ?? {} }
  if (cache && now < reserveUntil) return cached
  try {
    const body = await githubJson(`https://api.github.com/repos/${repo}/releases?per_page=20`)
    if (!Array.isArray(body)) throw new Error("Missing releases array")
    const notes = new Map<string, string>()
    const packageName = /\.(?:scripting|zip)$/i
    const assets = body.slice(0, 20).flatMap((value) => {
      const release = object(value)
      if (!Array.isArray(release.assets) || release.draft === true) return []
      const tag = sanitizeDisplayText(release.tag_name)
      if (!tag) return []
      const packages = release.assets.map(object).filter(({ name }) => typeof name === "string" && packageName.test(name))
      const singleAsset = packages.length === 1
      const note = sanitizeMultilineText(release.body)
      if (note && !notes.has(tag)) notes.set(tag, note)
      return packages.slice(0, 1000).flatMap((asset) => {
        const url = githubInstallUrl(asset.browser_download_url, repo, "asset")
        const name = sanitizeDisplayText(asset.name, 240)
        return url && githubLocation(url)?.asset === name
          ? [{
            name, tag, url: url.href, downloads: count(asset.download_count), publishedAt: date(release.published_at),
            size: count(asset.size) || undefined, singleAsset,
          }]
          : []
      })
    })
    const result = { fetchedAt: Date.now(), assets, notesByTag: Object.fromEntries(notes) }
    if (cache) return result
    const saved = saveReleaseCache({ ...loadReleaseCache(), [key]: result })
    return { ...result, notice: saved ? undefined : "releaseUnavailable" }
  } catch (error) {
    if (error instanceof HttpError && (error.status === 403 || error.status === 429)) {
      return { ...cached, notice: "rateLimited" }
    }
    return { ...cached, notice: "releaseUnavailable" }
  }
}

const assetKey = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, "-")
const assetStem = (name: string) => assetKey(name.replace(/\.(?:scripting|zip)$/i, ""))
const unversioned = (stem: string) => stem.replace(/-v\d+(?:\.\d+)+(?:-[a-z0-9.-]+)?$/, "")

// Never attribute a shared alias to two scripts in the same repository.
function assetMatcher(entries: Entry[]) {
  const aliases = new Map<string, number>()
  entries.forEach((entry, index) => {
    for (const name of [entry.slug, entry.name, entry.path?.split("/").at(-1)]) {
      if (!name) continue
      const key = assetKey(name)
      const previous = aliases.get(key)
      aliases.set(key, previous === undefined || previous === index ? index : -1)
    }
  })
  return (stem: string) => aliases.get(stem) ?? aliases.get(unversioned(stem)) ?? -1
}

export function addReleaseAssets(entries: Entry[], assets: Asset[], notesByTag: Record<string, string> = {}): Entry[] {
  const match = assetMatcher(entries)
  const assigned = new Map<number, Asset[]>()
  for (const asset of assets) {
    const index = match(assetStem(asset.name))
    if (index < 0) continue
    const choices = assigned.get(index) ?? []
    choices.push(asset)
    assigned.set(index, choices)
  }
  const notesFor = (asset: Asset) => asset.singleAsset && Object.hasOwn(notesByTag, asset.tag) ? notesByTag[asset.tag] : undefined
  return entries.map((entry, index) => {
    const choices = assigned.get(index) ?? []
    if (!choices.length) return entry
    const asset = choices.find((item) => matchesRelease(entry.version, entry.ref, item.tag))
    const byTag = new Map<string, Asset>()
    for (const choice of choices) {
      if (!byTag.has(choice.tag)) byTag.set(choice.tag, choice)
    }
    const releases = [...byTag.values()].sort(byPublishedAt)
    // GitHub counts downloads, not people, so adding releases up would count everyone who updates again
    // and favor frequent releases. The busiest release comes closest to how many use the script.
    const downloadCount = Math.max(...releases.map((release) => release.downloads))
    const releaseHistory = releases.slice(0, 10).map((release) => ({
      tag: release.tag, downloads: release.downloads, publishedAt: release.publishedAt,
      size: release.size, notes: notesFor(release),
    }))
    return {
      ...entry, downloadUrl: asset?.url, releaseTag: asset?.tag, releasePublishedAt: asset?.publishedAt,
      packageSize: asset?.size, releaseNotes: asset ? notesFor(asset) ?? entry.releaseNotes : undefined,
      installMethod: asset ? "release" : "source",
      downloadCount, downloadScope: releases.length > 1 && downloadCount > 0 ? "peak" : "release",
      releaseHistory,
      updatedAt: entry.updatedAt ?? asset?.publishedAt,
    }
  })
}

// The registry only counts the release it links to, so every new version starts again from zero.
function addPeaks(official: Snapshot, assetsByRepo: Map<string, Asset[]>, summary: Peaks = {}): Snapshot {
  const peaks = new Map<string, number>()
  const byRepo = new Map<string, Entry[]>()
  for (const entry of official.entries) {
    const repo = entry.repo?.toLowerCase()
    if (!repo || (!assetsByRepo.has(repo) && !summary[repo])) continue
    const group = byRepo.get(repo) ?? []
    group.push(entry)
    byRepo.set(repo, group)
  }
  for (const [repo, group] of byRepo) {
    const match = assetMatcher(group)
    function record(key: string, downloads: number) {
      const entry = group[match(key)]
      if (!entry || !Number.isSafeInteger(downloads) || downloads < 0) return
      peaks.set(entry.canonicalId, Math.max(peaks.get(entry.canonicalId) ?? 0, downloads))
    }
    for (const [key, peak] of Object.entries(summary[repo] ?? {})) record(key, peak)
    for (const asset of assetsByRepo.get(repo) ?? []) {
      if (typeof asset?.name === "string") record(assetStem(asset.name), asset.downloads)
    }
  }
  let changed = false
  const entries = official.entries.map((entry) => {
    const peak = peaks.get(entry.canonicalId)
    if (peak === undefined) return entry
    const downloadCount = Math.max(peak, entry.downloadCount)
    if (downloadCount === entry.downloadCount && entry.downloadScope === "peak") return entry
    changed = true
    return { ...entry, downloadCount, downloadScope: "peak" as const }
  })
  return changed ? { ...official, entries } : official
}

// Repositories the registry found a release for come first, in case GitHub cuts the rest off.
// The others can still have releases, for example when the source is newer than the last package.
const releaseRepos = (official: Snapshot) =>
  [...new Set([...official.entries.filter((entry) => entry.releaseTag), ...official.entries]
    .flatMap(({ repo }) => repo ? [repo.toLowerCase()] : []))].slice(0, PEAK_REPO_LIMIT)

function withCachedPeaks(official: Snapshot, summary?: Peaks): Snapshot {
  const assets = new Map<string, Asset[]>()
  try {
    summary ??= loadPeaks()
  } catch {}
  try {
    for (const [repo, release] of Object.entries(loadReleaseCache())) {
      if (Array.isArray(release?.assets) && release.assets.length) assets.set(repo, release.assets)
    }
  } catch {}
  return addPeaks(official, assets, summary)
}

/** Counts the busiest of the recent releases. Returns the same snapshot when there is nothing to change. */
export async function withReleasePeaks(official: Snapshot, isStale?: () => boolean): Promise<Snapshot> {
  // Read the shared cache once per batch. Writes still merge with the latest persisted data.
  const cache = loadReleaseCache()
  const fetched: typeof cache = {}
  const results = await inGroups(releaseRepos(official), async (repo) => {
    if (isStale?.()) return [repo, [] as Asset[]] as const
    const { fetchedAt, assets, notesByTag } = await releasesFor(repo, cache)
    if (fetchedAt && fetchedAt !== cache[repo]?.fetchedAt) fetched[repo] = { fetchedAt, assets, notesByTag }
    return [repo, assets] as const
  })
  if (isStale?.()) return official
  if (Object.keys(fetched).length) {
    const latest = loadReleaseCache()
    for (const [repo, release] of Object.entries(fetched)) {
      if ((latest[repo]?.fetchedAt ?? 0) < release.fetchedAt) latest[repo] = release
    }
    if (!isStale?.()) saveReleaseCache(latest)
  }
  const updated = addPeaks(official, new Map(results.flatMap((result) => result.status === "fulfilled" ? [result.value] : [])))
  // The index cache keeps the newer snapshot, so this one has to count as newer than the one it replaces.
  return updated === official ? official : { ...updated, refreshedAt: official.refreshedAt + 1 }
}

async function loadGitHub(source: Extract<Source, { kind: "github" }>, official: Entry[], force: boolean, previous?: Snapshot): Promise<Snapshot> {
  const { repo, ref, id } = source
  const cached = official.filter((entry) => entry.repo?.toLowerCase() === repo.toLowerCase() && (ref === "HEAD" || entry.ref === ref))
  if (cached.length && !force && (!previous || previous.fromOfficial)) {
    return { ...snapshot(cached.map((entry) => ({
      ...entry, sourceId: id, trust: "custom", commitSha: undefined, sha256: undefined, packageSha256: undefined,
      canonicalId: entry.path ? `github:${repo.toLowerCase()}:${entry.path}` : stableId("custom", id, entry.slug),
    }))), fromOfficial: true }
  }

  async function loadRaw(path: string, maxBytes: number) {
    const url = new URL(githubRawUrl(repo, ref, path))
    return fetchJsonSafe(url.href, { maxBytes, allowUrl: (target) => target.origin === url.origin && target.pathname === url.pathname })
  }

  function fromMetadata(value: unknown, path: string, slug: unknown, tags?: unknown) {
    const meta = object(value)
    const stem = sanitizeDisplayText(meta.name).toLowerCase().replace(/[^a-z\d]+/g, "-").replace(/^-|-$/g, "")
    const entry = normalizeEntry({
      ...meta, slug: slug || stem || "script", tags: tags ?? meta.tags,
      sourceUrl: undefined,
      package: undefined, downloadUrl: undefined, repoStars: undefined, stars: undefined,
    }, id, { repo, ref, path })
    if (!entry) throw new Error("Invalid script metadata")
    return { ...entry, sourceUrl: githubTreeUrl(repo, ref, path) }
  }

  let entries: Entry[]
  let partial = false
  let manifest: unknown
  let single = false
  try {
    manifest = await loadRaw("scripting-repo.json", INDEX_LIMIT)
  } catch (error) {
    if (!(error instanceof HttpError) || error.status !== 404) throw error
    single = true
  }

  if (single) {
    entries = [fromMetadata(await loadRaw("script.json", METADATA_LIMIT), ".", undefined)]
  } else {
    const declared = indexEntries(manifest)
    const oldByPath = new Map(previous?.entries.map((entry) => [entry.path, entry]))
    const results = await inGroups(declared, async (item) => {
      const { path: rawPath, slug, tags } = object(item)
      const path = repoPath(rawPath)
      if (!path) throw new Error("Invalid script path")
      try {
        const meta = await loadRaw(path === "." ? "script.json" : `${path}/script.json`, METADATA_LIMIT)
        return fromMetadata(meta, path, slug, tags)
      } catch (error) {
        partial = true
        const old = oldByPath.get(path)
        if (old) return old
        throw error
      }
    })
    entries = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : [])
    partial ||= results.some((result) => result.status === "rejected")
  }
  if (!entries.length) return snapshot(entries)
  const { assets, notesByTag, notice } = await releasesFor(repo)
  return snapshot(addReleaseAssets(deduplicate(entries), assets, notesByTag), notice ?? (partial ? "partial" : undefined))
}

export async function loadSource(source: Source, official: Entry[], force = false, previous?: Snapshot): Promise<Snapshot> {
  if (source.kind === "github") return loadGitHub(source, official, force, previous)
  const value = await fetchJsonSafe(source.url, { maxBytes: INDEX_LIMIT })
  return snapshot(await registryEntries(value, source.id, cleanUrl(source.url)?.origin))
}

function locationKey(entry: Entry) {
  return entry.repo && entry.path ? stableId(entry.repo.toLowerCase(), entry.path) : undefined
}

type IndexedOfficial = { entry: Entry; index: number }
type OfficialIndex = { byId: Map<string, IndexedOfficial>; byLocation: Map<string, IndexedOfficial> }
const officialIndexes = new WeakMap<Entry[], OfficialIndex>()

function getOfficialIndex(official: Entry[]): OfficialIndex {
  let index = officialIndexes.get(official)
  if (!index) {
    const byId = new Map<string, IndexedOfficial>()
    const byLocation = new Map<string, IndexedOfficial>()
    for (let i = 0; i < official.length; i++) {
      const item = official[i]
      const indexed: IndexedOfficial = { entry: item, index: i }
      if (!byId.has(item.canonicalId)) byId.set(item.canonicalId, indexed)
      const loc = locationKey(item)
      if (loc && !byLocation.has(loc)) byLocation.set(loc, indexed)
    }
    index = { byId, byLocation }
    officialIndexes.set(official, index)
  }
  return index
}

export function preferredEntry(entry: Entry, official: Entry[]): Entry {
  if (entry.sourceId === OFFICIAL_ID || !official.length) return entry
  const index = getOfficialIndex(official)
  const location = locationKey(entry)
  const byId = index.byId.get(entry.canonicalId)
  const byLoc = location ? index.byLocation.get(location) : undefined
  const found = byId && byLoc ? (byId.index <= byLoc.index ? byId.entry : byLoc.entry) : (byId ?? byLoc)?.entry
  if (!found) return entry
  if (entry.githubVerified && entry.ref && entry.ref !== "HEAD" && entry.ref !== found.ref) return entry
  if (entry.githubVerified && compareVersions(found.version, entry.version, entry.versionSource).order === -1) return entry
  return found
}

export function detailEntry(requested: Entry, official: Entry[]): Entry {
  const entry = preferredEntry(requested, official)
  if (entry === requested || (requested.downloadScope !== "peak" && !requested.releaseHistory?.length)) return entry
  return {
    ...entry,
    downloadCount: requested.downloadCount,
    downloadScope: requested.downloadScope,
    releaseHistory: requested.releaseHistory,
    packageSize: entry.packageSize ?? requested.packageSize,
    releaseNotes: entry.releaseNotes ?? requested.releaseNotes,
  }
}

function deduplicate(entries: Entry[]): Entry[] {
  const identities = new Set<string>()
  const locations = new Set<string>()
  return entries.filter((entry) => {
    const location = locationKey(entry)
    if (identities.has(entry.canonicalId) || (location && locations.has(location))) return false
    identities.add(entry.canonicalId)
    if (location) locations.add(location)
    return true
  })
}

export function mergeEntries(snapshots: Record<string, Snapshot>, sources: Source[]): Entry[] {
  return deduplicate([OFFICIAL_ID, ...sources.map((source) => source.id)].flatMap((id) => snapshots[id]?.entries ?? []))
}
