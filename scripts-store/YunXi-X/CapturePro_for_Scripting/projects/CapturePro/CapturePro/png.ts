// Scripting 3.2.2 can read raw RGBA but UIImage.fromData needs an encoded image.
const pngCRC = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
  pngCRC[i] = c
}

function pngChunk(bytes: Uint8Array, type: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  view.setUint32(0, bytes.length - 12)
  for (let i = 0; i < 4; i++) bytes[i + 4] = type.charCodeAt(i)
  let crc = 0xffffffff
  for (let i = 4; i < bytes.length - 4; i++) crc = pngCRC[(crc ^ bytes[i]) & 255] ^ (crc >>> 8)
  view.setUint32(bytes.length - 4, ~crc)
  return bytes
}

function pngHeader(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) ||
      width < 1 || height < 1 || width > 0x7fffffff || height > 0x7fffffff) {
    throw new Error("PNG 尺寸与 RGBA 数据不匹配。")
  }
  const header = new Uint8Array(33)
  header.set([137, 80, 78, 71, 13, 10, 26, 10])
  const view = new DataView(header.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  header.set([8, 6, 0, 0, 0], 24) // 8-bit RGBA, non-interlaced
  pngChunk(header.subarray(8), "IHDR")
  return header
}

// Replace long runs of one RGBA color in place. A DEFLATE match with
// length 258 and distance 4 replays the previous pixel (including alpha).
function pngRuns(bytes: Uint8Array, view: DataView, header: number, end: number, final: boolean) {
  let size = header + 1, start = header + 5, pos = start
  function store(stop: number) {
    view.setUint16(size, stop - start, true)
    view.setUint16(size + 2, ~(stop - start), true)
    if (pos < start && start < stop) bytes.copyWithin(pos, start, stop)
    pos += stop - start
  }
  bytes[header] = 0
  for (let i = start + 4; i + 258 <= end;) {
    const limit = i + 258
    // A mismatch at the far end rules out every run starting in this span.
    if (bytes[limit - 1] !== bytes[limit - 5]) { i = limit; continue }
    let j = i
    while (j < limit && bytes[j] === bytes[j - 4]) j++
    if (j < limit) { i = j + 1; continue }
    store(i)
    // Non-final fixed block, symbol 285, distance code 3 (16 bits total).
    // The 7-bit end code shares its byte with the next stored block's BFINAL.
    view.setUint32(pos, 0x1ac50000)
    size = pos + 4
    pos += 8
    start = i = limit
  }
  store(end)
  if (final) {
    if (size === header + 1) bytes[header] = 1
    else bytes[size - 2] = 0x80
  }
  return pos
}

// All IDAT payloads form one zlib stream. Only the block headers and PNG
// checksums restart at chunk boundaries. A block can end even inside a pixel.
function pngBlocks(width: number, output: Uint8Array | ((chunk: Uint8Array) => void)) {
  const stride = width * 4
  let a = 1, b = 0
  return function writeBlocks(rgba: Uint8Array, first: boolean, last: boolean) {
    let input = 0, column = 0, pos = 8
    for (let left = rgba.length + rgba.length / stride; left > 0;) {
      const n = Math.min(65535, left)
      left -= n
      const final = last && left === 0
      const chunk = typeof output === "function"
        ? new Uint8Array(12 + 5 + n + (first ? 2 : 0) + (final ? 4 : 0)) : output
      const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.length)
      if (first) {
        chunk[pos++] = 0x78
        chunk[pos++] = 0x01
        first = false
      }
      const header = pos
      pos += 5
      for (let i = 0; i < n; i++) {
        const byte = column === 0 ? 0 : rgba[input++]
        if (++column > stride) column = 0
        chunk[pos++] = byte
        a += byte
        b += a
      }
      // One block's Adler-32 sums fit exactly in a JavaScript number.
      a %= 65521
      b %= 65521
      if (typeof output === "function") {
        pos = pngRuns(chunk, view, header, pos, final)
      } else {
        chunk[header] = final ? 1 : 0 // stored DEFLATE block
        view.setUint16(header + 1, n, true)
        view.setUint16(header + 3, ~n, true)
      }
      if (final) {
        view.setUint32(pos, (b << 16) | a)
        pos += 4
      }
      if (typeof output === "function") {
        const bytes = pos + 4 === chunk.length ? chunk : chunk.slice(0, pos + 4)
        output(pngChunk(bytes, "IDAT"))
        pos = 8
      }
    }
  }
}

// Each write owns its bytes. Retain only the current DEFLATE block in memory.
export function createPNGStream(width: number, height: number, write: (bytes: Uint8Array) => void) {
  write(pngHeader(width, height))
  const blocks = pngBlocks(width, write)
  let rows = 0, finished = false
  return {
    append(rgba: Uint8Array): void {
      if (finished) throw new Error("PNG 已写入完成。")
      const count = rgba.length / (width * 4)
      if (!Number.isInteger(count) || count < 1 || rows + count > height) {
        throw new Error("RGBA 数据必须是完整的行，且不能超出 PNG 高度。")
      }
      blocks(rgba, rows === 0, rows + count === height)
      rows += count
    },
    finish(): void {
      if (finished) throw new Error("PNG 已写入完成。")
      if (rows !== height) throw new Error("RGBA 数据行数不足。")
      finished = true
      write(pngChunk(new Uint8Array(12), "IEND"))
    }
  }
}

// Small patches still use a single IDAT written directly into the final buffer.
export function encodePNG(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const header = pngHeader(width, height)
  if (rgba.length !== width * height * 4) throw new Error("修复区域尺寸与 RGBA 数据不匹配。")
  const rawSize = rgba.length + height // one filter byte per row
  const zlibSize = 2 + rawSize + 5 * Math.ceil(rawSize / 65535) + 4
  if (zlibSize > 0x7fffffff) throw new Error("修复区域过大。")
  const png = new Uint8Array(header.length + 12 + zlibSize + 12)
  png.set(header)
  const data = png.subarray(header.length, -12)
  pngBlocks(width, data)(rgba, true, true)
  pngChunk(data, "IDAT")
  pngChunk(png.subarray(-12), "IEND")
  return png
}
