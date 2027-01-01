// Service: 本地获取视频真实尺寸，决定全屏横竖方向。
//
// 播放链接本身没有宽高，AVAsset 探 HLS 轨道在 iOS 上经常返回
// 空（rou-video v2.1.0 实测），所以把清单和第一片分片拉回本地，
// 直接解 TS 里 H.264 SPS 的真实宽高（与 rou-video 同款解析）。
// 本站分片是 AES-128 加密的（清单带 EXT-X-KEY），拉回来的
// 分片必须先按清单的密钥/IV 解密才是 TS，否则解析必失败、
// 横屏永远转不过去（v1.8.3 真机实测根因）。
// 清单若带 RESOLUTION 直接用；探不到返回 null，上层再退回
// AVAsset 探测。

import { aesCbcDecryptBytes } from "../aes"

class BitReader {
  private pos = 0
  constructor(private bytes: Uint8Array) {}
  bit(): number {
    const byte = this.bytes[this.pos >> 3]
    if (byte === undefined) throw new Error("eof")
    const value = (byte >> (7 - (this.pos & 7))) & 1
    this.pos++
    return value
  }
  bits(count: number): number {
    let value = 0
    for (let i = 0; i < count; i++) value = (value << 1) | this.bit()
    return value
  }
  ue(): number {
    let zeros = 0
    while (this.bit() === 0) {
      zeros++
      if (zeros > 31) throw new Error("ue too long")
    }
    return (1 << zeros) - 1 + (zeros ? this.bits(zeros) : 0)
  }
  se(): number {
    const value = this.ue()
    return value % 2 ? (value + 1) / 2 : -value / 2
  }
}

function parseSps(nal: Uint8Array): { width: number; height: number } | null {
  try {
    // RBSP 去转义：00 00 03 -> 00 00
    const rbsp: number[] = []
    for (let i = 1; i < nal.length; i++) {
      if (i >= 2 && nal[i] === 3 && nal[i - 1] === 0 && nal[i - 2] === 0) {
        continue
      }
      rbsp.push(nal[i])
    }
    const r = new BitReader(new Uint8Array(rbsp))
    const profile = r.bits(8)
    r.bits(8)  // constraint flags
    r.bits(8)  // level
    r.ue()     // sps id
    let chroma = 1
    if ([100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135]
        .includes(profile)) {
      chroma = r.ue()
      if (chroma === 3) r.bit()
      r.ue(); r.ue()          // bit depth luma/chroma minus8
      r.bit()                 // qpprime
      if (r.bit()) {          // seq scaling matrix present：逐个跳过
        const count = chroma !== 3 ? 8 : 12
        for (let i = 0; i < count; i++) {
          if (!r.bit()) continue
          const size = i < 6 ? 16 : 64
          let last = 8
          let next = 8
          for (let j = 0; j < size; j++) {
            if (next !== 0) {
              const delta = r.se()
              next = (last + delta + 256) % 256
            }
            last = next === 0 ? last : next
          }
        }
      }
    }
    r.ue()                    // log2 max frame num minus4
    const pocType = r.ue()
    if (pocType === 0) r.ue()
    else if (pocType === 1) {
      r.bit(); r.se(); r.se()
      const cycles = r.ue()
      for (let i = 0; i < cycles; i++) r.se()
    }
    r.ue()                    // max num ref frames
    r.bit()                   // gaps
    const widthMbs = r.ue() + 1
    const heightMap = r.ue() + 1
    const frameMbsOnly = r.bit()
    if (!frameMbsOnly) r.bit()
    r.bit()                   // direct 8x8
    let cropLeft = 0, cropRight = 0, cropTop = 0, cropBottom = 0
    if (r.bit()) {
      cropLeft = r.ue(); cropRight = r.ue()
      cropTop = r.ue(); cropBottom = r.ue()
    }
    const subWidth = chroma === 1 || chroma === 2 ? 2 : 1
    const subHeight = chroma === 1 ? 2 : 1
    const cropUnitX = chroma === 0 ? 1 : subWidth
    const cropUnitY = chroma === 0 ? 2 - frameMbsOnly
      : subHeight * (2 - frameMbsOnly)
    const width = widthMbs * 16 - (cropLeft + cropRight) * cropUnitX
    const height = (2 - frameMbsOnly) * heightMap * 16 -
      (cropTop + cropBottom) * cropUnitY
    if (width < 16 || height < 16 || width > 7680 || height > 7680) {
      return null
    }
    return { width, height }
  } catch {
    return null
  }
}

/** 从 TS 分片里找 H.264 视频轨的 SPS，读真实宽高。找不到返回 null。 */
export function parseTsDimensions(
  ts: Uint8Array,
): { width: number; height: number } | null {
  if (ts.length < 188 || ts[0] !== 0x47) return null
  // 先找 PMT 里的视频 PID（stream_type 0x1b = H.264）
  let pmtPid = -1
  let videoPid = -1
  const payloadOf = (pkt: Uint8Array): Uint8Array | null => {
    const adaptation = (pkt[3] >> 4) & 3
    if (adaptation === 0 || adaptation === 2) return null
    let offset = 4
    if (adaptation === 3) offset += 1 + pkt[4]
    return offset < 188 ? pkt.subarray(offset) : null
  }
  for (let off = 0; off + 188 <= ts.length && videoPid < 0; off += 188) {
    const pkt = ts.subarray(off, off + 188)
    if (pkt[0] !== 0x47) continue
    const pid = ((pkt[1] & 0x1f) << 8) | pkt[2]
    const payload = payloadOf(pkt)
    if (!payload) continue
    if (pid === 0 && pmtPid < 0) {
      // PAT：pointer_field 后是表，找第一个节目条目的 PMT PID
      let p = 1 + payload[0]
      if (payload[p] !== 0x00) continue
      const sectionLength = ((payload[p + 1] & 0x0f) << 8) | payload[p + 2]
      const end = Math.min(p + 3 + sectionLength - 4, payload.length)
      p += 8
      while (p + 4 <= end) {
        const program = (payload[p] << 8) | payload[p + 1]
        const entryPid = ((payload[p + 2] & 0x1f) << 8) | payload[p + 3]
        if (program !== 0) { pmtPid = entryPid; break }
        p += 4
      }
    } else if (pid === pmtPid) {
      let p = 1 + payload[0]
      if (payload[p] !== 0x02) continue
      const sectionLength = ((payload[p + 1] & 0x0f) << 8) | payload[p + 2]
      const end = Math.min(p + 3 + sectionLength - 4, payload.length)
      const programInfoLength =
        ((payload[p + 10] & 0x0f) << 8) | payload[p + 11]
      p += 12 + programInfoLength
      while (p + 5 <= end) {
        const streamType = payload[p]
        const streamPid = ((payload[p + 1] & 0x1f) << 8) | payload[p + 2]
        const esInfoLength = ((payload[p + 3] & 0x0f) << 8) | payload[p + 4]
        if (streamType === 0x1b) { videoPid = streamPid; break }
        p += 5 + esInfoLength
      }
    }
  }
  if (videoPid < 0) return null
  // 拼视频 PES 载荷，扫 Annex B NAL 找 SPS（type 7）
  const chunks: Uint8Array[] = []
  let total = 0
  for (let off = 0; off + 188 <= ts.length && total < 512 * 1024; off += 188) {
    const pkt = ts.subarray(off, off + 188)
    if (pkt[0] !== 0x47) continue
    const pid = ((pkt[1] & 0x1f) << 8) | pkt[2]
    if (pid !== videoPid) continue
    const payload = payloadOf(pkt)
    if (!payload) continue
    chunks.push(payload)
    total += payload.length
  }
  const data = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) { data.set(chunk, at); at += chunk.length }
  for (let i = 0; i + 4 < data.length; i++) {
    if (data[i] !== 0 || data[i + 1] !== 0) continue
    let nalStart = -1
    if (data[i + 2] === 1) nalStart = i + 3
    else if (data[i + 2] === 0 && data[i + 3] === 1) nalStart = i + 4
    if (nalStart < 0 || nalStart >= data.length) continue
    if ((data[nalStart] & 0x1f) !== 7) continue
    // SPS NAL 到下一个起始码为止
    let end = data.length
    for (let j = nalStart + 1; j + 3 < data.length; j++) {
      if (data[j] === 0 && data[j + 1] === 0 &&
          (data[j + 2] === 1 ||
           (data[j + 2] === 0 && data[j + 3] === 1))) {
        end = j
        break
      }
    }
    const size = parseSps(data.subarray(nalStart, end))
    if (size) return size
  }
  return null
}
function hexBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "").padStart(32, "0").slice(-32)
  const out = new Uint8Array(16)
  for (let i = 0; i < 16; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0
  }
  return out
}

/** 拉清单+第一片到本地读真实宽高；探不到返回 null。 */
export async function probeVideoSize(
  url: string, headers: Record<string, string>,
): Promise<{ width: number; height: number } | null> {
  try {
    let playlistUrl = url
    for (let depth = 0; depth < 3; depth++) {
      const response = await fetch(playlistUrl, { headers })
      if (!response.ok) return null
      const text = await response.text()
      if (!text.includes("#EXTM3U")) {
        // 不是清单：可能直接是 TS 分片
        const bytes = new TextEncoder().encode(text)
        return parseTsDimensions(bytes)
      }
      const resolution = text.match(/RESOLUTION=(\d+)x(\d+)/)
      if (resolution) {
        return {
          width: Number(resolution[1]), height: Number(resolution[2]),
        }
      }
      const uri = text.split(/\r?\n/)
        .map(line => line.trim())
        .find(line => line && !line.startsWith("#"))
      if (!uri) return null
      const next = new URL(uri, playlistUrl).toString()
      if (/\.m3u8(\?|$)/i.test(next)) {
        playlistUrl = next
        continue
      }
      const segment = await fetch(next, {
        headers: { ...headers, Range: "bytes=0-262143" },
      })
      if (!segment.ok && segment.status !== 206) return null
      let bytes = new Uint8Array(await segment.arrayBuffer())
      if (bytes[0] !== 0x47) {
        // AES-128 加密分片：按清单 EXT-X-KEY 拉密钥解密再解析。
        const keyMatch = text.match(
          /#EXT-X-KEY:METHOD=AES-128,URI="([^"]+)"(?:,IV=0x([0-9a-fA-F]+))?/)
        if (!keyMatch) return null
        const keyResponse = await fetch(
          new URL(keyMatch[1], playlistUrl).toString(), { headers })
        if (!keyResponse.ok) return null
        const key = new Uint8Array(await keyResponse.arrayBuffer())
        if (key.length !== 16) return null
        let iv: Uint8Array
        if (keyMatch[2]) {
          iv = hexBytes(keyMatch[2])
        } else {
          // 无 IV 时用媒体序号（第一片）作 IV，大端 128 位。
          const sequence = Number(
            (text.match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/) || [])[1] || 0)
          iv = new Uint8Array(16)
          iv[12] = (sequence >>> 24) & 0xff
          iv[13] = (sequence >>> 16) & 0xff
          iv[14] = (sequence >>> 8) & 0xff
          iv[15] = sequence & 0xff
        }
        bytes = aesCbcDecryptBytes(bytes, key, iv)
      }
      return parseTsDimensions(bytes)
    }
    return null
  } catch {
    return null
  }
}
