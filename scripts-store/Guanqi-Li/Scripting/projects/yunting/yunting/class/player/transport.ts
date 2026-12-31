import { database } from "../database"
import { fileManager } from "../file_manager"
import { Track } from "../models"
import { scrobble } from "../scrobble"
import { sessionRemove } from "../session_store"
import { PlayerPlayback } from "./playback"
import { STORAGE_KEYS } from "./types"

/** Transport controls and player initialization (AVPlayer + audio session). */
export abstract class PlayerTransport extends PlayerPlayback {
  async init(): Promise<void> {
    if (this.initialized) return
    if (this.initPromise) return this.initPromise

    this.initPromise = (async () => {
      await fileManager.init()
      await database.init()

      this.player = new AVPlayer()
      this.player.volume = this.volume
      this.player.onReadyToPlay = () => {
        if (
          this.sourceGeneration !== this.resolveGeneration ||
          this.sourceMusicId !== this.currentMusic?.id ||
          this.state !== "loading"
        ) return
        // Lost lease while resolving (another surface started playback).
        if (this.yieldIfForeignLease()) return
        if (!this.holdsPlaybackLease()) this.claimPlaybackLease()
        this.sourceReady = true
        // A source swap must begin at zero before any playing/state callback can
        // sample AVPlayer. Do not rely on the host's setSource reset semantics.
        if (this.player) {
          this.player.currentTime = 0
          this.player.volume = this.volume
        }
        const dur = this.player?.duration ?? 0
        this.listeners.forEach((l) => l.onProgressChange?.(0, isFinite(dur) ? dur : 0))
        this.setState("playing")
        this.player?.play()
        // Audio is genuinely starting now — this, not track selection, is what
        // NetEase's recent-play list should record.
        if (this.currentMusic) scrobble.markPlaying(this.currentMusic.neteaseId)
        if (isFinite(dur) && dur > 0) {
          if (this.currentMusic && (!this.currentMusic.duration || this.currentMusic.duration === 0)) {
            this.currentMusic = { ...this.currentMusic, duration: Math.round(dur) }
          }
        }
        this.startProgressTimer()
        this.publishProgressToSession(true)
        void this.updateNowPlayingInfo()
        void this.saveNowPlayingToStorage()
      }
      this.player.onEnded = () => this.handlePlaybackEnded()
      this.player.onError = (message) => {
        const music = this.currentMusic
        if (
          music &&
          this.sourceGeneration === this.resolveGeneration &&
          this.sourceMusicId === music.id
        ) this.failPlayback(music, `播放失败：${message}`)
      }

      // Do not mixWithOthers: a second MeloX runtime claiming playback should
      // interrupt the previous owner's AVPlayer via the audio session.
      SharedAudioSession.setCategory("playback", ["allowBluetoothA2DP", "allowAirPlay"])
      SharedAudioSession.setActive(true)
      this.attachInterruptionListener()
      this.setupMediaPlayerCommands()
      this.restoreSession()
      this.startLeaseWatch()
      this.initialized = true
    })()

    try {
      await this.initPromise
    } finally {
      this.initPromise = null
    }
  }
  async play(music?: Track): Promise<void> {
    // New play session — allow Lock Screen / CC Now Playing again.
    this.nowPlayingDismissed = false
    // Claim exclusive lease before any audio so other MeloX runtimes yield.
    this.hydrateFromStorage()
    if (music && this.currentMusic?.id !== music.id) {
      // Public play(music) has an await before playMusic(). Cut over lyric
      // identity now so the previous request cannot commit during activation.
      this.resolveGeneration += 1
      this.lyricLoadGeneration += 1
      this.sourceReady = false
      this.sourceMusicId = null
      this.stopProgressTimer()
      this.currentMusic = music
      this.lyrics = []
      this.lyricsMusicId = null
      this.listeners.forEach((l) => l.onLyricsChange?.([]))
      this.listeners.forEach((l) => l.onMusicChange?.(music))
      this.preparedMusicId = music.id
      this.preparedResolveGeneration = this.resolveGeneration
      this.preparedLyricGeneration = this.lyricLoadGeneration
    }
    const requestedMusicId = music?.id
    const requestedResolveGeneration = music ? this.resolveGeneration : 0
    const requestedLyricGeneration = music ? this.lyricLoadGeneration : 0
    this.claimPlaybackLease()
    await this.activateExclusiveSession()
    if (
      requestedMusicId &&
      (this.currentMusic?.id !== requestedMusicId ||
        this.resolveGeneration !== requestedResolveGeneration ||
        this.lyricLoadGeneration !== requestedLyricGeneration)
    ) return
    this.applyRemoteCommands()

    if (music) {
      // Single-track play: queue becomes just this song (not the surrounding list),
      // so any previous playlist attribution no longer applies.
      this.setHistorySource(0)
      this.setQueue([music], 0)
      await this.playAtIndex(0)
    } else if (this.state === "paused") {
      if (!this.sourceReady && this.currentMusic) {
        await this.playMusic(this.currentMusic)
      } else {
        if (!this.holdsPlaybackLease()) this.claimPlaybackLease()
        this.player?.play()
        this.setState("playing")
        this.startProgressTimer()
        this.publishProgressToSession(true)
        void this.updateNowPlayingInfo()
        void this.saveNowPlayingToStorage()
      }
    } else if (this.currentMusic) {
      await this.playMusic(this.currentMusic)
    }
  }

  async pause(): Promise<void> {
    // Claim lease as paused so the other runtime (Home/script/widget) sees a
    // foreign owner and yields its AVPlayer — otherwise dual-entry pause only
    // stops the local instance while the other keeps sounding.
    this.claimPlaybackLease()
    this.refreshLeaseHeartbeat(false)
    if (this.state === "loading") this.resolveGeneration += 1
    this.player?.pause()
    this.setState("paused")
    this.stopProgressTimer()
    MediaPlayer.playbackState = MediaPlayerPlaybackState.paused
    void this.updateNowPlayingInfo()
    void this.saveNowPlayingToStorage()
  }

  stop(): void {
    // End the Now Playing session (Lock Screen swipe-away / remote stop).
    this.nowPlayingDismissed = true
    // Claim lease as not-playing so Home/script/widget yield and UI clears.
    this.claimPlaybackLease()
    this.refreshLeaseHeartbeat(false)
    // Report what was listened to before tearing the session down.
    scrobble.finishTrack(this.listenedSeconds())
    // Tear down out-of-app surfaces; there is no longer anything playing.
    this.progressObserver?.(null, [], 0, false)
    // Invalidate source/lyrics work that could otherwise commit after stop.
    this.resolveGeneration += 1
    this.snapshotGeneration += 1
    this.sourceReady = false
    this.sourceMusicId = null
    this.stopProgressTimer()
    try {
      this.player?.pause()
      this.player?.stop()
    } catch {
      // best-effort
    }
    // Clear current track *before* setState so idle path cannot republish progress.
    this.currentMusic = null
    this.lyrics = []
    this.setState("idle")
    this.listeners.forEach((l) => l.onMusicChange?.(null))
    this.listeners.forEach((l) => l.onLyricsChange?.([]))
    // Drop persisted "current" so hydrate/lease polls do not revive a session.
    // Queue is kept so the user can resume from the same list later.
    sessionRemove(STORAGE_KEYS.music)
    sessionRemove(STORAGE_KEYS.progress)
    sessionRemove(STORAGE_KEYS.nowPlaying)
    this.bumpSessionRev()
    // System Lock Screen dismiss: stopped + cleared info + no remote commands +
    // deactivated playback session (notify others).
    try {
      MediaPlayer.playbackState = MediaPlayerPlaybackState.stopped
      MediaPlayer.nowPlayingInfo = null
      MediaPlayer.setAvailableCommands([])
    } catch {
      // ignore
    }
    this.nowPlayingArtwork = null
    this.nowPlayingArtworkId = null
    void this.deactivatePlaybackSession()
    void this.saveNowPlayingToStorage()
    void this.clearOnlineCacheQuietly()
  }
  async next(options?: { waitForSource?: boolean; index?: number }): Promise<void> {
    const nextIndex =
      typeof options?.index === "number" ? options.index : this.getNextIndex()
    if (nextIndex !== -1) await this.playAtIndex(nextIndex, options, "forward")
  }

  async previous(options?: { waitForSource?: boolean; index?: number }): Promise<void> {
    // If a concrete index is provided (widget optimistic skip), honor it. The
    // widget derived it from peekPrevious(), which already popped shuffle history.
    if (typeof options?.index === "number") {
      await this.playAtIndex(options.index, options, "back")
      return
    }
    if (this.getCurrentTime() > 3) {
      this.seek(0)
      return
    }
    const prevIndex = this.getPreviousIndex()
    if (prevIndex !== -1) await this.playAtIndex(prevIndex, options, "back")
  }

  seek(time: number): void {
    if (!this.player || !this.sourceReady || this.sourceMusicId !== this.currentMusic?.id) return
    this.stopProgressTimer()
    this.player.currentTime = time
    this.listeners.forEach((l) => l.onProgressChange?.(time, this.player!.duration))
    if (this.state === "playing") this.startProgressTimer(true)
  }

  getVolume(): number {
    return this.player?.volume ?? this.volume
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value))
    if (this.player) this.player.volume = this.volume
  }
}
