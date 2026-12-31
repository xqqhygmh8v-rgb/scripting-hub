// Domain types and service contracts: plain data + the interfaces
// the UI is allowed to depend on. No imports from other layers.

export type Item = {
  id: string
  title: string
  cover: string
  badge: string
  category: string
  status: string
  statusPink: boolean
  raw: any
}

export type Section = {
  id: number
  title: string
  icon: string
}

export type Episode = { no: number; stream: string }

export type DetailData = {
  title: string
  cover: string
  description: string
  stream: string
  streamStatus: string
  episodes: Episode[]
}

export type ThumbImage = { width: number; height: number }

export type LoadedImage = {
  path: string
  width: number
  height: number
  image?: ThumbImage
}

/** Contract the UI uses for covers; implemented in services/image-loader. */
export type ImageLoader = {
  /** Synchronous cache peek (memory / disk), null when not cached. */
  peek(url: string): LoadedImage | null
  load(url: string): Promise<LoadedImage | null>
  /** Move a queued image to the front of the load queue. */
  boost(url: string): void
}

export type PlayerSession = {
  player: unknown
  dispose(): void
}

export type PlayerCreateResult =
  | { kind: "ready"; session: PlayerSession }
  | { kind: "error"; message: string; dispose(): void }
  | { kind: "unavailable" }

/** Contract the UI uses for playback; implemented in services/player. */
export type PlayerFactory = {
  create(
    stream: string,
    onError: (message: string) => void,
  ): Promise<PlayerCreateResult>
}
