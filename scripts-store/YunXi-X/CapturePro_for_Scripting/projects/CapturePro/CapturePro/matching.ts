// Rows retain their original y coordinates. Only x is subsampled, so a
// one-pixel scroll is still measurable. Ignore the scrollbar at the right.
const columns = 64

export type Fingerprint = {
  width: number
  height: number
  rows: Uint8Array
  texture: Uint16Array
  mean: Float32Array
  norm: Float32Array
}

export type Viewport = { top: number, end: number, topRule?: boolean, bottomRule?: boolean }

export type Join = {
  shift: number // amount scrolled, in pixels
  cut: number   // exclusive end in the upper image; resume at cut - shift below
  review?: boolean // Only the fixed UI was located. The content may have a gap.
  manual?: boolean // Respect an explicitly chosen seam.
  raw?: boolean // Retain both original edges at an unverified gap.
  barTrim?: boolean // Fixed UI removed. shift still describes the two crops.
  gapShift?: number // Verified page motion, independent of the crop distance.
  sharedRows?: number // Verified scanlines below the obstruction.
  probe?: { shift: number, tail: number, stop: number } // provisional, must check original RGBA
  narrowRows?: number // width of the verified overlap in rows
  seam?: Int32Array // Per-column cuts in the coordinates of the lower screen.
  clear?: boolean // A continuous, verified overlap needs no pixel synthesis.
  method?: "strips" | "stretch" | "wave"
  stretch?: { rate: number, upper: number, lower: number }
  warp?: { start: number, end: number, bytes: Uint8Array } // rows in the lower image
}

export function fingerprint(width: number, height: number, rgba: Uint8Array): Fingerprint {
  if (width < columns || height < 100 || rgba.length !== width * height * 4) {
    throw new Error("图片过小或像素数据不完整，请选择原始截图。")
  }
  const rows = new Uint8Array(height * columns)
  const texture = new Uint16Array(height)
  const mean = new Float32Array(height)
  const norm = new Float32Array(height)
  for (let y = 0; y < height; y++) {
    let prev = 0, sum = 0, square = 0
    for (let x = 0; x < columns; x++) {
      const sx = Math.floor(width * (0.025 + 0.95 * (x + 0.5) / columns))
      const i = (y * width + sx) * 4
      const gray = (77 * rgba[i] + 150 * rgba[i + 1] + 29 * rgba[i + 2]) >> 8
      rows[y * columns + x] = gray
      sum += gray
      square += gray * gray
      // Flat lines carry little evidence, even on pages with lots of white space.
      if (x) texture[y] += Math.min(48, Math.max(0, Math.abs(gray - prev) - 8))
      prev = gray
    }
    mean[y] = sum / columns
    norm[y] = Math.sqrt(square - sum * mean[y])
  }
  return { width, height, rows, texture, mean, norm }
}

// A pinned section can appear after the first scroll. Look for stationary
// gradients across the sequence, allowing a minority of frames to differ.
export function detectViewport(frames: Fingerprint[]): Viewport {
  const h = frames[0].height
  const count = frames.length
  const required = Math.max(2, Math.ceil(count * 0.75))
  const offsets = [-2 * columns, 2 * columns, -1, 1]
  function evidence(y: number, inward: number) {
    let stable = 0, active = 0, changed = 0, boundary = 0, coverage = 0
    for (let x = 1; x < columns - 1; x++) {
      const i = y * columns + x
      let transitions = 0, lowValue = 255, highValue = 0, nextLow = 255, nextHigh = 0
      for (const f of frames) {
        const v = f.rows[i]
        if (Math.abs(v - f.rows[i + inward]) >= 12) transitions++
        if (v <= lowValue) { nextLow = lowValue; lowValue = v }
        else nextLow = Math.min(nextLow, v)
        if (v >= highValue) { nextHigh = highValue; highValue = v }
        else nextHigh = Math.max(nextHigh, v)
      }
      if (transitions >= required) boundary++
      coverage += transitions
      const range = count > required ? Math.min(highValue - nextLow, nextHigh - lowValue) : highValue - lowValue
      if (range >= 24) changed++
      let strong = false
      for (const offset of offsets) {
        let low = 255, high = -255
        let positive = 0, negative = 0
        for (const frame of frames) {
          const gradient = frame.rows[i] - frame.rows[i + offset]
          low = Math.min(low, gradient)
          high = Math.max(high, gradient)
          if (gradient > 15) positive++
          if (gradient < -15) negative++
        }
        const peak = Math.max(high, -low)
        if (peak < 17) continue
        strong = true
        if (Math.max(low, -high) > peak * 0.62 ||
            (count > required && Math.max(positive, negative) >= required)) {
          stable++
          break
        }
      }
      if (strong) active++
    }
    // On glass, some columns match the background in one or more frames.
    const broad = boundary >= 0.48 * (columns - 2) ||
      (count >= 3 && boundary >= 0.3 * (columns - 2) && coverage >= 0.55 * count * (columns - 2))
    return { fixed: stable >= 7 && stable >= active * 0.56,
      boundary: broad, moving: changed >= 9 && active >= 6 }
  }
  // A high-contrast, thin, stationary rule separates some toolbars from
  // the page. Repeated lines of text beyond it can otherwise look fixed
  // when their line height happens to divide the scrolling distance.
  function divider(y: number, inward: number) {
    const thickness = Math.max(2, Math.round(h * 0.003))
    const p = y * columns
    for (let n = 1; n <= thickness; n++) {
      let bright = 0, dark = 0, fixed = 0
      for (let i = p; i < p + columns; i++) {
        let hi = 0, lo = 255, lighter = 0, darker = 0, innerHigh = 0, innerLow = 255
        for (const frame of frames) {
          const v = frame.rows[i]
          hi = Math.max(hi, v)
          lo = Math.min(lo, v)
          const inside = frame.rows[i + inward], outside = frame.rows[i - n * inward]
          innerLow = Math.min(innerLow, inside)
          innerHigh = Math.max(innerHigh, inside)
          if (v > outside + 32) lighter++
          if (v < outside - 32) darker++
        }
        // On the scrolling side a glyph can touch the rule in one view.
        // The panel side must still agree in a quorum of the frames.
        if (hi - lo > 6) continue
        if (lighter >= required || darker >= required) fixed++
        if (lighter >= required && lo > innerLow + 32) bright++
        if (darker >= required && hi < innerHigh - 32) dark++
      }
      if (fixed >= 0.76 * columns && Math.max(bright, dark) >= columns * 2 / 3) return true
    }
    return false
  }
  const rules: Pick<Viewport, "topRule" | "bottomRule"> = {}
  function depth(bottom: boolean) {
    let last = 0, motion = 0, edge = 0
    for (let i = 2; i < h * 0.34 && i - last < h * 0.115; i++) {
      const y = bottom ? h - 1 - i : i, inward = bottom ? -columns : columns
      const row = evidence(y, inward)
      if (row.boundary && last && i > h * 0.025 && divider(y, inward)) {
        rules[bottom ? "bottomRule" : "topRule"] = true
        return i + 1
      }
      // Stop at sustained moving content. An identical button or rule in
      // each repeating card must not turn the first/last card into a bar.
      if (row.fixed) {
        last = i + 1
        motion = 0
      } else if (row.moving && last) motion++
      else motion = Math.max(0, motion - 1)
      if (motion >= Math.max(8, h * 0.031)) break
      // A translucent backing can extend beyond its last fixed icon.
      // Follow a broad edge only when it is close to fixed evidence.
      if (row.boundary && last && i - last <= h * 0.045) edge = i + 1
    }
    return Math.max(last, edge)
  }
  const top = depth(false), end = h - depth(true)
  return { top, end, ...rules }
}

// Normalized cross-correlation is invariant to a local brightness shift and
// contrast change. This matters in the fade outside a floating toolbar.
function correlation(a: Fingerprint, y: number, b: Fingerprint, z: number) {
  const denom = a.norm[y] * b.norm[z]
  if (denom < 1) return 0
  let dot = 0
  const left = y * columns, right = z * columns
  for (let x = 0; x < columns; x++) dot += a.rows[left + x] * b.rows[right + x]
  return (dot - columns * a.mean[y] * b.mean[z]) / denom
}

// Clip isolated changes (caret, loading indicators), allow some pixel noise,
// and stop as soon as the accumulated error rules the row out.
function agrees(a: Fingerprint, y: number, b: Fingerprint, z: number, budget: number) {
  const left = y * columns, right = z * columns
  for (let x = 0; x < columns; x++) {
    const diff = Math.abs(a.rows[left + x] - b.rows[right + x])
    if (diff > 4) {
      budget -= Math.min(48, diff - 4)
      if (budget < 0) return false
    }
  }
  return true
}

// Index small vertical patterns independently across the width. A repeated
// pattern (e.g. a switch in every settings row) cannot vote for any shift.
// The same index is useful on both sides of a middle screenshot.
const landmarks = new WeakMap<Fingerprint, Map<number, number>>()
function indexPatches(frame: Fingerprint) {
  const cached = landmarks.get(frame)
  if (cached) return cached
  const index = new Map<number, number>()
  const { rows, height } = frame
  const radius = Math.max(1, Math.round(height / 800)), stride = columns * radius
  for (let y = radius; y < height - radius; y++) {
    for (let block = 0; block < 4; block++) {
      const start = y * columns + 16 * block
      let bits = 0, active = 0
      for (let x = start; x < start + 16; x++) {
        const dy = rows[x + stride] - rows[x - stride]
        const sign = dy > 8 ? 1 : dy < -8 ? 2 : rows[x] > 127 ? 3 : 0
        if (sign === 1 || sign === 2) active++
        bits = (bits << 2) | sign
      }
      if (active < 3) continue
      const key = (bits >>> 0) * 4 + block
      const prior = index.get(key)
      // A 2x or 3x rendering can replicate a stroke on adjacent rows.
      if (prior == null) index.set(key, y)
      else if (prior >= 0 && y - prior > 2 * radius) index.set(key, -1)
    }
  }
  landmarks.set(frame, index)
  return index
}

// A displacement in the original, untrimmed frames is just a proposal.
// It must be verified against the actual pixels before any crop.
export function edgeShift(a: Fingerprint, b: Fingerprint) {
  const upper = indexPatches(a), lower = indexPatches(b)
  const h = a.height, votes = new Uint32Array(2 * h)
  let peak = 0
  for (const [pattern, z] of lower) {
    if (z < 0) continue
    const y = upper.get(pattern)
    if (y == null || y < 0 || y === z) continue
    const p = h + y - z
    if (++votes[p] > votes[peak]) peak = p
  }
  const shift = peak - h
  if (shift <= 0 || votes[peak] < 6) return null
  for (let p = 0; p < votes.length; p++) {
    if (p !== peak && votes[p] * 2 >= votes[peak]) return null
  }
  return shift
}

// A raised dock can split the shared page in two. The small strip below
// the dock can establish motion even if the usable cut above it is blank.
// Keep this as a proposal until both regions pass a full-resolution check.
function narrowProbe(a: Fingerprint, b: Fingerprint, { top, end }: Viewport) {
  const h = a.height, dock = h - end, span = end - top
  const r = Math.max(1, Math.round(h / 1400)), step = r * columns
  const minTail = Math.max(6, Math.ceil(h * 0.005))
  if (dock < 2 * minTail || span < h * 0.35) return
  // Search both sides of zero overlap. Otherwise a real gap can make a
  // weaker, incorrect positive overlap win by default.
  const lo = span - Math.floor(h * 0.10), hi = Math.min(h - top - r, span + Math.floor(h * 0.07))
  const start = Math.max(top, r), last = h - r
  function gradients(f: Fingerprint, ref: Fingerprint, from: number, to: number) {
    const out = new Int8Array((to - from) * columns)
    for (let y = from; y < to; y++) {
      let active = 0
      const pos = (y - from) * columns
      for (let x = 0; x < columns; x++) {
        const p = y * columns + x
        const v = f.rows[p + step] - f.rows[p - step]
        if (Math.abs(v) < 12 || Math.abs(v - (ref.rows[p + step] - ref.rows[p - step])) < 10) continue
        out[pos + x] = Math.max(-64, Math.min(64, v))
        active++
      }
      // Ignore full-width rules and stationary controls.
      if (active > columns * 0.68) out.fill(0, pos, pos + columns)
    }
    return out
  }
  const upper = gradients(a, b, start + lo, last), lower = gradients(b, a, start, last - lo)
  const scores = new Float64Array(hi - lo + 1)
  for (let p = 0; p < lower.length; p++) {
    if (!lower[p]) continue
    for (let k = 0, q = p; k < scores.length && q < upper.length; k++, q += columns) {
      scores[k] += lower[p] * upper[q]
    }
  }
  let peak = 0
  for (let k = 1; k < scores.length; k++) if (scores[k] > scores[peak]) peak = k
  const shift = lo + peak
  if (scores[peak] <= 0) return
  for (let k = 0; k < scores.length; k++) {
    if (k !== peak && scores[k] >= scores[peak] * (Math.abs(k - peak) > 2 * r ? 0.62 : 0.98)) return
  }

  // A sliver of the same ad or the straight sides of identical buttons
  // must not override conflicting detail elsewhere in the two screens.
  let positive = 0, negative = 0
  for (let p = 0, q = peak * columns; q < upper.length; p++, q++) {
    const v = upper[q] * lower[p]
    if (v > 0) positive++
    if (v < 0) negative++
  }
  if (positive < 18 || negative > positive * 0.18) return

  // Seek a second, distinct run on the far side of the obstruction. A
  // home indicator can end this run before the last physical scanline.
  // Prefer exact rows so the dock's faint shadow does not extend the
  // proposed strip. Retry with the same color tolerance as repeated().
  let tail = 0, stop = 0
  for (const tolerance of [0, 4]) {
    let run = Math.max(start + shift, h - Math.min(Math.floor(dock * 0.6), Math.ceil(h * 0.055)))
    for (let y = run; y <= h; y++) {
      let x = 0
      const p = y * columns, q = (y - shift) * columns
      while (y < h && x < columns && Math.abs(a.rows[p + x] - b.rows[q + x]) <= tolerance) x++
      if (x === columns) continue
      if (y - run > stop - tail) { tail = run; stop = y }
      run = y + 1
    }
    if (stop - tail >= minTail) break
  }
  if (stop - tail < minTail) return
  if (shift > span) {
    // A shared banner can dominate the score even on unrelated pages.
    // Check the two margins beside the dock independently of the strip
    // below it. Skip the shadow near the bottom and ignore flat margins.
    let agree = 0, conflict = 0
    const until = Math.min(tail - r, h - Math.ceil(h * 0.035))
    const sides = [0, 1, columns - 2, columns - 1]
    for (let y = start + shift + r; y < until; y++) {
      for (const x of sides) {
        const p = (y - shift - start) * columns + x
        const v = upper[p + peak * columns] * lower[p]
        if (v > 0) agree++
        if (v < 0) conflict++
      }
    }
    if (conflict >= 8 && conflict > agree * 0.45) return
  }
  let features = 0, lines = 0, groups = 0, pivot = tail
  for (let y = tail + r; y < stop - r; y++) {
    let hits = 0, mask = 0
    for (let x = 0; x < columns; x++) {
      const p = (y - shift - start) * columns + x
      if (upper[p + peak * columns] * lower[p] <= 0) continue
      mask |= 1 << (x >> 3)
      hits++
    }
    if (hits) { lines++; features += hits; groups |= mask }
    if (a.texture[y] > a.texture[pivot]) pivot = y
  }
  if (lines < 4 || features < 12 || !(groups & (groups - 1))) return
  // Reject a repeated footer/card even when only one occurrence was in
  // the search window. Test the whole screen in both directions.
  function repeated(f: Fingerprint, at: number) {
    for (let y = 0; y <= h - (stop - tail); y++) {
      if (y === at || !agrees(a, pivot, f, y + pivot - tail, 0)) continue
      let j = 0
      while (j < stop - tail && agrees(a, tail + j, f, y + j, 0)) j++
      if (j === stop - tail) return true
    }
    return false
  }
  if (repeated(a, tail) || repeated(b, tail - shift)) return
  return { shift, tail, stop }
}

// The fixed controls can grow, collapse or float above a visible strip of
// content. Infer the usable overlap from matching pixels, independently of
// the initial top/bottom estimate. Do not cut through an obstruction.
function clearOverlap(a: Fingerprint, b: Fingerprint, top: number, end: number, moving: Uint8Array): Join | null {
  const shift = edgeShift(a, b) ?? 0
  if (!shift || shift >= end) return null
  const h = a.height, upper = indexPatches(a), lower = indexPatches(b)
  const limit = end - shift
  const minLength = Math.max(12, Math.ceil(h * 0.012))
  // Repeating controls can inflate the estimated header. If the proposed
  // offset would leave no usable rows, retry from the first visible motion.
  // Keep the lower bound on cropping the dock, including any gap below it.
  if (limit - top < minLength) {
    const firstChange = moving.indexOf(1)
    if (firstChange < 0 || limit - firstChange < minLength) return null
    top = firstChange
  }
  const matches = new Uint8Array(limit)
  let stripes = 0
  for (const [pattern, z] of lower) {
    if (z >= top && z < limit && upper.get(pattern) === z + shift) {
      matches[z] |= 1 << (pattern % 4)
      stripes |= matches[z]
    }
  }
  if (!(stripes & (stripes - 1))) return null
  // A floating button can split the overlap into two usable runs. Track
  // how many stationary pixels a cut would keep. Moving down one row
  // adds the upper copy's obstruction and removes the lower copy's.
  let first = 0, last = 0, start = top, hits = 0, min = 0, max = 0
  let evidence = 0, retained = 0, bestCost = Infinity
  for (let z = top; z <= limit; z++) {
    if (z < limit && agrees(a, z + shift, b, z, 32)) {
      if (matches[z]) {
        if (!hits) min = z
        hits++
        max = z
      }
      continue
    }
    const span = z - start
    if (span >= minLength && hits >= 2 && max - min >= Math.max(minLength / 2, span * 0.18)) {
      evidence += hits
      // Prefer a run that leaves fewer stationary controls in the result.
      // A long blank run on the far side of a button is a poor seam.
      const cost = retained - span / 8
      if (cost < bestCost) {
        bestCost = cost
        first = start
        last = z
      }
    }
    if (z < limit) {
      let fixed = 0
      for (let x = 0; x < columns; x++) {
        const j = z * columns + x, i = j + shift * columns
        if (Math.abs(a.rows[i] - b.rows[j]) < 24) continue
        if (Math.abs(a.rows[i] - b.rows[i]) <= 4) fixed++
        if (Math.abs(a.rows[j] - b.rows[j]) <= 4) fixed--
      }
      // Cap the contribution of a full-width panel at one row.
      retained += Math.max(-1, Math.min(1, fixed / 4))
    }
    start = z + 1
    hits = 0
  }
  const length = last - first
  if (evidence < 5) return null
  // A floating control may split a correct overlap. In that case some of
  // the unaffected columns should also support the offset beyond the cut.
  let left = first, right = last
  for (let z = top; z < limit; z++) {
    if (!matches[z]) continue
    left = Math.min(left, z)
    right = Math.max(right, z + 1)
  }
  if (Math.max(left - top, limit - right) > Math.max(h * 0.15, length)) return null
  // Identical pixels in the middle can also be two equally blurred
  // copies. If the detail on both sides remains highly correlated, let
  // the local registration and sharpness checks handle this overlap.
  function similar(start: number, stop: number) {
    if (stop - start < h * 0.05) return false
    let count = 0, score = 0
    for (let z = start; z < stop; z++) {
      if (Math.min(a.texture[z + shift], b.texture[z]) < 60) continue
      count++
      score += correlation(a, z + shift, b, z)
    }
    return count >= minLength && score > count * 0.78
  }
  if (similar(top, first) && similar(last, limit)) return null
  const mid = Math.floor((first + last) / 2)
  let cut = mid, cost = Infinity
  for (let z = first + Math.floor(length / 4); z < last - Math.floor(length / 4); z++) {
    const score = a.texture[z + shift] + b.texture[z] + 6 * Math.abs(z - mid)
    if (score < cost) {
      cut = z
      cost = score
    }
  }
  return { shift, cut: cut + shift, clear: true }
}

// Validate the final translation regardless of which matcher proposed it.
// Include moving detail just outside the initial bounds: repeated buttons
// sometimes make a card look like part of the fixed navigation bar.
function conflictsWithScroll(a: Fingerprint, b: Fingerprint, shift: number, moving: Uint8Array) {
  const h = a.height
  // Beware identical banners embedded in different documents. A blurred
  // bar can suppress detail on one side, but it rarely reverses many
  // strong edges in both copies. Ignore full-width dividers and panels.
  const radius = Math.max(1, Math.round(h / 800)), delta = columns * radius
  let conflicts = 0, different = 0, exact = 0
  for (let z = radius; z < h - shift - radius; z++) {
    if (!moving[z] || !moving[z + shift]) continue
    if (agrees(a, z + shift, b, z, 32)) {
      if (a.texture[z + shift] > 145) exact++
      continue
    }
    different++
    let strongA = 0, strongB = 0, opposite = 0
    for (let x = 0; x < columns; x++) {
      const j = z * columns + x, i = j + shift * columns
      const p = a.rows[i + delta] - a.rows[i - delta]
      const q = b.rows[j + delta] - b.rows[j - delta]
      if (Math.abs(p) > 90) strongA++
      if (Math.abs(q) > 90) strongB++
      if (Math.abs(p) <= 90 || Math.abs(q) <= 90 || p * q >= 0) continue
      // A toolbar can have stationary glyphs over a moving backdrop.
      if (Math.abs(p - (b.rows[i + delta] - b.rows[i - delta])) < 32 ||
          Math.abs(q - (a.rows[j + delta] - a.rows[j - delta])) < 32) continue
      opposite++
    }
    if (Math.max(strongA, strongB) < columns / 2) conflicts += opposite
  }
  // Allow more local disagreement when neither image has an intact run
  // (e.g. two columns with complementary distortion).
  return conflicts > Math.max(8, different * (exact >= 5 ? 0.25 : 0.5))
}

export function matchPair(a: Fingerprint, b: Fingerprint, bounds?: Viewport, fallback?: Fallback): Join | null {
  const h = a.height
  if (a.width !== b.width || h !== b.height) return null
  const moving = new Uint8Array(h)
  let changes = 0
  for (let y = 0; y < h; y++) {
    if (!agrees(a, y, b, y, 18)) {
      moving[y] = 1
      changes++
    }
  }
  if (!changes) return { shift: 0, cut: h }

  const area = bounds ?? detectViewport([a, b])
  const candidate = clearOverlap(a, b, area.top, area.end, moving)
    ?? matchRows(a, b, area, moving) ?? fallback?.(a, b, area) ?? null
  if (candidate && !candidate.review && candidate.method !== "stretch" &&
      conflictsWithScroll(a, b, candidate.shift, moving)) return null
  if (!candidate || candidate.review) {
    const probe = narrowProbe(a, b, area)
    if (probe) return { cut: area.end, shift: area.end - area.top, review: true, probe }
  }
  return candidate
}

function matchRows(a: Fingerprint, b: Fingerprint, { top, end }: Viewport, moving: Uint8Array): Join | null {
  const h = a.height
  // Featureless margins of a solid bar can extend beyond its last text.
  while (top < h * 0.25 && !moving[top]) top++
  while (end > h * 0.75 && !moving[end - 1]) end--

  const step = Math.max(1, Math.floor(h / 400))
  const minRows = Math.max(5, Math.ceil(0.014 * h / step))
  const scores = new Float32Array(h)
  let best = 0
  for (let shift = 1; shift <= end - top - Math.ceil(h * 0.026); shift++) {
    let count = 0, hits = 0, strong = 0, detailed = 0, first = -1, last = 0
    for (let z = top; z < end - shift; z += step) {
      const y = z + shift
      if (!moving[z] || !moving[y]) continue
      const strength = Math.max(a.texture[y], b.texture[z])
      if (strength < 54) continue
      count++
      const similarity = correlation(a, y, b, z)
      if (similarity < 0.94) continue
      if (first === -1) first = count
      last = count
      hits++
      if (similarity >= 0.985) strong++
      if (Math.min(a.texture[y], b.texture[z]) > 145) detailed++
    }
    // Reject coincidences consisting only of straight sides of buttons or avatars.
    if (hits < minRows || strong < minRows * 0.6 || detailed < 3) continue
    // The edge detector finds the last anchor, not necessarily the end of
    // its background. Discount mismatches right outside the matching run.
    const fringe = Math.floor(h * 0.036 / step)
    const useful = count - Math.min(first - 1, fringe) - Math.min(count - last, fringe)
    if (hits < useful * 0.68) continue
    // A little extra weight for a long match, but never break a near tie
    // just by picking the longest overlap in a repeated list.
    scores[shift] = (hits + strong) / (2 * useful) * (1 - 0.6 / (hits + 1))
    if (scores[shift] > scores[best]) best = shift
  }
  if (!best) return null
  for (let shift = 1; shift < h; shift++) {
    if (Math.abs(shift - best) > 2 && scores[shift] >= scores[best] - 0.085) return null
  }
  // A few aligned sides of recurring icons can score near 1.0 even when
  // the labels differ. Require distinct patches or rich matching detail.
  const upper = indexPatches(a)
  let support = 0
  for (const [pattern, z] of indexPatches(b)) {
    if (z >= top && z + best < end && upper.get(pattern) === z + best) support++
  }
  if (support < 2) {
    let rich = 0
    for (let z = top; z < end - best; z++) {
      if (moving[z] && moving[z + best] && Math.min(a.texture[z + best], b.texture[z]) > 480 &&
          correlation(a, z + best, b, z) > 0.97) rich++
    }
    if (rich < Math.max(6, (end - best - top) * 0.06)) return null
  }

  // Prefer a quiet seam near the middle of the overlap. Compare the full
  // vertical resolution around it to avoid cutting through a changing row.
  const middle = Math.round((top + end - best) / 2)
  const radius = Math.floor((end - best - top) / 3)
  let cut = middle + best, cost = Infinity
  for (let z = middle - radius; z <= middle + radius; z++) {
    if (!agrees(a, z + best, b, z, 30)) continue
    const value = b.texture[z] + Math.abs(z - middle) * 4
    if (value < cost) {
      cost = value
      cut = z + best
    }
  }
  return Number.isFinite(cost) ? { shift: best, cut } : null
}

// Never report an edge-only crop as a confirmed overlap. It is useful as an
// editable preview even when neither screenshot contains the obscured rows.
export function previewJoin(join: Join | null, bounds: Viewport, height: number): Join | null {
  if (join) return join
  const visible = bounds.end - bounds.top
  if (height - visible < height * 0.08) return null
  return { shift: visible, cut: bounds.end, review: true }
}

// Only replace a seam after the new image proves continuity on both sides.
export function bridgeGap(a: Fingerprint, middle: Fingerprint, b: Fingerprint, bounds: Viewport) {
  const left = matchPair(a, middle, bounds)
  const right = matchPair(middle, b, bounds)
  if (!left?.shift || !right?.shift || left.review || right.review || left.cut - left.shift > right.cut) return null
  return [left, right]
}

export function gapMarker(key: Fingerprint, end: number) {
  const diameter = Math.max(3, Math.round(key.width / 100))
  return { diameter, height: 5 * diameter, dark: key.mean[end - 1] < 128 }
}

export type Fallback = (a: Fingerprint, b: Fingerprint, bounds: Viewport) => Join | null

export function matchSequence(frames: Fingerprint[], fallback?: Fallback) {
  const bounds = detectViewport(frames)
  function align(keys: Fingerprint[]) {
    return keys.slice(1).map((next, i) => matchPair(keys[i], next, bounds, fallback))
  }
  const moving = (join: Join | null) => join && join.shift > 0 && !join.review
  let matches = align(frames)
  let reversed = false
  // Some pickers supply the newest photo first. Only flip the sequence
  // if there is evidence in that direction and none in the supplied order.
  if (!matches.some(moving) && matches.some(j => !j || j.review)) {
    const backward = align(frames.slice().reverse())
    const partial = (keys: Fingerprint[]) => keys.slice(1).some((next, i) => {
      const shift = edgeShift(keys[i], next)
      return shift && shift >= bounds.end - bounds.top
    })
    if (backward.some(moving) || (backward.some(j => j?.probe) && !matches.some(j => j?.probe)) ||
        (!matches.some(j => j?.review) &&
        (backward.some(j => j?.review) || (!partial(frames) && partial(frames.slice().reverse()))))) {
      matches = backward
      reversed = true
    }
  }
  const joins = matches.map(j => previewJoin(j, bounds, frames[0].height))
  return { bounds, reversed, joins }
}

export type Slice = { index: number, start: number, end: number }

export function planSlices(height: number, joins: Join[], trim?: Viewport): Slice[] {
  const slices: Slice[] = []
  let start = trim?.top ?? 0
  for (let index = 0; index < joins.length; index++) {
    const { shift, cut } = joins[index]
    if (shift === 0) continue
    if (!Number.isInteger(cut) || !Number.isInteger(shift) ||
        shift < 0 || cut > height || cut < shift || cut < start) {
      throw new Error(`第 ${index + 1} 张的裁剪范围有冲突，请调整相邻接缝。`)
    }
    if (cut === start && joins[index].review) {
      throw new Error("未确认的接缝不能整张裁掉，请减少相邻裁剪量。")
    }
    // Two close seams can touch. The middle screen then contributes no rows.
    if (cut > start) slices.push({ index, start, end: cut })
    start = cut - shift
  }
  const end = trim?.end ?? height
  if (start >= end) throw new Error("末张裁剪范围有冲突，请减少裁剪量或保留首尾栏。")
  slices.push({ index: joins.length, start, end })
  return slices
}
