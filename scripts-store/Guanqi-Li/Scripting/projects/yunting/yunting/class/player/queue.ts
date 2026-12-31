import { Track } from "../models"
import { sessionSet } from "../session_store"
import { PlayerSession } from "./session"
import { PlayMode, PlayerState, STORAGE_KEYS } from "./types"

/** Queue, play mode and shuffle-history rules. */
export abstract class PlayerQueue extends PlayerSession {
  /** Peek the track/index that next() would play (no side effects). */
  peekNext(): { index: number; track: Track } | null {
    const index = this.getNextIndex()
    if (index < 0 || index >= this.queue.length) return null
    const track = this.queue[index]
    return track ? { index, track } : null
  }

  /**
   * Peek previous skip target. `seekToStart` means previous() would only restart
   * the current track (currentTime > 3).
   */
  peekPrevious(): { index: number; track: Track; seekToStart: boolean } | null {
    if (this.getCurrentTime() > 3) {
      if (!this.currentMusic || this.currentIndex < 0) return null
      return { index: this.currentIndex, track: this.currentMusic, seekToStart: true }
    }
    const index = this.getPreviousIndex()
    if (index < 0 || index >= this.queue.length) return null
    const track = this.queue[index]
    return track ? { index, track, seekToStart: false } : null
  }

  /**
   * Bumped whenever the queue is wholly replaced (not when it is appended to or
   * edited). Endless-stream modes watch this to notice the user starting some
   * unrelated playback.
   */
  protected queueEpoch = 0

  /** Identity of the current queue; changes only on a full replacement. */
  getQueueEpoch(): number {
    return this.queueEpoch
  }

  setQueue(queue: Track[], startIndex = 0): void {
    this.queue = queue
    this.currentIndex = startIndex
    this.queueEpoch += 1
    // A new queue invalidates any shuffle history (old indices point elsewhere).
    this.shuffleHistory = []
    sessionSet(STORAGE_KEYS.queue, queue)
    sessionSet(STORAGE_KEYS.index, startIndex)
    this.bumpSessionRev()
    this.listeners.forEach((l) => l.onQueueChange?.(queue))
  }

  /**
   * Append tracks to the end of the queue without disturbing playback or the
   * current index. Used by endless streams (personal FM) to extend the queue.
   */
  appendToQueue(tracks: Track[]): void {
    if (tracks.length === 0) return
    this.queue = [...this.queue, ...tracks]
    // Appending never shifts existing indices, so shuffle history stays valid.
    this.persistQueue()
    this.listeners.forEach((l) => l.onQueueChange?.(this.queue))
    void this.saveNowPlayingToStorage()
  }

  /** Insert after the current track without starting playback. */
  enqueueNext(music: Track): void {
    const insertIndex = this.currentIndex < 0 ? this.queue.length : this.currentIndex + 1
    this.queue.splice(insertIndex, 0, music)
    // Keep shuffle history valid: entries at/after the insertion point shift +1.
    this.shuffleHistory = this.shuffleHistory.map((i) => (i >= insertIndex ? i + 1 : i))
    this.persistQueue()
    // Queue grew after the current track → widget can_next may have flipped.
    void this.saveNowPlayingToStorage()
  }

  /** Insert after current and start playing immediately. */
  async playNext(music: Track): Promise<void> {
    const insertIndex = this.currentIndex < 0 ? 0 : this.currentIndex + 1
    this.queue.splice(insertIndex, 0, music)
    this.shuffleHistory = this.shuffleHistory.map((i) => (i >= insertIndex ? i + 1 : i))
    if (this.playMode === "shuffle" && this.currentIndex >= 0) {
      this.shuffleHistory.push(this.currentIndex)
    }
    this.currentIndex = insertIndex
    this.persistQueue()
    await this.playMusic(music)
  }

  /**
   * Replace the queue and start playing. `sourceId` is the playlist/album the
   * list came from; it is reported with playback logs so NetEase can attribute
   * the listen. Omit it for ad-hoc lists.
   */
  async playTracks(tracks: Track[], startIndex = 0, sourceId?: number): Promise<void> {
    if (tracks.length === 0) return
    this.nowPlayingDismissed = false
    this.setHistorySource(sourceId)
    this.setQueue(tracks, startIndex)
    await this.playAtIndex(startIndex)
  }

  async playQueueIndex(index: number): Promise<void> {
    await this.playAtIndex(index, undefined, "forward")
  }

  removeFromQueue(index: number): void {
    if (index < 0 || index >= this.queue.length) return
    // Queue indices shift on removal; drop shuffle history rather than remap it.
    this.shuffleHistory = []
    const removingCurrent = index === this.currentIndex
    this.queue.splice(index, 1)
    if (this.queue.length === 0) {
      this.currentIndex = -1
      this.persistQueue()
      this.stop()
      return
    }
    if (index < this.currentIndex) {
      this.currentIndex -= 1
    } else if (removingCurrent) {
      // Stay on the same slot (now the next track), or clamp to end.
      if (this.currentIndex >= this.queue.length) this.currentIndex = this.queue.length - 1
      this.persistQueue()
      void this.playAtIndex(this.currentIndex)
      return
    }
    this.persistQueue()
    // Removing a track before/after current shifts can_prev/can_next on the widget.
    void this.saveNowPlayingToStorage()
  }

  clearQueue(keepCurrent = true): void {
    this.shuffleHistory = []
    if (keepCurrent && this.currentMusic && this.currentIndex >= 0) {
      this.queue = [this.currentMusic]
      this.currentIndex = 0
    } else {
      this.queue = []
      this.currentIndex = -1
      this.stop()
    }
    this.persistQueue()
  }

  protected persistQueue() {
    sessionSet(STORAGE_KEYS.queue, this.queue)
    sessionSet(STORAGE_KEYS.index, this.currentIndex)
    this.bumpSessionRev()
    this.listeners.forEach((l) => l.onQueueChange?.(this.queue))
  }

  setPlayMode(mode: PlayMode): void {
    // Leaving shuffle drops its history; entering fresh shuffle starts clean.
    if (mode !== "shuffle") this.shuffleHistory = []
    else if (this.playMode !== "shuffle") this.shuffleHistory = []
    this.playMode = mode
    sessionSet(STORAGE_KEYS.mode, mode)
    this.bumpSessionRev()
    this.listeners.forEach((l) => l.onPlayModeChange?.(mode))
    void this.saveNowPlayingToStorage()
  }

  getState(): PlayerState {
    return this.state
  }
  getCurrentMusic(): Track | null {
    return this.currentMusic
  }
  getQueue(): Track[] {
    return this.queue
  }
  getPlayMode(): PlayMode {
    return this.playMode
  }
  getCurrentIndex(): number {
    return this.currentIndex
  }
  /**
   * Playlist/album id the current queue came from, reported alongside playback
   * logs so NetEase can attribute the listen to its source.
   */
  protected historySourceId = 0

  /** Record where the upcoming queue came from. 0 means "no known source". */
  setHistorySource(sourceId?: number): void {
    this.historySourceId = Number.isFinite(sourceId) && (sourceId ?? 0) > 0 ? sourceId! : 0
  }
  /**
   * Reflect a favorite toggle made elsewhere into the in-memory queue + current
   * track so player-driven UI (now playing star, queue rows) stays consistent
   * without a reload. Fires onMusicChange when the current track is affected.
   */
  setFavoriteFlag(id: string, favorite: boolean): void {
    let currentChanged = false
    for (let i = 0; i < this.queue.length; i++) {
      const t = this.queue[i]
      if (t.id === id && t.isFavorite !== favorite) {
        this.queue[i] = { ...t, isFavorite: favorite }
        if (i === this.currentIndex) currentChanged = true
      }
    }
    if (this.currentMusic?.id === id && this.currentMusic.isFavorite !== favorite) {
      this.currentMusic = { ...this.currentMusic, isFavorite: favorite }
      currentChanged = true
    }
    if (currentChanged) {
      this.listeners.forEach((l) => l.onMusicChange?.(this.currentMusic))
    }
  }
  protected getNextIndex(): number {
    if (this.queue.length === 0) return -1
    if (this.playMode === "shuffle") {
      if (this.queue.length === 1) return 0
      let idx = this.currentIndex
      while (idx === this.currentIndex) {
        idx = Math.floor(Math.random() * this.queue.length)
      }
      return idx
    }
    if (this.currentIndex < this.queue.length - 1) return this.currentIndex + 1
    if (this.playMode === "repeat-all") return 0
    return -1
  }

  protected getPreviousIndex(): number {
    if (this.queue.length === 0) return -1
    if (this.playMode === "shuffle") {
      // Retrace real listening history; only fall back to a fresh random pick
      // when nothing has been played yet this shuffle session.
      for (let i = this.shuffleHistory.length - 1; i >= 0; i--) {
        const candidate = this.shuffleHistory[i]
        if (candidate >= 0 && candidate < this.queue.length) return candidate
      }
      return this.getNextIndex()
    }
    if (this.currentIndex > 0) return this.currentIndex - 1
    if (this.playMode === "repeat-all") return this.queue.length - 1
    return -1
  }
}
