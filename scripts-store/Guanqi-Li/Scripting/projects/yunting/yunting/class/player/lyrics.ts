import { LyricLine } from "../netease/types"
import { fetchAmllLyrics } from "../netease/amll"
import { neteaseAPI } from "../netease/api"
import { mergeAmllWithOfficial } from "../netease/lyrics"
import { PlayerQueue } from "./queue"

/** Lyric loading for the current track (official first, AMLL upgrade). */
export abstract class PlayerLyrics extends PlayerQueue {
  getLyrics(): LyricLine[] {
    return this.currentMusic && this.lyricsMusicId === this.currentMusic.id ? this.lyrics : []
  }
  protected async loadLyrics(
    songId: number,
    resolveGeneration?: number,
    musicId = this.currentMusic?.id,
    lyricGeneration = this.lyricLoadGeneration,
  ) {
    if (!musicId) return
    const title = this.currentMusic?.title
    try {
      const lines = await neteaseAPI.lyrics(songId)
      if (
        lyricGeneration === this.lyricLoadGeneration &&
        (resolveGeneration == null || resolveGeneration === this.resolveGeneration) &&
        this.currentMusic?.id === musicId &&
        this.currentMusic?.neteaseId === songId
      ) {
        this.lyrics = lines
        this.lyricsMusicId = musicId
        this.listeners.forEach((l) => l.onLyricsChange?.(lines))
        // Lyrics arrive after the track starts, so the Lock Screen needs an
        // explicit nudge to replace its placeholder with a real line.
        this.notifyProgressObserver()
        // Publish the official lyrics immediately, then upgrade in the
        // background if AMLL has a richer word-timed document for this track.
        void this.upgradeLyricsFromAmll(songId, title, lines, {
          resolveGeneration,
          musicId,
          lyricGeneration,
        })
      }
    } catch {
      if (
        lyricGeneration === this.lyricLoadGeneration &&
        (resolveGeneration == null || resolveGeneration === this.resolveGeneration) &&
        this.currentMusic?.id === musicId &&
        this.currentMusic?.neteaseId === songId
      ) {
        this.lyrics = []
        this.lyricsMusicId = musicId
        this.listeners.forEach((l) => l.onLyricsChange?.([]))
      }
    }
  }

  /**
   * Replace the already-published official lyrics with an AMLL TTML document
   * when one exists. Runs detached so the first paint never waits on it, and
   * re-checks every generation guard before publishing because the user may
   * have skipped tracks in the meantime.
   */
  protected async upgradeLyricsFromAmll(
    songId: number,
    title: string | undefined,
    officialLines: LyricLine[],
    guards: { resolveGeneration?: number; musicId: string; lyricGeneration: number },
  ) {
    let amllLines: LyricLine[]
    try {
      amllLines = await fetchAmllLyrics(songId, title)
    } catch {
      return
    }
    if (amllLines.length === 0) return
    if (
      guards.lyricGeneration !== this.lyricLoadGeneration ||
      (guards.resolveGeneration != null && guards.resolveGeneration !== this.resolveGeneration) ||
      this.currentMusic?.id !== guards.musicId ||
      this.currentMusic?.neteaseId !== songId
    ) return
    // Another loader may have replaced the lyrics while the request was in
    // flight; only upgrade the exact set this call was started for.
    if (this.lyricsMusicId !== guards.musicId || this.lyrics !== officialLines) return
    const merged = mergeAmllWithOfficial(amllLines, officialLines)
    this.lyrics = merged
    this.listeners.forEach((l) => l.onLyricsChange?.(merged))
    // Better timing just arrived; let out-of-app surfaces resync.
    this.notifyProgressObserver()
  }
}
