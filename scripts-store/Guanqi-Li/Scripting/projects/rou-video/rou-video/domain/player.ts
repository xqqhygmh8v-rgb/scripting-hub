// Domain layer: the player-session contract the UI renders against.
// The implementation lives in services/player-controls.ts; UI only
// ever sees this interface, never the service module.

import type { Episode } from "./types"

export type PlayerPhase = "idle" | "loading" | "ready" | "failed"

export interface PlayerSessionContract {
  videoId: string
  title: string
  episodes: Episode[]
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
  panelOpen: boolean
  inFullscreen: boolean
  readonly episodeIndex: number
  readonly currentEpisode: Episode | null
  readonly orientationPortrait: boolean | null
  subscribe(fn: () => void): () => void
  notify(): void
  syncPausedOutside(): void
  setPanelOpen(open: boolean): void
  attach(videoId: string): void
  detach(): void
  pressPlay(videoId: string): void
  refetch(): void
  playEpisode(id: string): void
  stepEpisode(delta: number): void
  probeCoverHint(cover: string): Promise<void>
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
