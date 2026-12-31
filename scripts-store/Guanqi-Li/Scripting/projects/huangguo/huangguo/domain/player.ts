// Player contract the UI and app layers depend on.
// Implemented by services/player-session; UI never imports services.

export type PlayerEpisode = { id: string; no: number; locked?: boolean }
export type PlayerPhase = "idle" | "loading" | "ready" | "failed"

export type PlayerSessionContract = {
  owner: object
  videoId: string
  workId: string
  title: string
  episodes: PlayerEpisode[]
  onEpisodeChange: ((id: string) => void) | null
  player: unknown
  phase: PlayerPhase
  playing: boolean
  buffering: boolean
  ended: boolean
  error: string
  current: number
  duration: number
  scrubbing: boolean
  scrubValue: number
  controls: boolean
  speed: number
  speed2: boolean
  portrait: boolean | null
  hintPortrait: boolean | null
  panelOpen: boolean
  inFullscreen: boolean
  readonly episodeIndex: number
  readonly currentEpisode: PlayerEpisode | null
  readonly orientationPortrait: boolean | null
  subscribe(fn: () => void): () => void
  notify(): void
  activate(): void
  syncPausedOutside(): void
  setPanelOpen(open: boolean): void
  attach(videoId: string): void
  detach(): void
  pressPlay(videoId: string): void
  refetch(): void
  playEpisode(id: string): Promise<void> | undefined
  stepEpisode(delta: number): void
  load(videoId: string, force: boolean): Promise<void>
  resume(): void
  pause(): void
  togglePlay(): void
  setSpeed(value: number): void
  seekTo(seconds: number): void
  seekBy(delta: number): void
  setSpeed2(on: boolean): void
  showControls(): void
  toggleControls(): void
}
