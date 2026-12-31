// Service layer: orientation probes. The stream probe is only a
// fallback (HLS tracks often come back empty on iOS); the main path
// reads dimensions from the first local segment in prepareStream.

import { fetchBytes } from "../core"
import { runtime } from "../platform/runtime"

/** 探播放轨道判断竖向与否；探不到返回 null（不锁方向，封面兜底）。
 *  用 127.0.0.1 地址探，避开局域网地址的本地网络限制。 */
export async function probeStreamPortrait(
  stream: string,
): Promise<boolean | null> {
  try {
    if (!runtime.AVAsset) return null
    const local = stream.replace(/http:\/\/[^/]+/, "http://127.0.0.1")
    const tracks = await new runtime.AVAsset(local).loadTracks("video")
    if (!tracks.length) return null
    const size = await tracks[0].loadNaturalSize()
    let width = size.width
    let height = size.height
    try {
      const t = await tracks[0].loadPreferredTransform()
      if (Math.abs(t.b) > Math.abs(t.a)) { width = size.height; height = size.width }
    } catch { /* ignore */ }
    if (!width || !height) return null
    return height > width
  } catch {
    return null
  }
}

/** 封面宽高兜底（只单视频调用；剧集封面是海报不能代表每集）。 */
export async function probeCoverPortrait(
  cover: string,
): Promise<boolean | null> {
  if (!cover) return null
  try {
    const bytes = await fetchBytes(cover)
    let width = 0
    let height = 0
    if (bytes[0] === 0x89 && bytes[1] === 0x50) {
      // PNG IHDR
      const view = new DataView(bytes.buffer, bytes.byteOffset)
      width = view.getUint32(16)
      height = view.getUint32(20)
    } else {
      // JPEG SOF0/1/2
      let i = 2
      while (i + 9 < bytes.length) {
        if (bytes[i] !== 0xff) { i++; continue }
        const marker = bytes[i + 1]
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          height = (bytes[i + 5] << 8) | bytes[i + 6]
          width = (bytes[i + 7] << 8) | bytes[i + 8]
          break
        }
        const length = (bytes[i + 2] << 8) | bytes[i + 3]
        if (length < 2) break
        i += 2 + length
      }
    }
    if (width > 0 && height > 0) return height > width
    return null
  } catch {
    return null
  }
}
