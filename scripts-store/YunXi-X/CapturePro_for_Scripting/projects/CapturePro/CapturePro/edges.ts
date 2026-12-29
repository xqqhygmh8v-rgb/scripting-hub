import type { Fingerprint, Join, Viewport } from "./matching"

type EdgeReader = (index: number, start: number, end: number) => Uint8Array
type Motion = (a: Fingerprint, b: Fingerprint) => number | null

// Use native image slices for the analysis too. A full-resolution image can
// be much larger than the JS heap needed for a seam. All ends are exclusive.
function identicalEdge(width: number, height: number, read: EdgeReader,
    a: number, b: number, depth: number, bottom: boolean) {
  const stride = width * 4
  const step = Math.max(1, Math.floor(120000 / width))
  for (let d = 0; d < depth; d += step) {
    const rows = Math.min(step, depth - d)
    const first = bottom ? height - d - rows : d
    const left = read(a, first, first + rows), right = read(b, first, first + rows)
    for (let r = 0; r < rows; r++) {
      const start = (bottom ? rows - r - 1 : r) * stride
      for (let p = start; p < start + stride; p++) {
        if (left[p] !== right[p]) return d + r
      }
    }
  }
  return depth
}

// A sticky title can appear on the second screen. A raised dock may have
// real content below it. Only trim a continuous, unchanged outside edge.
export function outerEdges(keys: Fingerprint[], joins: Join[], bounds: Viewport, read: EdgeReader) {
  const { width, height } = keys[0], last = keys.length - 1
  const firstMove = joins.findIndex(j => j.shift > 0)
  let lastMove = last - 1
  while (lastMove >= 0 && !joins[lastMove].shift) lastMove--
  if (firstMove < 0) return { top: 0, end: height }
  const top = identicalEdge(width, height, read, 0, firstMove + 1, bounds.top, false)
  const trim = identicalEdge(width, height, read, lastMove, last, height - bounds.end, true)
  return { top, end: height - trim }
}

// The recurring icons located by detectViewport are an anchor, not
// necessarily the edge of the panel. A translucent panel can extend well
// past its icons. Look for a common horizontal rule close to that anchor.
// Do not infer controls just from blank padding or a wide area of motion.
function barDepths(keys: Fingerprint[], hint: number, bottom: boolean, rule?: boolean) {
  const height = keys[0].height, width = keys[0].rows.length / height
  const none = keys.map(() => 0)
  if (!hint || keys.length < 2) return none
  const quorum = Math.max(2, Math.ceil(keys.length * 2 / 3))
  const row = (d: number) => (bottom ? height - 1 - d : d) * width
  const last = Math.floor(Math.min(height * 0.34, hint + height * 0.064))
  const side = Math.floor(width / 4)
  let left = 0, right = 0, depth = hint
  for (let d = 1; d <= last; d++) {
    const p = row(d), q = row(d - 1)
    let movingEdge = 0
    for (let x = 0; x < width; x++) {
      let count = 0, lo = 255, hi = 0
      for (const key of keys) {
        const value = key.rows[p + x]
        if (Math.abs(value - key.rows[q + x]) >= 12) count++
        lo = Math.min(lo, value)
        hi = Math.max(hi, value)
      }
      if (d < hint) {
        if (x < side) left += hi - lo
        if (x >= width - side) right += hi - lo
      }
      if (count >= quorum) movingEdge++
    }
    // Gradients sampled two rows away may put the anchor just past a
    // divider. Snap an approximate anchor back, but never move a detected
    // divider to its panel side just because a glyph touches its page side.
    if (!rule && d >= hint - 2 && movingEdge >= 0.74 * width) depth = d
  }
  // A panel on one side with moving page content on the other is not
  // safe to remove with a full-width cut. Keep the column-based splice.
  const samples = Math.max(1, (hint - 1) * side)
  if (Math.max(left, right) > Math.max(32 * samples, 1.9 * Math.min(left, right) + 10 * samples)) return none
  if (bottom || keys.length < 3) return keys.map(() => depth)

  // Sticky tabs need not be present on the first screen. Stop at the
  // beginning of a sustained, wide divergence from the other headers.
  // Local changes such as clock digits and search suggestions don't count.
  const run = Math.max(3, Math.round(height * 0.005))
  return keys.map(key => {
    let streak = 0
    for (let d = 0; d < depth; d++) {
      let different = 0
      const start = row(d)
      for (let p = start; p < start + width; p++) {
        let lighter = 0, darker = 0
        for (const other of keys) {
          const diff = key.rows[p] - other.rows[p]
          if (diff > 14) lighter++
          if (diff < -14) darker++
        }
        if (Math.max(lighter, darker) >= quorum) different++
      }
      streak = different >= 0.45 * width ? streak + 1 : 0
      if (streak >= run) return d + 1 - run
    }
    return depth
  })
}

// A fixed bar at the outside of the finished screenshot belongs there.
// Treat an optional outer crop independently of repeated bars at gaps.
export function stripBars(keys: Fingerprint[], joins: Join[], bounds: Viewport,
    { trimOuter = false, trimGaps = true }: { trimOuter?: boolean, trimGaps?: boolean } = {}) {
  const height = keys[0].height
  const canTrim = (j: Join) => trimGaps && j.raw && !j.manual && j.shift === height && j.cut === height
  if (!trimOuter && !joins.some(canTrim)) return { top: 0, end: height, joins }
  const starts = barDepths(keys, bounds.top, false, bounds.topRule)
  const stops = barDepths(keys, height - bounds.end, true, bounds.bottomRule).map(d => height - d)
  let first = 0
  for (let i = 0; i < joins.length; i++) {
    const j = joins[i]
    if (!j.shift) continue
    if (!canTrim(j)) {
      // Leave room for manual cuts and the complete span of verified
      // non-horizontal seams, even with duplicate screenshots in between.
      let low = j.warp?.start ?? j.cut - j.shift, high = j.warp?.end ?? low
      if (j.seam) for (const z of j.seam) {
        low = Math.min(low, z)
        high = Math.max(high, z)
      }
      if (starts[first] >= j.shift + low) starts[first] = 0
      if (stops[i + 1] <= high) stops[i + 1] = height
    }
    if (first !== i) stops[i] = stops[first]
    first = i + 1
  }
  const trimmed = joins.map((j, i) => {
    if (!canTrim(j)) return j
    const cut = stops[i], shift = cut - starts[i + 1]
    if (j.gapShift && j.gapShift > shift && cut > j.gapShift && starts[i + 1] + j.gapShift < height) {
      return { cut, shift, review: true, barTrim: true, gapShift: j.gapShift, sharedRows: j.sharedRows }
    }
    return shift === height ? j : { cut, shift, review: true, barTrim: true }
  })
  return { top: trimOuter ? starts[0] : 0, end: trimOuter ? stops[first] : height, joins: trimmed }
}

// A proposal can be accurate even when no whole row is unobstructed.
// Accept only if every column can switch sources in a continuous run of
// equal original pixels. Check the rejected side for stationary controls
// or attenuated motion under a translucent panel. Otherwise keep both.
function columnSeam(width: number, height: number, shift: number, index: number, read: EdgeReader) {
  const rows = height - shift
  if (rows < 16 || rows * width > 700000) return null
  const a = read(index, shift, height), b = read(index + 1, 0, rows)
  const refA = read(index + 1, shift, height), refB = read(index, 0, rows)
  const seam = new Int32Array(width)
  const groups = 8
  const detail = new Uint32Array(groups)
  const least = Math.max(8, Math.min(32, Math.round(rows * 0.08)))
  const stride = width * 4
  const cell = Math.max(16, Math.ceil(width / 12)), across = Math.ceil(width / cell)
  const tileCount = 2 * across * Math.ceil(rows / cell)
  const discarded = new Float64Array(tileCount), kept = new Float64Array(tileCount)
  let min = rows, max = 0
  function same(u: Uint8Array, v: Uint8Array, p: number) {
    return u[p] === v[p] && u[p+1] === v[p+1] && u[p+2] === v[p+2] && u[p+3] === v[p+3]
  }
  for (let x = 0; x < width; x++) {
    let length = 0, start = 0, best = 0
    for (let z = 0; z <= rows; z++) {
      const p = z * stride + x * 4
      if (z < rows && same(a, b, p)) continue
      if (z - start > length) { best = start; length = z - start }
      start = z + 1
    }
    if (length < least) return null
    for (let z = 0; z < rows; z++) {
      if (z >= best && z < best + length) continue
      const p = z * stride + x * 4
      if (same(a, b, p)) continue
      const upper = z < best
      const t = 2 * (Math.floor(z / cell) * across + Math.floor(x / cell)) + (upper ? 1 : 0)
      for (let c = p; c < p + 3; c++) {
        const u = Math.abs(a[c] - refA[c]), v = Math.abs(b[c] - refB[c])
        discarded[t] += upper ? v : u
        kept[t] += upper ? u : v
      }
    }
    for (let z = best; z < best + length; z++) {
      const p = z * stride + x * 4
      // A shared fixed rectangle or blank padding cannot establish motion.
      if (Math.abs(a[p] - refA[p]) + Math.abs(a[p+1] - refA[p+1]) + Math.abs(a[p+2] - refA[p+2]) > 48 &&
          Math.abs(b[p] - refB[p]) + Math.abs(b[p+1] - refB[p+1]) + Math.abs(b[p+2] - refB[p+2]) > 48) {
        detail[Math.floor(x * groups / width)]++
      }
    }
    seam[x] = best + Math.floor(length / 2)
    min = Math.min(min, seam[x])
    max = Math.max(max, seam[x])
  }
  // Check each side of the seam separately, so a good match in one
  // column cannot compensate for motion discarded from a different one.
  for (let t = 0; t < tileCount; t++) {
    if (discarded[t] && (kept[t] < 512 || discarded[t] > 0.42 * kept[t])) return null
  }
  if (detail.some(n => n < Math.max(8, least * width / (groups * 16)))) return null
  const cut = shift + Math.floor((min + max) / 2)
  return min === max ? { shift, cut, clear: true } : { shift, cut, seam }
}

// A matching strip below the dock proves displacement, never a place to
// cut. Validate all its channels, then search strictly ABOVE the dock
// for an uninterrupted full-width run. Read only bounded native tiles.
function narrowSeam(key: Fingerprint, proposed: Join, read: EdgeReader, index: number): Join | null {
  const { shift, tail, stop } = proposed.probe!
  const top = proposed.cut - proposed.shift, limit = proposed.cut - shift
  const { width, height } = key
  const min = Math.max(4, Math.ceil(height * 0.002))
  if (limit > top && limit - top < min) return null
  const stride = width * 4, step = Math.max(1, Math.floor(120000 / width))
  function matchingRun(first: number, end: number, tolerance: number) {
    let start = first, best = first, length = 0
    for (let y = first; y < end; y += step) {
      const to = Math.min(y + step, end)
      const a = read(index, y + shift, to + shift), b = read(index + 1, y, to)
      for (let z = y; z < to; z++) {
        const p = (z - y) * stride
        for (let k = p; k < p + stride; k++) {
          if (a[k] === b[k]) continue
          if ((k & 3) === 3 || Math.abs(a[k] - b[k]) > tolerance) { start = z + 1; break }
        }
        if (z + 1 - start > length) { best = start; length = z + 1 - start }
      }
    }
    return { best, length }
  }
  // Allow tiny RGB differences in the motion reference only. The actual
  // cut needs identical RGBA bytes, even outside the sampled columns.
  if (matchingRun(tail - shift, stop - shift, 4).length !== stop - tail) return null
  // Matching below the obstruction proves motion even if there is no
  // unobscured row to cut on. Preserve both edges until the crop policy
  // is known. Never use this as proof that the missing area was visible.
  if (limit < top) {
    return { shift: height, cut: height, review: true, raw: true, gapShift: shift, sharedRows: stop - tail }
  }
  const { best, length } = matchingRun(top, limit, 0)
  if (length < min) return null
  // Stay away from strokes where possible, and never leave this run.
  const mid = best + Math.floor(length / 2), margin = Math.max(1, Math.floor(length / 4))
  let cut = mid
  for (let z = best + margin; z < best + length - margin; z++) {
    if (key.texture[z] + 4 * Math.abs(mid - z) < key.texture[cut] + 4 * Math.abs(mid - cut)) cut = z
  }
  return { shift, cut: shift + cut, clear: true, narrowRows: length }
}

// This final pass is shared by preview and export. No raw pixel arrays are
// retained between previews. A manual crop always overrides the automatic one.
export function protectEdges(keys: Fingerprint[], joins: (Join | null)[], read: EdgeReader, motion: Motion) {
  const { width, height } = keys[0]
  return joins.map((join, i): Join | null => {
    if (join?.manual || join?.raw || join?.seam) return join
    if (join?.shift === 0) {
      // The matching fingerprint ignores the extreme sides and samples only
      // 64 pixels per row. Never delete a frame on that evidence alone.
      if (identicalEdge(width, height, read, i, i + 1, height, false) === height) return join
    } else {
      if (join && !join.review) return join
      const measured = join?.probe ? narrowSeam(keys[i + 1], join, read, i) : null
      if (measured && !measured.review) return measured
      const shift = motion(keys[i], keys[i + 1])
      if (shift) {
        const verified = columnSeam(width, height, shift, i, read)
        if (verified) return verified
      }
      if (measured && (!shift || shift === measured.gapShift)) return measured
      if (!join) return null
    }
    return { cut: height, shift: height, review: true, raw: true }
  })
}
