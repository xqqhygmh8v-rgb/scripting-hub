import { Track } from "../models"
import { sessionGet, sessionSet } from "../session_store"
import { PlayerLease } from "./lease"
import { PlayMode, STORAGE_KEYS } from "./types"

/**
 * Persisted session sync: queue / current track / mode / progress shared
 * through storage so every runtime surface shows the same session.
 */
export abstract class PlayerSession extends PlayerLease {
  protected restoreSession() {
    this.applyPersistedSession({ emitWidget: true, force: true })
  }

  /**
   * Re-read queue / current track / mode from Storage.
   * Home tab and script-run are separate runtimes (two AVPlayer instances);
   * they share Storage for the same script. Call this on appear/resume so UI
   * metadata stays aligned after the other surface changed the session.
   * Does not steal live audio or auto-resume playback.
   * @returns true if in-memory session fields changed.
   */
  hydrateFromStorage(): boolean {
    // Always re-read App Group bus; force=false still updates when ids differ.
    return this.applyPersistedSession({ emitWidget: false, force: false })
  }

  protected applyPersistedSession(options: {
    emitWidget: boolean
    force: boolean
  }): boolean {
    const queue = sessionGet<Track[]>(STORAGE_KEYS.queue)
    const index = sessionGet<number>(STORAGE_KEYS.index)
    const music = sessionGet<Track>(STORAGE_KEYS.music)
    const mode = sessionGet<PlayMode>(STORAGE_KEYS.mode)
    const rev = this.readSessionRev()
    if (rev > 0) this.lastSeenSessionRev = rev

    let changed = false

    if (queue && queue.length > 0) {
      // Persisted index can be stale (queue trimmed elsewhere / corrupted
      // storage). Clamp into [0, length-1] so currentIndex never points past
      // the array — an out-of-range index breaks next/previous and can-next.
      const nextIndex =
        index === null
          ? Math.max(0, Math.min(this.currentIndex, queue.length - 1))
          : Math.max(0, Math.min(index, queue.length - 1))
      const queueChanged =
        options.force ||
        this.queue.length !== queue.length ||
        this.queue.some((t, i) => t.id !== queue[i]?.id)
      const indexChanged = this.currentIndex !== nextIndex
      if (queueChanged || indexChanged) {
        this.queue = queue
        this.currentIndex = nextIndex
        // Foreign queue rewrite invalidates local shuffle history indices.
        if (queueChanged) this.shuffleHistory = []
        changed = true
        this.listeners.forEach((l) => l.onQueueChange?.(queue))
      }
    }

    if (music) {
      const musicChanged = options.force || this.currentMusic?.id !== music.id
      if (musicChanged) {
        const previousMusicId = this.currentMusic?.id
        this.currentMusic = music
        if (previousMusicId !== music.id) {
          this.lyricLoadGeneration += 1
          this.lyrics = []
          this.lyricsMusicId = null
          this.listeners.forEach((l) => l.onLyricsChange?.([]))
          const lyricGeneration = this.lyricLoadGeneration
          void this.loadLyrics(music.neteaseId, undefined, music.id, lyricGeneration)
        }
        changed = true
        this.listeners.forEach((l) => l.onMusicChange?.(music))
      } else if (
        this.currentMusic &&
        (this.currentMusic.title !== music.title ||
          this.currentMusic.artist !== music.artist ||
          this.currentMusic.coverUrl !== music.coverUrl ||
          this.currentMusic.isFavorite !== music.isFavorite)
      ) {
        this.currentMusic = { ...this.currentMusic, ...music, id: this.currentMusic.id }
        changed = true
        this.listeners.forEach((l) => l.onMusicChange?.(this.currentMusic))
      }
    }

    if (mode && (options.force || this.playMode !== mode)) {
      if (mode !== "shuffle") this.shuffleHistory = []
      else if (this.playMode !== "shuffle") this.shuffleHistory = []
      this.playMode = mode
      changed = true
      this.listeners.forEach((l) => l.onPlayModeChange?.(mode))
    }

    if (options.emitWidget) {
      // Refresh widget snapshot from restored session.
      void this.saveNowPlayingToStorage()
    }
    return changed
  }
  /**
   * Shared progress for UIs whose local AVPlayer is not the audio owner.
   * When the snapshot was taken while playing, advance by wall-clock so the
   * bar keeps moving between file polls.
   */
  readRemoteProgress(): { current: number; duration: number; trackId: string; playing: boolean } | null {
    type Prog = {
      track_id?: string
      current?: number
      position?: number
      duration?: number
      playing?: boolean
      is_playing?: boolean
      updatedAt?: number
      progress_updated_at?: number
    }
    let snap = sessionGet<Prog>(STORAGE_KEYS.progress)
    // Fallback: fields embedded on now_playing (written by publishProgressToSession).
    if (!snap || (typeof snap.current !== "number" && typeof snap.position !== "number")) {
      const np = sessionGet<Prog>(STORAGE_KEYS.nowPlaying)
      if (np && (typeof np.position === "number" || typeof np.current === "number")) {
        snap = {
          track_id: np.track_id,
          current: typeof np.position === "number" ? np.position : np.current,
          duration: np.duration,
          playing: np.is_playing ?? np.playing,
          updatedAt: np.progress_updated_at ?? np.updatedAt,
        }
      }
    }
    if (!snap) return null
    const trackId = typeof snap.track_id === "string" ? snap.track_id : ""
    let current =
      typeof snap.current === "number" && isFinite(snap.current)
        ? snap.current
        : typeof snap.position === "number" && isFinite(snap.position)
          ? snap.position
          : 0
    let duration =
      typeof snap.duration === "number" && isFinite(snap.duration) && snap.duration > 0
        ? snap.duration
        : 0
    // Fill duration from hydrated current track when publisher lacked AVPlayer dur.
    if (duration <= 0 && this.currentMusic?.duration && this.currentMusic.duration > 0) {
      duration = this.currentMusic.duration
    }
    const playing = !!(snap.playing ?? snap.is_playing)
    const updatedAt =
      typeof snap.updatedAt === "number"
        ? snap.updatedAt
        : typeof snap.progress_updated_at === "number"
          ? snap.progress_updated_at
          : 0
    if (playing && updatedAt > 0) {
      const drift = Math.max(0, (Date.now() - updatedAt) / 1000)
      current += drift
    }
    if (duration > 0) current = Math.min(current, duration)
    current = Math.max(0, current)
    return { current, duration, trackId, playing }
  }

  protected publishProgressToSession(force = false): void {
    if (this.nowPlayingDismissed) return
    // If *this* runtime is audibly playing, publish regardless of lease bookkeeping
    // quirks — remote UIs only care that someone is writing the clock.
    const locallyActive = this.state === "playing" || this.state === "loading"
    if (!locallyActive && !force) return
    if (!locallyActive && force && !this.currentMusic) return

    const now = Date.now()
    // ~0.5s matches the progress timer; remote bar interpolates between writes.
    if (!force && now - this.lastProgressPublishAt < 450) return
    this.lastProgressPublishAt = now
    const music = this.currentMusic
    if (!music) return
    const current = this.player?.currentTime ?? 0
    let duration = this.player?.duration ?? 0
    if (!isFinite(duration) || duration <= 0) duration = music.duration || 0
    if (!isFinite(duration) || duration < 0) duration = 0
    const payload = {
      track_id: music.id,
      current: isFinite(current) ? Math.max(0, current) : 0,
      duration,
      playing: locallyActive,
      updatedAt: now,
    }
    sessionSet(STORAGE_KEYS.progress, payload)

    // Also stamp onto now_playing so a single file read can drive remote UI if
    // the dedicated progress key is missed for any reason.
    try {
      const np = sessionGet<Record<string, unknown>>(STORAGE_KEYS.nowPlaying)
      if (np && typeof np === "object") {
        sessionSet(STORAGE_KEYS.nowPlaying, {
          ...np,
          position: payload.current,
          duration: payload.duration || np.duration || 0,
          is_playing: payload.playing,
          progress_updated_at: now,
        })
      }
    } catch {
      // best-effort
    }
  }
}
