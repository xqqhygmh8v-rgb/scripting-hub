export type Trust = "official" | "community" | "unverified" | "custom"
export type Localized = { en?: string; zh?: string }
export type Author = { name?: string; github?: string; url?: string }

export type Source =
  | { id: string; kind: "registry"; url: string }
  | { id: string; kind: "github"; repo: string; ref: string }

export type Entry = {
  canonicalId: string
  sourceId: string
  slug: string
  name: string
  localizedNames: Localized
  summary: Localized
  icon?: string
  color?: string
  author: Author
  trust: Trust
  version?: string
  versionSource?: string
  previousVersion?: string
  repo?: string
  ref?: string
  path?: string
  sourceUrl?: string
  registryOrigin?: string
  packageUrl?: string
  downloadUrl?: string
  readmeUrl?: string
  homepage?: string
  hasReadme?: boolean
  installMethod?: string
  permissions: string[]
  permissionsAdded: string[]
  permissionsRemoved: string[]
  capabilitiesAdded: string[]
  capabilitiesRemoved: string[]
  tags: string[]
  downloadCount: number
  stars: number
  addedAt?: string
  updatedAt?: string
  githubVerified: boolean
}

export type Snapshot = { entries: Entry[]; refreshedAt: number; fromOfficial?: boolean; notice?: "partial" | "releaseUnavailable" | "rateLimited" }

export type LocalScript = {
  name: string
  displayName?: string
  localizedNames: Localized
  version?: string
  versionStatus: "available" | "icloudNotDownloaded" | "unreadable"
  author: Author
  remoteUrl?: string
}

export type Match = { local: LocalScript } & (
  | { confidence: "exact" | "strong"; entry: Entry; status: "updateAvailable" | "upToDate" | "uncomparable" | "versionUnknown" }
  | { confidence: "weak"; candidates: Entry[] }
  | { confidence: "none" }
)

export type Sort = "updated" | "downloads" | "stars" | "added"
export type Filter = "all" | "official" | "thirdParty" | "custom" | "favorites"

export type PendingImport = {
  canonicalId: string
  localName: string
  previousVersion?: string
  existed: boolean
}

export type Settings = {
  sources: Source[]
  favorites: string[]
  bindings: Record<string, string>
  pending: PendingImport[]
  access: "off" | "enabled" | "denied"
  fileAccessEnabled: boolean
  sort: Sort
  filter: Filter
  tag: string
}

export type JsonObject = Record<string, unknown>
