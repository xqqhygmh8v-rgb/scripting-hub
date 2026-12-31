// Pure formatting / naming rules. No I/O, no UI, no runtime access,
// so these stay trivial to test and safe for any layer to import.

export function formatTime(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return "0:00"
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return m + ":" + (s < 10 ? "0" : "") + s
}

/** "歌名 - 歌手.mp3" -> { name: "歌名", artist: "歌手" } */
export function parseDownloadedFileName(fileName: string): {
  name: string
  artist: string
} {
  const base = fileName.replace(/\.mp3$/i, "")
  const parts = base.split(" - ")
  return {
    name: parts[0] || base,
    artist: parts.slice(1).join(" - "),
  }
}

export function downloadFileName(name: string, artist: string): string {
  const clean = (value: string) =>
    value.replace(/[\\/:*?"<>|]/g, " ").trim()
  return clean(name) + " - " + clean(artist || "未知歌手") + ".mp3"
}
