// Service: owns the single AVPlayer instance.
// It executes playback commands; it does not decide what to play next.

import { runtime, type AVPlayerLike } from "../platform/runtime"

export class AudioPlayerService {
  private player: AVPlayerLike | null = null

  get isAvailable(): boolean {
    return !!runtime.AVPlayer
  }

  /**
   * Pause whatever is playing, switch to `source`, and play it.
   * Returns false when the player is unavailable or rejects the source,
   * so the caller can decide whether to refetch / give up.
   */
  tryPlay(source: string): boolean {
    if (!runtime.AVPlayer) return false
    if (!this.player) this.player = new runtime.AVPlayer()
    this.player.pause()
    if (!this.player.setSource(source)) return false
    this.player.play()
    return true
  }

  /** Returns the new paused state, or null when there is no player yet. */
  toggle(paused: boolean): boolean | null {
    if (!this.player) return null
    if (paused) { this.player.play(); return false }
    this.player.pause()
    return true
  }

  /** Seek to a 0..1 ratio; returns the new position in seconds. */
  seek(ratio: number, duration: number): number | null {
    if (!this.player || !duration) return null
    this.player.currentTime = ratio * duration
    return this.player.currentTime
  }

  snapshot(): { position: number; duration: number } {
    return {
      position: this.player?.currentTime || 0,
      duration: this.player?.duration || 0,
    }
  }
}
