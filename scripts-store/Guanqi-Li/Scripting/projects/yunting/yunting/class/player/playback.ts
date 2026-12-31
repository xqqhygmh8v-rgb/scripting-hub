import { authStore } from "../auth_store"
import { database } from "../database"
import { fileManager } from "../file_manager"
import { Track } from "../models"
import { neteaseAPI } from "../netease/api"
import { scrobble } from "../scrobble"
import { sessionSet } from "../session_store"
import { PlayerNowPlaying } from "./now-playing"
import { friendlyPlaybackError, STORAGE_KEYS } from "./types"

/**
 * Source resolution and playback start: local file vs remote stream,
 * generation guards against stale resolves, scrobble reporting.
 */
export abstract class PlayerPlayback extends PlayerNowPlaying {
  protected async playMusic(
    music: Track,
    options?: { waitForSource?: boolean },
  ): Promise<void> {
    // Invalidate old source/lyric work synchronously. No previous-track result
    // may commit while lease/session activation for the new track is awaiting.
    const prepared =
      this.preparedMusicId === music.id &&
      this.preparedResolveGeneration === this.resolveGeneration &&
      this.preparedLyricGeneration === this.lyricLoadGeneration
    const generation = prepared ? this.resolveGeneration : ++this.resolveGeneration
    const lyricGeneration = prepared ? this.lyricLoadGeneration : ++this.lyricLoadGeneration
    this.preparedMusicId = null
    this.preparedResolveGeneration = 0
    this.preparedLyricGeneration = 0
    // Sample the outgoing song's played position BEFORE invalidating the
    // source, otherwise every skip would be reported as zero seconds.
    const outgoingSeconds = this.listenedSeconds()
    this.sourceReady = false
    this.sourceMusicId = null
    this.stopProgressTimer()
    void scrobble.beginTrack(music.neteaseId, this.historySourceId, outgoingSeconds)
    this.currentMusic = music
    try {
      this.trackAdvanceHook?.()
    } catch {
      // A misbehaving hook must never break playback.
    }
    this.lyrics = []
    this.lyricsMusicId = null
    this.listeners.forEach((l) => l.onLyricsChange?.([]))
    this.listeners.forEach((l) => l.onMusicChange?.(music))

    // Take ownership before resolving audio so Home/script/widget cannot dual-play.
    this.nowPlayingDismissed = false
    this.claimPlaybackLease()
    await this.activateExclusiveSession()
    this.applyRemoteCommands()

    // Authentication is sampled only after the synchronous generation/identity cutover.
    const authBaseline = await authStore.snapshot()
    if (generation !== this.resolveGeneration || !this.holdsPlaybackLease()) return
    this.sourceReady = false
    this.sourceMusicId = null
    this.setState("loading")
    sessionSet(STORAGE_KEYS.music, music)
    sessionSet(STORAGE_KEYS.index, this.currentIndex)
    this.bumpSessionRev()

    // WidgetKit often defers reloads until the App Intent finishes. Publish local
    // metadata first so Home Screen can flip title/art before audio resolves.
    await this.publishNowPlayingFast(music, true, this.currentIndex)
    if (generation !== this.resolveGeneration || this.currentMusic?.id !== music.id) return
    void this.saveNowPlayingToStorage()
    void this.loadLyrics(music.neteaseId, generation, music.id, lyricGeneration)

    const waitForSource = options?.waitForSource !== false
    const resolveAndPlay = async () => {
      // Drop previous online stream leftovers before resolving a new source.
      await this.clearOnlineCacheQuietly()
      if (generation !== this.resolveGeneration || this.currentMusic?.id !== music.id) return

      let audioUrl: string | undefined
      let isLocalFile = false

      if (music.isDownloaded) {
        const localPath = await fileManager.findAudioPath(music.id)
        if (localPath) {
          audioUrl = localPath
          isLocalFile = true
        }
      }

      if (!audioUrl) {
        try {
          const source = await neteaseAPI.playbackSource(
            music.neteaseId,
            undefined,
            authBaseline,
          )
          const currentAuth = await authStore.snapshot()
          if (
            generation !== this.resolveGeneration ||
            currentAuth.token !== authBaseline.token ||
            !this.holdsPlaybackLease()
          ) return
          audioUrl = source.url
          // Keep remote URL only in memory for this session — never as library cache.
          if (this.currentMusic?.id === music.id) {
            this.currentMusic = { ...music, audioUrl: undefined }
          }
        } catch (error) {
          if (generation !== this.resolveGeneration) return
          this.failPlayback(music, friendlyPlaybackError(error))
          return
        }
      }

      const finalAuth = await authStore.snapshot()
      if (
        generation !== this.resolveGeneration ||
        this.currentMusic?.id !== music.id ||
        finalAuth.token !== authBaseline.token ||
        !this.holdsPlaybackLease()
      ) return

      if (!audioUrl) {
        this.failPlayback(music, "无可用播放地址")
        return
      }

      this.sourceGeneration = generation
      this.sourceMusicId = music.id
      const success = this.player?.setSource(audioUrl)
      if (!success) {
        this.failPlayback(music, "加载音频失败")
        return
      }

      try {
        // Online plays must not persist remote stream URLs into the library DB.
        await database.upsertTrack({
          ...music,
          audioUrl: isLocalFile ? audioUrl : undefined,
          isDownloaded: isLocalFile ? true : music.isDownloaded,
        })
        await database.updatePlayCount(music.id)
      } catch {
        // local stats are optional
      }
    }

    if (waitForSource) {
      await resolveAndPlay()
    } else {
      // Long-lived UI runtimes may choose optimistic return. Short-lived Widget
      // intents now wait explicitly and no longer use this branch.
      void resolveAndPlay().catch((error) => {
        if (generation === this.resolveGeneration) {
          this.failPlayback(music, friendlyPlaybackError(error))
        }
      })
    }
  }

  protected failPlayback(music: Track, message: string) {
    if (this.currentMusic?.id !== music.id) return
    this.sourceReady = false
    this.sourceMusicId = null
    this.setState("error")
    this.stopProgressTimer()
    MediaPlayer.playbackState = MediaPlayerPlaybackState.paused
    this.listeners.forEach((l) => l.onError?.(`「${music.title}」${message}`))
    void this.updateNowPlayingInfo()
    void this.saveNowPlayingToStorage()
  }

  protected async clearOnlineCacheQuietly() {
    try {
      await fileManager.clearOnlinePlaybackCache()
    } catch {
      // best-effort
    }
  }
  protected async playAtIndex(
    index: number,
    options?: { waitForSource?: boolean },
    direction?: "forward" | "back",
  ): Promise<void> {
    if (index >= 0 && index < this.queue.length) {
      // In shuffle, remember where we came from so previous() can retrace the
      // real listening order instead of jumping to a fresh random track.
      if (this.playMode === "shuffle") {
        if (direction === "forward" && this.currentIndex >= 0) {
          this.shuffleHistory.push(this.currentIndex)
          if (this.shuffleHistory.length > 200) this.shuffleHistory.shift()
        } else if (direction === "back") {
          // Consume the history entry we just retraced to (the topmost valid
          // one, matching getPreviousIndex) so repeated back-taps walk further.
          for (let i = this.shuffleHistory.length - 1; i >= 0; i--) {
            if (this.shuffleHistory[i] === index) {
              this.shuffleHistory.splice(i, 1)
              break
            }
          }
        }
      }
      this.currentIndex = index
      sessionSet(STORAGE_KEYS.index, index)
      this.bumpSessionRev()
      await this.playMusic(this.queue[index], options)
    }
  }

  protected handlePlaybackEnded() {
    this.stopProgressTimer()
    if (this.playMode === "repeat-one") {
      // A repeat counts as a completed listen, then immediately reopens the
      // same song so the next loop reports too.
      const track = this.currentMusic
      if (track) {
        scrobble.finishTrack(this.trackDurationSeconds())
        void scrobble.beginTrack(track.neteaseId, this.historySourceId, 0)
        scrobble.markPlaying(track.neteaseId)
      }
      this.player?.play()
      this.startProgressTimer()
      this.publishProgressToSession(true)
      return
    }
    // A natural finish reports the whole duration rather than the sampled
    // position, which can stop slightly short of the end.
    scrobble.finishTrack(this.trackDurationSeconds())
    const nextIndex = this.getNextIndex()
    if (nextIndex !== -1) {
      void this.playAtIndex(nextIndex, undefined, "forward")
    } else {
      this.setState("paused")
      MediaPlayer.playbackState = MediaPlayerPlaybackState.paused
      void this.clearOnlineCacheQuietly()
    }
  }
}
