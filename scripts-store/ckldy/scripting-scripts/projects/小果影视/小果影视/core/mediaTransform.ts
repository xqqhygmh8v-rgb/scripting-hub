import * as zlib from "node:zlib"
import { Buffer } from "node:buffer"
import type { MediaResult, MediaTransform } from "./types"

export const HLS_PLAYLIST_LIMIT = 4 * 1024 * 1024
export const HLS_SEGMENT_LIMIT = 16 * 1024 * 1024
export const MEDIA_TRANSFORM_ERROR = "不支持的 HLS 媒体处理规则"
export const WRAPPED_MEDIA_ERROR = "HLS 包装数据无效或超过大小限制"

const PNG_MAGIC = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const PNG_CHUNK_RULE = /^pngChunk:[A-Za-z][a-z][A-Z][A-Za-z]$/
const BLOCKED_SEGMENT_EXT = new Set([
  ".m4s",
  ".mp4",
  ".aac",
  ".m4a",
  ".mp3",
  ".vtt",
  ".webvtt",
  ".key",
])

let crcTable: Uint32Array | null = null

function crc32(data: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      crcTable[n] = c >>> 0
    }
  }
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function startsWithBytes(data: Uint8Array, prefix: Uint8Array): boolean {
  if (data.length < prefix.length) return false
  for (let i = 0; i < prefix.length; i++) {
    if (data[i] !== prefix[i]) return false
  }
  return true
}

function chunkKind(data: Uint8Array, start: number): string {
  return String.fromCharCode(data[start], data[start + 1], data[start + 2], data[start + 3])
}

function hasKeyValue(raw: MediaResult["hlsKey"]): boolean {
  if (!raw) return false
  if (raw instanceof Uint8Array) return raw.length > 0
  if (Array.isArray(raw)) return raw.length > 0
  if (typeof raw === "string") return raw.trim().length > 0
  return false
}

function normalizeRule(raw: unknown, allowPrefix: boolean): string {
  if (raw === undefined || raw === null || raw === "") return ""
  if (typeof raw !== "string") throw new Error(MEDIA_TRANSFORM_ERROR)
  if (raw === "" || (allowPrefix && raw === "pngPrefix")) return raw
  if (!PNG_CHUNK_RULE.test(raw)) throw new Error(MEDIA_TRANSFORM_ERROR)
  return raw
}

/** 校验并规范化模块返回的 mediaTransform；无可执行规则时返回 undefined */
export function normalizeMediaTransform(raw: unknown): MediaTransform | undefined {
  if (raw === undefined || raw === null) return undefined
  if (typeof raw !== "object") throw new Error(MEDIA_TRANSFORM_ERROR)
  const source = raw as { playlist?: unknown; segment?: unknown }
  const playlist = normalizeRule(source.playlist, false)
  const segment = normalizeRule(source.segment, true)
  if (!playlist && !segment) return undefined
  const result: MediaTransform = {}
  if (playlist) result.playlist = playlist
  if (segment) result.segment = segment
  return result
}

/** 递归校验 resolveMedia 返回值及其 variants（对应上游 validateTransforms） */
export function validateMediaTransforms(media: MediaResult): void {
  if (!media || typeof media !== "object") return
  const transform = normalizeMediaTransform(media.mediaTransform)
  if (transform && hasKeyValue(media.cencKey)) throw new Error(MEDIA_TRANSFORM_ERROR)
  if (Array.isArray(media.variants)) {
    for (const variant of media.variants) validateMediaTransforms(variant)
  }
}

function scanPNG(data: Uint8Array, chunkName: string): { payload: Uint8Array | null; offset: number } {
  if (!startsWithBytes(data, PNG_MAGIC)) throw new Error(WRAPPED_MEDIA_ERROR)
  let pos = PNG_MAGIC.length
  let payload: Uint8Array | null = null
  for (let i = 0; pos + 12 <= data.length && i < 4096; i++) {
    const view = new DataView(data.buffer, data.byteOffset + pos, data.byteLength - pos)
    const size = view.getUint32(0, false)
    if (size > data.length - pos - 12) throw new Error(WRAPPED_MEDIA_ERROR)
    const end = pos + 8 + size
    const kind = chunkKind(data, pos + 4)
    if (i === 0 && (kind !== "IHDR" || size !== 13)) throw new Error(WRAPPED_MEDIA_ERROR)
    const expected = new DataView(data.buffer, data.byteOffset + end, 4).getUint32(0, false)
    if (crc32(data.subarray(pos + 4, end)) !== expected) throw new Error(WRAPPED_MEDIA_ERROR)
    if (kind === chunkName) {
      if (payload !== null || size < 2) throw new Error(WRAPPED_MEDIA_ERROR)
      payload = data.subarray(pos + 8, end)
    }
    pos = end + 4
    if (kind === "IEND") {
      if (size !== 0) throw new Error(WRAPPED_MEDIA_ERROR)
      return { payload, offset: pos }
    }
  }
  throw new Error(WRAPPED_MEDIA_ERROR)
}

function unwrapPNG(data: Uint8Array, rule: string, limit: number): Uint8Array {
  if (!startsWithBytes(data, PNG_MAGIC)) return data
  const chunkName = rule.startsWith("pngChunk:") ? rule.slice("pngChunk:".length) : rule
  const { payload, offset } = scanPNG(data, chunkName)
  if (rule === "pngPrefix") return data.subarray(offset)
  if (!payload || payload.length < 2 || payload[0] > 1) throw new Error(WRAPPED_MEDIA_ERROR)
  if (payload[0] === 0) return payload.subarray(1)
  let inflated: Uint8Array
  try {
    const payloadBuffer = Buffer.from(
      payload.buffer as ArrayBuffer,
      payload.byteOffset + 1,
      payload.byteLength - 1
    ) as unknown as Uint8Array<ArrayBuffer>
    inflated = new Uint8Array(zlib.inflateSync(payloadBuffer))
  } catch {
    throw new Error(WRAPPED_MEDIA_ERROR)
  }
  if (inflated.length > limit) throw new Error(WRAPPED_MEDIA_ERROR)
  return inflated
}

export function validTSPackets(body: Uint8Array): boolean {
  if (body.length < 3 * 188 || body.length % 188 !== 0) return false
  for (let offset = 0; offset < body.length; offset += 188) {
    if (body[offset] !== 0x47 || (body[offset + 3] & 0x30) === 0) return false
  }
  return true
}

function decodeHLS(data: Uint8Array, rule: string, playlist: boolean, limit: number): Uint8Array {
  if (data.length > limit) throw new Error(WRAPPED_MEDIA_ERROR)
  const body = unwrapPNG(data, rule, limit)
  if (body.length > limit) throw new Error(WRAPPED_MEDIA_ERROR)
  if (playlist) {
    let text: string
    try {
      text = Buffer.from(body).toString("utf8")
    } catch {
      throw new Error(WRAPPED_MEDIA_ERROR)
    }
    text = text.replace(/^\ufeff/, "").trim()
    if (!text.startsWith("#EXTM3U")) throw new Error(WRAPPED_MEDIA_ERROR)
    return new Uint8Array(Buffer.from(text, "utf8"))
  }
  if (!validTSPackets(body)) throw new Error(WRAPPED_MEDIA_ERROR)
  return body
}

export function decodeTransformedPlaylist(data: Uint8Array, rule: string): string {
  const body = decodeHLS(data, rule, true, HLS_PLAYLIST_LIMIT)
  return Buffer.from(body).toString("utf8").replace(/^\ufeff/, "").trim()
}

export function decodeTransformedSegment(data: Uint8Array, rule: string): Uint8Array {
  return decodeHLS(data, rule, false, HLS_SEGMENT_LIMIT)
}

/** 跟踪清单中的 BYTERANGE / MAP / KEY 状态，决定哪些分片可安全解包 */
export class HlsTransformState {
  ranged = false
  mapped = false
  encrypted = false

  observe(line: string): void {
    if (line.startsWith("#EXT-X-BYTERANGE:")) {
      this.ranged = true
    } else if (line.startsWith("#EXT-X-MAP:")) {
      this.mapped = true
    } else if (line.startsWith("#EXT-X-KEY:")) {
      const match = /\bMETHOD=([^,]+)/i.exec(line)
      const method = (match?.[1] || "").replace(/^"|"$/g, "").toUpperCase()
      this.encrypted = method !== "NONE"
    }
  }

  segmentRule(rule: string, reference: string): string {
    const ranged = this.ranged
    this.ranged = false
    if (!rule || ranged || this.mapped || this.encrypted) return ""
    const clean = reference.split("?")[0].split("#")[0]
    const slash = clean.lastIndexOf("/")
    const dot = clean.lastIndexOf(".")
    const ext = dot > slash ? clean.slice(dot).toLowerCase() : ""
    if (BLOCKED_SEGMENT_EXT.has(ext)) return ""
    return rule
  }
}
