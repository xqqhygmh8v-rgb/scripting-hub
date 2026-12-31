import { Widget } from "scripting"
import { fileManager } from "../file_manager"
import { isVipTrack, Track } from "../models"
import { sessionGet, sessionRemove, sessionSet } from "../session_store"
import { PlayerLyrics } from "./lyrics"
import { STORAGE_KEYS } from "./types"

/**
 * Out-of-app surfaces: Lock Screen / Control Center Now Playing, remote
 * commands, and the widget snapshot in shared storage.
 */
export abstract class PlayerNowPlaying extends PlayerLyrics {
  /**
   * Publish widget/Lock Screen metadata immediately using local cover only.
   * Never waits on network cover download.
   */
  async publishNowPlayingFast(
    music?: Track | null,
    isPlaying?: boolean,
    queueIndex?: number,
  ): Promise<string> {
    if (this.nowPlayingDismissed && music !== null) {
      // Still allow explicit clear (music === null) after dismiss.
      if (music === undefined && !this.currentMusic) {
        sessionRemove(STORAGE_KEYS.nowPlaying)
        this.bumpSessionRev()
        this.reloadWidgets()
      }
      return ""
    }
    const track = music === undefined ? this.currentMusic : music
    if (!track) {
      this.snapshotGeneration += 1
      sessionRemove(STORAGE_KEYS.nowPlaying)
      this.bumpSessionRev()
      this.reloadWidgets()
      return ""
    }

    const index =
      typeof queueIndex === "number"
        ? queueIndex
        : this.currentMusic?.id === track.id
          ? this.currentIndex
          : this.queue.findIndex((t) => t.id === track.id)
    const effectiveIndex = index >= 0 ? index : this.currentIndex
    const loops = this.playMode === "repeat-all" || this.playMode === "shuffle"

    const generation = ++this.snapshotGeneration
    let coverPath = ""
    try {
      coverPath = await fileManager.findLocalWidgetCover(track.id)
    } catch {
      coverPath = ""
    }
    if (generation !== this.snapshotGeneration) return ""

    const playing =
      typeof isPlaying === "boolean"
        ? isPlaying
        : this.state === "playing" || this.state === "loading"

    sessionSet(STORAGE_KEYS.nowPlaying, {
      track_id: track.id || "",
      title: track.title || "未知歌曲",
      artist: track.artist || "未知艺人",
      album: track.album || "",
      cover_url: track.coverUrl ?? "",
      cover_path: coverPath,
      is_playing: playing,
      can_prev: loops || effectiveIndex > 0,
      can_next: loops || effectiveIndex < this.queue.length - 1,
      play_mode: this.playMode,
      is_vip: isVipTrack(track),
    })
    this.bumpSessionRev()
    this.reloadWidgets()
    return coverPath
  }
  protected async updateNowPlayingInfo() {
    const generation = ++this.nowPlayingGeneration
    if (this.nowPlayingDismissed) {
      try {
        MediaPlayer.nowPlayingInfo = null
        MediaPlayer.playbackState = MediaPlayerPlaybackState.stopped
      } catch {
        // ignore
      }
      return
    }
    const music = this.currentMusic
    if (!music) {
      MediaPlayer.nowPlayingInfo = null
      this.nowPlayingArtwork = null
      this.nowPlayingArtworkId = null
      return
    }

    const info: NowPlayingInfo = {
      title: music.title,
      artist: music.artist,
      albumTitle: music.album,
      playbackDuration: this.player?.duration || music.duration || 0,
      elapsedPlaybackTime: this.player?.currentTime || 0,
      playbackRate: this.state === "playing" ? 1 : 0,
    }

    // Artwork is resolved once per track (disk/network) and cached; the 500ms
// progress tick reuses the cached image instead of touching the filesystem.
    if (this.nowPlayingArtworkId !== music.id) {
      await this.resolveNowPlayingArtwork(music)
    }
    if (this.nowPlayingArtworkId === music.id && this.nowPlayingArtwork) {
      info.artwork = this.nowPlayingArtwork
    }

    // Bail if track or transport state changed while artwork was resolving.
    if (generation !== this.nowPlayingGeneration || this.currentMusic?.id !== music.id) return

    MediaPlayer.nowPlayingInfo = info
    // Keep in sync with setupMediaPlayerCommands — Lock Screen swipe-away needs stop.
    this.applyRemoteCommands()
  }

  /** Commands exposed to Lock Screen / Control Center / headphones. */
  protected applyRemoteCommands(): void {
    MediaPlayer.setAvailableCommands([
      "play",
      "pause",
      "stop",
      "togglePausePlay",
      "nextTrack",
      "previousTrack",
      "changePlaybackPosition",
      "seekForward",
      "seekBackward",
    ])
  }

  protected async resolveNowPlayingArtwork(music: Track): Promise<void> {
    try {
      // Prefer a local cover file so Lock Screen / Control Center can show artwork offline.
      let coverPath = fileManager.getCoverPath(music.id)
      if (!(await FileManager.exists(coverPath))) {
        const widgetPath = await fileManager.ensureWidgetCover(music.id, music.coverUrl)
        if (widgetPath) coverPath = widgetPath
      }
      let artwork: UIImage | null = null
      if (coverPath && (await FileManager.exists(coverPath))) {
        artwork = UIImage.fromFile(coverPath)
      } else if (music.coverUrl) {
        artwork = await UIImage.fromURL(music.coverUrl)
      }
      // Only commit if the track hasn't changed while we were loading.
      if (this.currentMusic?.id === music.id) {
        this.nowPlayingArtwork = artwork
        this.nowPlayingArtworkId = music.id
      }
    } catch {
      // artwork is optional; keep title/artist even if cover fails
      if (this.currentMusic?.id === music.id) {
        this.nowPlayingArtwork = null
        this.nowPlayingArtworkId = music.id
      }
    }
  }

  protected async saveNowPlayingToStorage() {
    if (this.nowPlayingDismissed) {
      this.snapshotGeneration += 1
      sessionRemove(STORAGE_KEYS.nowPlaying)
      this.bumpSessionRev()
      this.reloadWidgets()
      return
    }
    const music = this.currentMusic
    if (!music) {
      this.snapshotGeneration += 1
      sessionRemove(STORAGE_KEYS.nowPlaying)
      this.bumpSessionRev()
      this.reloadWidgets()
      return
    }

    // Fast path publishes immediately with whatever local cover exists (no network)
    // and returns the cover path it used. Capture its exact generation so a later
    // pause/skip cannot be overwritten by this older background cover task.
    const snapshotGeneration = this.snapshotGeneration + 1
    const fastCoverPath = await this.publishNowPlayingFast(music)
    if (snapshotGeneration !== this.snapshotGeneration) return

    let coverPath = ""
    try {
      // Home Screen widgets can only reliably read App Group paths.
      coverPath = await fileManager.ensureWidgetCover(music.id, music.coverUrl)
      if (coverPath && !(await FileManager.exists(coverPath))) coverPath = ""
    } catch {
      coverPath = ""
    }

    // Bail if the track/state changed while the cover was downloading.
    if (
      this.currentMusic?.id !== music.id ||
      snapshotGeneration !== this.snapshotGeneration
    ) return

    // The fast path already wrote + reloaded. Only re-publish (and reload again)
// when the background cover download produced a different path.
    if (coverPath === fastCoverPath) return

    const loops = this.playMode === "repeat-all" || this.playMode === "shuffle"
    sessionSet(STORAGE_KEYS.nowPlaying, {
      track_id: music.id || "",
      title: music.title || "未知歌曲",
      artist: music.artist || "未知艺人",
      album: music.album || "",
      cover_url: music.coverUrl ?? "",
      cover_path: coverPath,
      is_playing: this.state === "playing" || this.state === "loading",
      can_prev: loops || this.currentIndex > 0,
      can_next: loops || this.currentIndex < this.queue.length - 1,
      play_mode: this.playMode,
      is_vip: isVipTrack(music),
    })
    this.bumpSessionRev()
    this.reloadWidgets()
  }

  protected reloadWidgets() {
    // reloadAll already refreshes user-configured widgets; a single call avoids
// double timeline reloads on every now-playing update.
    try {
      Widget.reloadAll()
    } catch {
      // ignore
    }
  }

  protected setupMediaPlayerCommands() {
    this.applyRemoteCommands()
    MediaPlayer.commandHandler = (command: MediaPlayerRemoteCommand, event?: MediaPlayerRemoteCommandEvent) => {
      switch (command) {
        case "play":
          // After swipe-dismiss, ignore stale play until user starts in-app
          // (or re-enables via a fresh play() which clears the flag).
          if (this.nowPlayingDismissed && !this.currentMusic) break
          this.nowPlayingDismissed = false
          void this.play()
          break
        case "pause":
          void this.pause()
          break
        case "stop":
          // Lock Screen card swipe-away / Control Center stop.
          this.stop()
          break
        case "togglePausePlay":
          if (this.state === "playing" || this.state === "loading") void this.pause()
          else if (!this.nowPlayingDismissed) void this.play()
          break
        case "nextTrack":
          void this.next()
          break
        case "previousTrack":
          void this.previous()
          break
        case "changePlaybackPosition": {
          const pos = (event as MediaPlayerChangePlaybackPositionCommandEvent | undefined)
            ?.positionTime
          if (typeof pos === "number" && isFinite(pos) && pos >= 0) {
            this.seek(pos)
          }
          break
        }
        case "seekForward":
          this.seek(this.getCurrentTime() + 15)
          break
        case "seekBackward":
          this.seek(Math.max(0, this.getCurrentTime() - 15))
          break
      }
    }
  }
}
