import { Track } from "../models"
import { LyricLine } from "../netease/types"
import { sessionSet } from "../session_store"
import { runtimeOwnerId } from "../../platform/runtime"
import { PlayMode, PlayerEvent, PlayerState, STORAGE_KEYS } from "./types"

/**
 * Player core state + event bus + progress clock.
 *
 * The player is one stateful singleton whose parts (lease, session, queue,
 * lyrics, now-playing, playback, transport) all read and write the same
 * fields. It is split by responsibility into an inheritance chain in this
 * folder — base -> lease -> session -> queue -> lyrics -> now-playing ->
 * playback -> transport -> Player — so each file stays focused while the
 * runtime object, its field layout and its public API remain exactly one
 * class. Fields/methods are `protected` (not public API) so layers can
 * cooperate; outside code must only use the `player` singleton.
 */
export abstract class PlayerBase {
  protected player: AVPlayer | null = null
  protected sourceReady = false
  protected sourceGeneration = 0
  protected sourceMusicId: string | null = null
  protected currentMusic: Track | null = null
  protected queue: Track[] = []
  protected currentIndex = -1
  protected playMode: PlayMode = "sequential"
  protected state: PlayerState = "idle"
  protected listeners: PlayerEvent[] = []
  protected progressTimer: number | null = null
  protected initialized = false
  protected initPromise: Promise<void> | null = null
  protected lyrics: LyricLine[] = []
  /** Track identity for the currently exposed lyrics; prevents stale cross-runtime UI. */
  protected lyricsMusicId: string | null = null
  protected lyricLoadGeneration = 0
  /** play(music) may pre-cut over before its activation await; playMusic reuses it. */
  protected preparedMusicId: string | null = null
  protected preparedResolveGeneration = 0
  protected preparedLyricGeneration = 0
  protected resolveGeneration = 0
  protected snapshotGeneration = 0
  /** Indices played in shuffle mode, so "previous" walks the real history
   * instead of jumping to yet another random track. Most-recent last. */
  protected shuffleHistory: number[] = []
  /** Relative AVPlayer gain 0…1 (not system hardware volume). */
  protected volume = 1
  /** Cached Lock Screen artwork keyed by track id, so the 500ms progress tick
// doesn't hit the disk / network every time. Resolved once per track change. */
  protected nowPlayingArtwork: UIImage | null = null
  protected nowPlayingArtworkId: string | null = null
  protected nowPlayingGeneration = 0
  /** Cross-runtime playback lease (Home tab / script-run / widget intents). */
  protected leaseOwnerId = runtimeOwnerId()
  protected leaseToken = 0
  protected leaseWatchTimer: number | null = null
  protected yieldingForLease = false
  protected interruptionAttached = false

  protected lastSeenSessionRev = 0
  protected lastProgressPublishAt = 0
  /**
   * After remote/local stop, block MediaPlayer nowPlaying re-publish until the
   * user explicitly plays again. Prevents lease/hydrate ticks from resurrecting
   * the Lock Screen card right after swipe-away.
   */
  protected nowPlayingDismissed = false
  /**
   * Called after the current track changes. Endless-stream modes use this to
   * top up the queue. Registered rather than imported so the player keeps no
   * dependency on those modes.
   */
  protected trackAdvanceHook: (() => void) | null = null

  setTrackAdvanceHook(hook: (() => void) | null): void {
    this.trackAdvanceHook = hook
  }

  /**
   * Called on each progress tick and on transport changes, with the current
   * position. Used to drive out-of-app lyric surfaces. Registered rather than
   * imported so the player stays independent of them.
   */
  protected progressObserver:
    | ((track: Track | null, lyrics: LyricLine[], position: number, playing: boolean) => void)
    | null = null

  setProgressObserver(
    observer:
      | ((track: Track | null, lyrics: LyricLine[], position: number, playing: boolean) => void)
      | null,
  ): void {
    this.progressObserver = observer
  }

  protected notifyProgressObserver(): void {
    const observer = this.progressObserver
    if (!observer) return
    // Only the runtime that actually owns the audio may drive these surfaces,
    // otherwise two runtimes would fight over the same Live Activity.
    if (!this.holdsPlaybackLease()) return
    const track = this.currentMusic
    const positionValid = this.sourceReady && this.sourceMusicId === track?.id
    const position = positionValid ? this.player?.currentTime ?? 0 : 0
    try {
      observer(
        track,
        this.lyricsMusicId === track?.id ? this.lyrics : [],
        isFinite(position) ? position : 0,
        this.state === "playing",
      )
    } catch {
      // An observer must never break playback.
    }
  }

  on(events: PlayerEvent): () => void {
    this.listeners.push(events)
    return () => {
      this.listeners = this.listeners.filter((l) => l !== events)
    }
  }
  /**
   * Seconds actually listened of the current song. Only trusted when the local
   * AVPlayer really backs the current track — during a source swap its time
   * still belongs to the previous song.
   */
  protected listenedSeconds(): number {
    if (!this.sourceReady || this.sourceMusicId !== this.currentMusic?.id) return 0
    const time = this.player?.currentTime ?? 0
    if (!isFinite(time) || time <= 0) return 0
    const duration = this.trackDurationSeconds()
    return duration > 0 ? Math.min(time, duration) : time
  }

  /** Whole duration of the current song, for reporting a completed listen. */
  protected trackDurationSeconds(): number {
    const local = this.player?.duration ?? 0
    if (isFinite(local) && local > 0) return local
    const known = this.currentMusic?.duration ?? 0
    return isFinite(known) && known > 0 ? known : 0
  }

  getCurrentTime(): number {
    // Control paths (previous-seek threshold, MediaPlayer) must use the local
    // AVPlayer only. Cross-entry UI reads progress via readRemoteProgress().
    return this.player?.currentTime ?? 0
  }
  /** Track whose source currently backs AVPlayer time; null during source swaps. */
  getLocalProgressTrackId(): string | null {
    return this.sourceReady ? this.sourceMusicId : null
  }
  getDuration(): number {
    const local = this.player?.duration ?? 0
    if (isFinite(local) && local > 0) return local
    if (this.currentMusic?.duration && this.currentMusic.duration > 0) {
      return this.currentMusic.duration
    }
    return 0
  }
  protected setState(state: PlayerState) {
    this.state = state
    this.listeners.forEach((l) => l.onStateChange?.(state))
    // Reflect play/pause on out-of-app surfaces without waiting for a tick.
    this.notifyProgressObserver()
    if (state === "playing") MediaPlayer.playbackState = MediaPlayerPlaybackState.playing
    if (state === "paused") MediaPlayer.playbackState = MediaPlayerPlaybackState.paused
    if (state === "idle" || state === "error") {
      MediaPlayer.playbackState = MediaPlayerPlaybackState.stopped
    }
    if (state === "playing" || state === "loading") {
      this.refreshLeaseHeartbeat(true)
      if (state === "loading" && !this.sourceReady) {
        // currentMusic already points at the incoming track while AVPlayer may
        // still expose the previous source's time. Publish a stationary zero
        // snapshot rather than relabeling or extrapolating that stale position.
        if (this.holdsPlaybackLease() && this.currentMusic) {
          sessionSet(STORAGE_KEYS.progress, {
            track_id: this.currentMusic.id,
            current: 0,
            duration: this.currentMusic.duration || 0,
            playing: false,
            updatedAt: Date.now(),
          })
          this.lastProgressPublishAt = Date.now()
        }
      } else {
        this.publishProgressToSession(true)
      }
    } else if (state === "paused" || state === "idle" || state === "error") {
      this.refreshLeaseHeartbeat(false)
      // Mark remote progress as not playing so other UIs stop advancing.
      if (this.holdsPlaybackLease() && this.currentMusic) {
        const localMatches = this.sourceReady && this.sourceMusicId === this.currentMusic.id
        const current = localMatches ? this.player?.currentTime ?? 0 : 0
        let duration = localMatches ? this.player?.duration ?? 0 : 0
        if (!isFinite(duration) || duration <= 0) duration = this.currentMusic.duration || 0
        sessionSet(STORAGE_KEYS.progress, {
          track_id: this.currentMusic.id,
          current: isFinite(current) ? current : 0,
          duration: isFinite(duration) ? duration : 0,
          playing: false,
          updatedAt: Date.now(),
        })
        this.lastProgressPublishAt = Date.now()
      }
    }
  }

  protected isTimerRunning = false

  protected startProgressTimer(delayFirst = false) {
    this.stopProgressTimer()
    this.isTimerRunning = true
    const tick = () => {
      if (this.player && this.state === "playing") {
        this.listeners.forEach((l) =>
          l.onProgressChange?.(this.player!.currentTime, this.player!.duration),
        )
        this.publishProgressToSession(false)
        void this.updateNowPlayingInfo()
        this.notifyProgressObserver()
      }
      if (this.isTimerRunning) {
        this.progressTimer = setTimeout(tick, 500)
      }
    }
    if (delayFirst) {
      this.progressTimer = setTimeout(tick, 500)
    } else {
      tick()
    }
  }

  protected stopProgressTimer() {
    this.isTimerRunning = false
    if (this.progressTimer !== null) {
      clearTimeout(this.progressTimer)
      this.progressTimer = null
    }
  }
  // Cross-module surface implemented by the subclasses in this folder.
  // Declared here so every layer can call the others without import cycles;
  // the concrete Player in ../player.ts is the only instantiable class.
  protected abstract restoreSession(): void
  protected abstract applyPersistedSession(options: {
    emitWidget: boolean
    force: boolean
  }): boolean
  abstract hydrateFromStorage(): boolean
  abstract syncPlaybackLease(): void
  abstract holdsPlaybackLease(): boolean
  protected abstract bumpSessionRev(): void
  protected abstract claimPlaybackLease(): void
  protected abstract refreshLeaseHeartbeat(playing: boolean): void
  protected abstract yieldIfForeignLease(): boolean
  protected abstract yieldLocalPlayback(): void
  protected abstract activateExclusiveSession(): Promise<void>
  protected abstract deactivatePlaybackSession(): Promise<void>
  abstract play(music?: Track): Promise<void>
  abstract pause(): Promise<void>
  abstract stop(): void
  abstract next(options?: { waitForSource?: boolean; index?: number }): Promise<void>
  abstract previous(options?: { waitForSource?: boolean; index?: number }): Promise<void>
  abstract seek(time: number): void
  abstract getVolume(): number
  abstract setVolume(value: number): void
  protected abstract playMusic(
    music: Track,
    options?: { waitForSource?: boolean },
  ): Promise<void>
  protected abstract playAtIndex(
    index: number,
    options?: { waitForSource?: boolean },
    direction?: "forward" | "back",
  ): Promise<void>
  protected abstract failPlayback(music: Track, message: string): void
  protected abstract clearOnlineCacheQuietly(): Promise<void>
  protected abstract handlePlaybackEnded(): void
  protected abstract loadLyrics(
    songId: number,
    resolveGeneration?: number,
    musicId?: string,
    lyricGeneration?: number,
  ): Promise<void>
  protected abstract getNextIndex(): number
  protected abstract getPreviousIndex(): number
  protected abstract persistQueue(): void
  abstract setQueue(queue: Track[], startIndex?: number): void
  abstract setHistorySource(sourceId?: number): void
  abstract readRemoteProgress(): {
    current: number
    duration: number
    trackId: string
    playing: boolean
  } | null
  protected abstract publishProgressToSession(force?: boolean): void
  abstract publishNowPlayingFast(
    music?: Track | null,
    isPlaying?: boolean,
    queueIndex?: number,
  ): Promise<string>
  protected abstract updateNowPlayingInfo(): Promise<void>
  protected abstract saveNowPlayingToStorage(): Promise<void>
  protected abstract reloadWidgets(): void
  protected abstract applyRemoteCommands(): void
  protected abstract setupMediaPlayerCommands(): void
}
