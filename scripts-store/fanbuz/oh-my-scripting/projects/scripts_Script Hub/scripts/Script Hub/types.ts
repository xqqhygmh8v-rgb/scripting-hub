export type Trust = "official" | "community" | "unverified" | "custom"
export type Localized = { en?: string; zh?: string }
export type Author = { name?: string; github?: string; url?: string }
export type ReleaseRecord = { tag: string; downloads: number; publishedAt?: string; notes?: string; size?: number }
export const OFFICIAL_ID = "official-registry"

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
  commitSha?: string
  sha256?: string
  packageSha256?: string
  packageUrl?: string
  downloadUrl?: string
  readmeUrl?: string
  homepage?: string
  hasReadme?: boolean
  installMethod?: string
  capabilities: string[]
  languages: string[]
  license?: string
  fileCount?: number
  sourceSize?: number
  packageSize?: number
  releaseTag?: string
  releasePublishedAt?: string
  versionUpdatedAt?: string
  changeType?: string
  releaseNotes?: string
  changelog?: string
  changelogUrl?: string
  hasChangelog?: boolean
  lastCommitMessage?: string
  lastCommitUrl?: string
  downloadScope?: "release" | "peak"
  releaseHistory?: ReleaseRecord[]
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
  directory?: string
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
export type Filter = "all" | "official" | "thirdParty" | "widgets" | "custom" | "favorites"

export type PendingImport = {
  canonicalId: string
  sourceId?: string
  scope?: "local" | "icloud"
  localName: string
  previousVersion?: string
  existed: boolean
  skipBinding?: boolean
  recordId?: string
  at?: number
}

export type InstallRecord = {
  id: string
  canonicalId: string
  sourceId: string
  name: string
  localizedNames: Localized
  icon?: string
  color?: string
  author: Author
  action: "install" | "update" | "uninstall"
  fromVersion?: string
  targetVersion?: string
  at: number
  status: "launched" | "verified" | "abandoned" | "uninstalled"
}

export type Settings = {
  sources: Source[]
  favorites: string[]
  bindings: Record<string, string>
  bindingIdentities?: Record<string, string>
  pending: PendingImport[]
  access: "off" | "enabled" | "denied"
  accessRequestedAt?: number
  fileAccessEnabled: boolean
  sort: Sort
  filter: Filter
  tag: string
}

export type JsonObject = Record<string, unknown>
