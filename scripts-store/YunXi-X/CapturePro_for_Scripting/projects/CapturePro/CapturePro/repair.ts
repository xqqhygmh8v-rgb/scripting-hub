import type { Fallback, Fingerprint, Join, Slice, Viewport } from "./matching"
import type { createBandModel } from "./model"
import type { tryDewarp } from "./dewarp"

export type Band = { start: number, end: number, bytes: Uint8Array }
type Reader = (index: number, start: number, end: number) => Uint8Array
type BandModel = ReturnType<typeof createBandModel>

// Keep candidates separate from the original alignment. Disabling the
// experiment restores exactly the same manual and automatic joins.
export function fitWarps(keys: Fingerprint[], bounds: Viewport, detected: (Join | null)[],
    read: Reader, fit: typeof tryDewarp) {
  return detected.map((join, i): Join | null => {
    if (join && (!join.review || join.manual || join.raw || join.probe)) return join
    const a = keys[i], b = keys[i + 1]
    if (locateTail(a, b, bounds)) return join
    const result = fit(a, b, bounds, (side, start, end) => read(i + side, start, end))
    if (!result) return join
    const { shift, cut, start, end, bytes } = result
    return { shift, cut, method: "wave", warp: { start, end, bytes } }
  })
}

export function repairRegistration(strips: Fallback, stretch: Fallback): Fallback {
  return (a, b, bounds) => {
    const local = strips(a, b, bounds)
    if (local) return { ...local, method: "strips" }
    const warped = stretch(a, b, bounds)
    if (warped) return { ...warped, method: "stretch" }
    // A reliable residual can still tell us the order, but it cannot fill a gap.
    if (locateTail(a, b, bounds)) {
      return { shift: bounds.end - bounds.top, cut: bounds.end, review: true }
    }
    return null
  }
}

function luma(bytes: Uint8Array) {
  const out = new Uint8Array(bytes.length / 4)
  for (let i = 0; i < out.length; i++) {
    const j = 4 * i
    out[i] = (77 * bytes[j] + 150 * bytes[j + 1] + 29 * bytes[j + 2]) >> 8
  }
  return out
}

function detail(gray: Uint8Array, i: number, width: number) {
  return Math.min(180, Math.abs(gray[i] * 4 - gray[i - 1] - gray[i + 1]
    - gray[i - width] - gray[i + width]))
}

// Each narrow column can switch from the upper copy to the lower one at a
// different row. Find the minimum-cost connected path. Prefer sharp strokes,
// and heavily penalize crossing a glyph where the two copies disagree.
export function fuseOverlap(upper: Uint8Array, lower: Uint8Array, width: number, cut: number) {
  const height = upper.length / (4 * width)
  if (upper.length !== lower.length || height < 8 || cut < 0 || cut > height) return null
  const a = luma(upper), b = luma(lower)
  const group = Math.max(2, Math.ceil(width / 320))
  const cols = Math.ceil(width / group)
  const stride = height + 1
  const path = new Uint16Array(cols * stride)
  const diff = new Float32Array(stride)
  const regret = new Float32Array(stride)
  const prev = new Float32Array(stride)
  const jump = new Float32Array(stride)
  let changes = 0
  for (let col = 0; col < cols; col++) {
    const x0 = Math.max(1, col * group), x1 = Math.min(width - 1, (col + 1) * group)
    let cumulative = 0
    for (let y = 1; y < height - 1; y++) {
      let sharpA = 0, sharpB = 0, delta = 0
      for (let x = x0; x < x1; x++) {
        const i = y * width + x
        sharpA += detail(a, i, width)
        sharpB += detail(b, i, width)
        delta += Math.abs(a[i] - b[i])
      }
      const error = Math.min(1, delta / (48 * group))
      diff[y] = error
      if (delta > 8 * group) changes++
      // A positive cost favours keeping the bottom copy of this row.
      cumulative += error * (sharpB - sharpA) / (sharpA + sharpB + 24 * group)
      regret[y + 1] = cumulative
    }
    regret[height] = cumulative
    const base = col * stride
    for (let y = 0; y <= height; y++) {
      path[base + y] = y
      jump[y] = col ? 0.025 + diff[y] * 2 : 0
    }
    // Distance transform, with a higher vertical cost through changing text.
    for (let y = 1; y <= height; y++) {
      const cost = prev[y - 1] + jump[y - 1]
      if (cost < prev[y]) {
        prev[y] = cost
        path[base + y] = path[base + y - 1]
      }
    }
    for (let y = height - 1; y >= 0; y--) {
      const cost = prev[y + 1] + jump[y]
      if (cost < prev[y]) {
        prev[y] = cost
        path[base + y] = path[base + y + 1]
      }
    }
    for (let y = 0; y <= height; y++) {
      const crossing = diff[y] + (y > 0 ? diff[y - 1] : 0)
      prev[y] += regret[y] + 4 * crossing + 0.006 * Math.abs(y - cut)
    }
  }
  if (changes < cols) return null
  let seam = 0
  for (let y = 1; y <= height; y++) if (prev[y] < prev[seam]) seam = y
  const rgba = new Uint8Array(upper.length)
  let changedPixels = 0, conflict = 0
  for (let col = cols - 1; col >= 0; col--) {
    // Do not turn an unmatched warp into a mosaic. The route must stay
    // inside the overlap and cross pixels that actually agree.
    if (seam < 2 || seam > height - 2) return null
    for (let x = col * group; x < Math.min(width, (col + 1) * group); x++) {
      for (let y = seam - 2; y < seam + 2; y++) {
        const p = y * width + x
        if (Math.abs(a[p] - b[p]) > 14) conflict++
      }
    }
    for (let y = 0; y < height; y++) {
      const input = y < seam ? upper : lower
      const end = y * width + Math.min(width, (col + 1) * group)
      for (let i = y * width + col * group; i < end; i++) {
        const p = i * 4
        if ((y < seam) !== (y < cut) && Math.abs(a[i] - b[i]) > 4) changedPixels++
        rgba[p] = input[p]
        rgba[p + 1] = input[p + 1]
        rgba[p + 2] = input[p + 2]
        rgba[p + 3] = input[p + 3]
      }
    }
    seam = path[col * stride + seam]
  }
  return changedPixels >= width / 4 && conflict < 0.10 * 4 * width ? rgba : null
}

// A floating bar can leave a thin, dim but still legible strip below it.
// Locate that strip independently. It is evidence for local detail only,
// never evidence that the rest of the gap is filled.
function rowScore(a: Fingerprint, y: number, b: Fingerprint, z: number) {
  if (a.norm[y] < 24 || b.norm[z] < 24) return 0
  const n = a.rows.length / a.height
  let dot = 0
  for (let x = 0; x < n; x++) dot += a.rows[y * n + x] * b.rows[z * n + x]
  return (dot - n * a.mean[y] * b.mean[z]) / (a.norm[y] * b.norm[z])
}

export function locateTail(a: Fingerprint, b: Fingerprint, bounds: Viewport) {
  const { top, end } = bounds
  const min = Math.max(10, Math.ceil(a.height * 0.012))
  const scores = new Float32Array(a.height)
  let best = 0
  for (let d = end - top; d <= a.height - top - min; d++) {
    let votes = 0, score = 0, textured = 0
    for (let y = top + d; y < a.height; y++) {
      const z = y - d
      const similarity = rowScore(a, y, b, z)
      if (similarity < 0.86) continue
      if (b.texture[z] > 160) textured++
      votes++
      score += similarity - 0.86
    }
    if (votes < min || textured < 4 || score < 0.09 * votes) continue
    scores[d] = score
    if (scores[d] > scores[best]) best = d
  }
  if (!best) return null
  for (let d = end - top; d < a.height; d++) {
    if (Math.abs(d - best) > 2 && scores[d] > scores[best] * 0.72) return null
  }
  return best
}

function clampByte(value: number) {
  return Math.min(255, Math.max(0, Math.round(value)))
}

// When both aligned copies have similarly softened strokes, there is no
// sharp donor. Restrict a bounded high-pass correction to those bands only.
function sharpenShared(a: Uint8Array, b: Uint8Array, w: number, cut: number, model: boolean) {
  const gray = [luma(a), luma(b)], h = gray[0].length / w
  const step = Math.max(8, Math.round(w / 50))
  const out = new Uint8Array(a.length)
  out.set(a.subarray(0, cut * w * 4))
  out.set(b.subarray(cut * w * 4), cut * w * 4)
  const source = model ? out.slice() : undefined
  const mask = model ? new Uint8Array(w * h) : undefined
  let changed = false
  for (let y = 1; y + step < h; y += step) {
    const start = y * w, end = start + w * step
    const soft = gray.every(g => {
      let edges = 0, high = 0, variation = 0, flat = 0
      for (let i = start; i < end; i++) {
        const v = g[i]
        if (v < 22 || v > 233) flat++
        if (Math.abs(g[i - w] - g[i + w]) + Math.abs(g[i - 1] - g[i + 1]) < 35) continue
        edges++
        high += detail(g, i, w)
        variation += Math.abs(v - g[i - 1]) + Math.abs(v - g[i + 1]) +
          Math.abs(v - g[i - w]) + Math.abs(v - g[i + w])
      }
      return flat > (end - start) * 0.35 && edges > w / 3 && high < variation * 0.48
    })
    if (!soft) continue
    for (let i = start; i < end; i++) {
      if (i % w === 0 || i % w === w - 1 || Math.abs(gray[0][i] - gray[1][i]) > 20) continue
      if (mask) mask[i] = 1
      const g = gray[i < cut * w ? 0 : 1]
      const delta = g[i] - (g[i - 1] + g[i + 1] + g[i - w] + g[i + w]) / 4
      if (Math.abs(delta) < 2) continue
      changed = true
      const adj = Math.max(-22, Math.min(22, 1.4 * delta))
      for (let c = 4 * i; c < 4 * i + 3; c++) out[c] = clampByte(out[c] + adj)
    }
  }
  return { source, out, mask, changed }
}

// Recover contrast on the visible side of an occlusion. Never copy a
// toolbar, guess characters, or change the number of rows. A correlated
// donor can supply high frequencies, but not its background or colour.
function enhanceMargin(a: Fingerprint, b: Fingerprint, top: number, d: number,
    image: Uint8Array, donor: Uint8Array) {
  const w = b.width, h = image.length / (4 * w)
  const pixels = luma(image), other = luma(donor)
  const out = new Uint8Array(image)
  let dark = 0, light = 0
  for (const p of pixels) {
    if (p < 22) dark++
    if (p > 233) light++
  }
  // Do not impose a black/white UI model on a photograph or tinted page.
  if (Math.max(dark, light) < pixels.length * 0.44) return null
  const bg = dark > light ? 0 : 255
  const radius = Math.max(1, Math.round(w / 460))
  const peaks = new Float32Array(h)
  for (let i = 0; i < pixels.length; i++) {
    const y = Math.floor(i / w)
    peaks[y] = Math.max(peaks[y], Math.abs(pixels[i] - bg))
  }
  for (let y = 0; y < h; y++) {
    const z = top + y, ay = z + d
    const confidence = ay < a.height ? rowScore(a, ay, b, z) : 0
    const fade = (1 - y / h) ** 3
    let peak = 0, gain = 0, samples = 0
    // Stabilize brightness over a neighbourhood rather than boosting each
    // text scanline independently (which creates visible horizontal bands).
    for (let r = Math.max(0, y - 3 * radius); r <= Math.min(h - 1, y + 3 * radius); r++) {
      peak = Math.max(peak, peaks[r])
      const u = top + r
      if (confidence > 0.86 && u + d < a.height && rowScore(a, u + d, b, u) > 0.86) {
        gain += Math.min(5, b.norm[u] / a.norm[u + d])
        samples++
      }
    }
    gain /= Math.max(1, samples)
    const boost = 1 + Math.min(1.42 * fade, Math.max(0, 235 / Math.max(1, peak) - 1))
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const left = Math.max(0, x - radius), right = Math.min(w - 1, x + radius)
      const above = Math.max(0, y - radius), below = Math.min(h - 1, y + radius)
      const smooth = (pixels[y * w + left] + pixels[y * w + right]
        + pixels[above * w + x] + pixels[below * w + x]) / 4
      let correction = (pixels[i] - smooth) * fade * 1.15
      if (gain > 0 && Math.abs(pixels[i] - bg) > 4) {
        const aligned = (other[i] - bg) * gain + bg
        const delta = aligned - pixels[i]
        correction += 0.62 * delta * (1 - y / h) / (1 + (delta / 44) ** 2)
      }
      correction = Math.max(-27, Math.min(27, correction))
      for (let c = 0; c < 3; c++) {
        const j = i * 4 + c
        out[j] = clampByte(bg + (image[j] + correction - bg) * boost)
      }
    }
  }
  return out
}

// A true nearest-neighbour stretch periodically repeats a scanline. Require
// pixel evidence at every predicted location before removing any of them.
function unstretch(input: Uint8Array, w: number, extra: number, rate: number) {
  const stride = 4 * w, h = input.length / stride
  const skip = new Set<number>()
  for (let k = 0; k < extra; k++) {
    const target = (k + 0.5) / rate
    let best = -1, distance = Infinity
    for (let y = Math.max(1, Math.ceil(target - 0.4 / rate)); y <= Math.min(h - 1, target + 0.4 / rate); y++) {
      if (Math.abs(y - target) >= distance) continue
      let i = y * stride
      const end = i + stride
      while (i < end && input[i] === input[i - stride]) i++
      if (i < end) continue
      // Blank padding is full of identical rows even without stretching.
      let low = 255, high = 0
      for (let p = y * stride; p < end; p += 4) {
        const green = input[p + 1]
        low = Math.min(low, green)
        high = Math.max(high, green)
      }
      if (high - low < 20) continue
      best = y
      distance = Math.abs(y - target)
    }
    if (best < 0) return null
    skip.add(best)
  }
  const out = new Uint8Array((h - skip.size) * stride)
  for (let y = 0, pos = 0; y < h; y++) {
    if (skip.has(y)) continue
    out.set(input.subarray(y * stride, (y + 1) * stride), pos)
    pos += stride
  }
  return out
}

// Return only replacement bands. The application leaves all other pixels
// in native UIImage storage. Adjacent seams never edit the same rows.
export function repairBands(keys: Fingerprint[], bounds: Viewport, slices: Slice[],
    joins: Join[], read: Reader, model?: BandModel, onlySeams = false) {
  const jobs = repairSteps(keys, bounds, slices, joins, read, !!model, onlySeams)
  let step = jobs.next()
  while (!step.done) step = jobs.next(model!(...step.value))
  return step.value
}

type Repairs = {
  bands: Band[][], fused: number, enhanced: number, corrected: number, inferred: number, warped: number
}

// Yield one region at a time. The preview can pause between CNN tiles without
// holding source copies for every seam, and records only actual corrections.
export function* repairSteps(keys: Fingerprint[], bounds: Viewport, slices: Slice[],
    joins: Join[], read: Reader, model: boolean, onlySeams = false): Generator<Parameters<BandModel>, Repairs, boolean> {
  const bands: Band[][] = keys.map(() => [])
  let fused = 0, enhanced = 0, corrected = 0, inferred = 0, warped = 0
  for (let k = 1; k < slices.length; k++) {
    const above = slices[k - 1], below = slices[k]
    const i = above.index, j = below.index, a = keys[i], b = keys[j]
    const join = joins[i]
    if (!join || join.manual || join.raw || join.barTrim || join.probe || join.clear || !join.shift) continue
    if (join.seam) {
      // The seam stores only y coordinates. Copy exact RGBA pixels from
      // the two original crops, without averaging or invoking a model.
      const width = a.width, stride = width * 4, seam = join.seam
      let lo = below.start, hi = lo
      for (const z of seam) { lo = Math.min(lo, z); hi = Math.max(hi, z) }
      const skipped = joins.slice(i + 1, j)
      if (lo + join.shift < above.start || hi > below.end || skipped.some(s => s.shift || s.manual)) {
        throw new Error("相邻裁剪超出了分列接缝的范围，请调整接缝或保留两张原图。")
      }
      const upper = read(i, lo + join.shift, hi + join.shift), lower = read(j, lo, hi)
      const bytes = new Uint8Array(upper.length)
      for (let z = lo; z < hi; z++) {
        for (let x = 0; x < width; x++) {
          const source = z < seam[x] ? upper : lower
          const p = (z - lo) * stride + 4 * x
          bytes[p] = source[p]
          bytes[p+1] = source[p+1]
          bytes[p+2] = source[p+2]
          bytes[p+3] = source[p+3]
        }
      }
      const split = (below.start - lo) * stride
      if (lo < below.start) bands[i].push({ start: lo + join.shift, end: above.end, bytes: bytes.subarray(0, split) })
      if (hi > below.start) bands[j].push({ start: below.start, end: hi, bytes: bytes.subarray(split) })
      continue
    }
    if (onlySeams || j !== i + 1) continue
    const maxRows = Math.floor(600000 / a.width)
    const before = Math.min(Math.floor((above.end - above.start) / 2), maxRows >> 1)
    const after = Math.min(Math.floor((below.end - below.start) / 2), maxRows >> 1)
    if (join.warp) {
      const { start, end, bytes } = join.warp
      const left = Math.max(start, below.start - before)
      const right = Math.min(end, below.start + after)
      const stride = a.width * 4, split = (below.start - start) * stride
      if (left < below.start && right > below.start) {
        bands[i].push({ start: left + join.shift, end: above.end,
          bytes: bytes.subarray((left - start) * stride, split) })
        bands[j].push({ start: below.start, end: right, bytes: bytes.subarray(split, (right - start) * stride) })
        warped++
      }
      continue
    }
    if (join.method === "stretch") {
      if (!join.stretch) continue
      const { rate, upper, lower } = join.stretch
      const n = Math.round(upper / rate), m = Math.round(lower / rate)
      if (n > before || m > after) continue
      const start = above.end - n, end = below.start + m
      const left = unstretch(read(i, start, above.end), a.width, upper, rate)
      const right = unstretch(read(j, below.start, end), b.width, lower, rate)
      if (left && right) {
        bands[i].push({ start, end: above.end, bytes: left })
        bands[j].push({ start: below.start, end, bytes: right })
        corrected++
      }
      continue
    }
    if (join.review) {
      const shift = locateTail(a, b, bounds)
      const start = below.start, end = start + Math.min(Math.round(a.height * 0.067), after)
      if (!shift || end <= start || start + shift >= a.height) continue
      const donor = read(i, start + shift, Math.min(a.height, end + shift))
      const source = read(j, start, end)
      const bytes = enhanceMargin(a, b, start, shift, source, donor)
      if (bytes) {
        if (model && (yield [source, bytes, a.width])) inferred++
        bands[j].push({ start, end, bytes })
        enhanced++
      }
      continue
    }
    const start = Math.max(bounds.top, below.start - before)
    const end = Math.min(bounds.end - join.shift, below.start + after)
    if (start >= below.start || end <= below.start) continue
    const offset = below.start - start
    const upper = read(i, start + join.shift, end + join.shift)
    const lower = read(j, start, end)
    let bytes = fuseOverlap(upper, lower, a.width, offset)
    if (bytes) fused++
    else if (join.method === "strips") {
      const { source, out, mask, changed } = sharpenShared(upper, lower, a.width, offset, model)
      const applied = source && (yield [source, out, a.width, mask])
      bytes = changed || applied ? out : null
      if (applied) inferred++
      if (bytes) enhanced++
    }
    if (!bytes) continue
    const split = offset * a.width * 4
    bands[i].push({ start: start + join.shift, end: above.end, bytes: bytes.subarray(0, split) })
    bands[j].push({ start: below.start, end, bytes: bytes.subarray(split) })
  }
  return { bands, fused, enhanced, corrected, inferred, warped }
}
