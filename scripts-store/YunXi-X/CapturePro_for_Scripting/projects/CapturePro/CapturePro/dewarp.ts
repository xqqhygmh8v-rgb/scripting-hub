import type { Fingerprint, Viewport } from "./matching"

// A candidate translation near the middle of the overlap, where opposite
// distortions are weakest. Never apply this offset until a field fits too.
function waveCandidate(a: Fingerprint, b: Fingerprint, bounds: Viewport) {
  let { top, end } = bounds
  const h = a.height, n = a.rows.length / h
  const still = (y: number) => a.mean[y] === b.mean[y] && a.norm[y] === b.norm[y]
  while (top < h * 0.3 && still(top)) top++
  while (end > h * 0.7 && still(end - 1)) end--
  const scores = new Float32Array(h)
  let best = 0
  for (let shift = 0; shift <= end - top - 112; shift++) {
    const size = end - top - shift, margin = Math.round(size * 0.35)
    const step = Math.ceil(size / 240)
    let dot = 0, aa = 0, bb = 0
    for (let y = top + margin; y < end - shift - margin; y += step) {
      const z = y + shift
      for (let x = 0; x < n; x++) {
        const u = a.rows[z * n + x] - a.mean[z], v = b.rows[y * n + x] - b.mean[y]
        dot += u * v
        aa += u * u
        bb += v * v
      }
    }
    if (aa && bb) scores[shift] = dot / Math.sqrt(aa * bb)
    if (scores[shift] > scores[best]) best = shift
  }
  if (!best || scores[best] < 0.40 || scores[best] > 0.90) return null
  for (let i = 0; i < scores.length; i++) {
    if (i !== best && scores[best] - scores[i] < (Math.abs(i - best) <= 3 ? 0.015 : 0.10)) return null
  }
  return { start: top, end: end - best, shift: best }
}

// Search textured patches for unambiguous, small 2D translations. Use a
// bounded lattice and a clipped error so individual outliers cannot dominate.
function waveSamples(a: Uint8Array, b: Uint8Array, w: number, h: number) {
  const result: { x: number, points: { y: number, dy: number }[] }[] = []
  const rx = Math.min(12, Math.max(4, Math.round(w / 50)))
  const ry = Math.min(15, Math.max(5, Math.round(h / 26)))
  for (let x = rx + 4; x < w - rx - 3; x += Math.ceil(w / 64)) {
    const points: { y: number, dy: number }[] = []
    for (let y = ry + 5; y < h - ry - 4; y += Math.ceil(h / 30)) {
      const p = (y * w + x) * 4 + 1
      let min = 255, max = 0
      for (let j = -4; j <= 4; j++) {
        for (let i = -3; i <= 3; i++) {
          const value = b[p + 4 * (j * w + i)]
          min = Math.min(min, value)
          max = Math.max(max, value)
        }
      }
      if (max - min < 65) continue
      let best = Infinity, next = Infinity, dy = 0
      for (let u = -rx; u <= rx; u++) {
        for (let v = -ry; v <= ry; v++) {
          const delta = (v * w + u) * 4
          let cost = 0
          for (let j = -4; j <= 4 && cost < next; j++) {
            const row = p + j * w * 4
            for (let i = row - 12; i <= row + 12; i += 4) {
              cost += Math.min(80, Math.abs(b[i] - a[i + delta]))
            }
          }
          if (cost < best) {
            next = best
            best = cost
            dy = v
          } else if (cost < next) next = cost
        }
      }
      if (best <= 700 && next >= best + 170) points.push({ y: y + dy / 2, dy })
    }
    if (points.length >= 5 && points[0].y < h * 0.4 && points[points.length - 1].y > h * 0.6) {
      result.push({ x, points })
    }
  }
  return result
}

// Estimate both ramps from observations of their difference. Fit one shared
// onset and a signed vertical rate per strip. Straight or one-sided stretches
// and noisy, unsupported flow do not qualify for this correction.
function fitWave(samples: ReturnType<typeof waveSamples>, w: number, h: number) {
  if (samples.length < 16 || samples[0].x > w / 3 || samples[samples.length - 1].x < w * 2 / 3) return null
  let best = Infinity, onset = 0, base = 0
  let slopes: number[] = []
  for (let k = 0; k <= 32; k++) {
    const start = h * k / 64
    const rates: number[] = []
    let error = 0, energy = 0
    for (const { points } of samples) {
      let xx = 0, xy = 0, yy = 0
      for (const { y, dy } of points) {
        const depth = Math.max(0, h - start - y) - Math.max(0, y - start)
        xx += depth * depth
        xy += depth * dy
        yy += dy * dy
      }
      const slope = xy / xx
      rates.push(slope)
      error += yy - slope * xy
      energy += yy
    }
    if (!energy) return null
    const loss = error / energy
    if (k === 0) base = loss
    if (loss < best) {
      best = loss
      onset = start
      slopes = rates
    }
  }
  if (best > 0.1 || best > base * 0.95 || onset < h / 4 || onset >= h / 2 ||
      slopes.filter(v => v > 0.015).length < 4 || slopes.filter(v => v < -0.015).length < 4 ||
      slopes.some(v => Math.abs(v) > 0.12)) return null

  const rate = new Float32Array(w)
  for (let i = 1; i < slopes.length; i++) {
    const left = samples[i - 1].x, right = samples[i].x
    if (right - left > w / 10) continue
    for (let x = left; x <= right; x++) {
      const t = (x - left) / (right - left)
      rate[x] = (1 - t) * slopes[i - 1] + t * slopes[i]
    }
  }
  // Fade back to no correction near columns without enough observations.
  const extent = Math.ceil(w * 0.025)
  for (let i = 0; i < slopes.length; i++) {
    const x = samples[i].x
    for (const dir of [-1, 1]) {
      const neighbour = samples[i + dir]
      if (neighbour && Math.abs(neighbour.x - x) <= w / 10) continue
      for (let d = 0; d < extent; d++) {
        const j = x + dir * d
        if (j >= 0 && j < w) rate[j] = (1 - d / extent) * slopes[i]
      }
    }
  }
  return { onset, rate }
}

// Invert the estimated piecewise linear ramp by nearest source pixel.
function waveRow(y: number, depth: number, rate: number, first: boolean) {
  return y - Math.round(depth * rate / (first ? 1 + rate : 1 - rate))
}

// Integrate only strongly supported horizontal steps from the undistorted
// side towards the join. Reject offsets too large for this small-warp model.
function waveDrift(image: Uint8Array, w: number, h: number, start: number, stop: number, dir: number) {
  const drift = new Int16Array(h)
  for (let y = start; y !== stop; y += dir) {
    const p = y * w * 4 + 1, delta = dir * w * 4
    let flat = 0, left = 0, right = 0
    for (let j = p + 4; j < p + (w - 1) * 4; j += 4) {
      flat += Math.abs(image[j] - image[j - delta])
      left += Math.abs(image[j] - image[j - delta - 4])
      right += Math.abs(image[j] - image[j - delta + 4])
    }
    const step = flat > 3 * w && Math.min(left, right) < flat * 0.78 ? (left < right ? -1 : 1) : 0
    drift[y] = drift[y - dir] + step
    if (Math.abs(drift[y]) > 0.02 * w) return null
  }
  return drift
}

// start/end are rows of the lower image; cut is in the upper image.
export function tryDewarp(a: Fingerprint, b: Fingerprint, bounds: Viewport,
    read: (side: 0 | 1, begin: number, end: number) => Uint8Array) {
  if (a.width !== b.width || a.height !== b.height || bounds.top < 0 || bounds.end > a.height) return null
  const candidate = waveCandidate(a, b, bounds)
  if (!candidate) return null
  const { start, end, shift } = candidate
  const w = a.width, h = end - start, mid = Math.floor(h / 2)
  if (w * h > 600000) return null
  const upper = read(0, start + shift, end + shift), lower = read(1, start, end)
  if (upper.length !== w * h * 4 || lower.length !== upper.length) return null
  const fit = fitWave(waveSamples(upper, lower, w, h), w, h)
  if (!fit) return null
  const { onset, rate } = fit
  const margin = Math.floor(onset * 0.8), radius = Math.round(h * 0.02)
  const reach = radius + Math.ceil(h * 0.04)
  const dxA = waveDrift(upper, w, h, margin, mid + reach, 1)
  const dxB = waveDrift(lower, w, h, h - margin, mid - reach, -1)
  if (!dxA || !dxB) return null
  // Check whether aligning the two views improves the same strip around the
  // proposed seam. If it would increase disagreement, leave it for review.
  let before = 0, after = 0, total = 0
  for (let y = mid - radius; y < mid + radius; y++) {
    for (let x = Math.ceil(w * 0.03); x < w * 0.97; x++) {
      const index = (y * w + x) * 4
      const ay = waveRow(y, Math.max(y - onset, 0), rate[x], true)
      const by = waveRow(y, Math.max(h - 1 - y - onset, 0), rate[x], false)
      const u = (ay * w + x - dxA[ay]) * 4
      const v = (by * w + x - dxB[by]) * 4
      for (let c = 0; c < 3; c++) {
        before += Math.abs(upper[index + c] - lower[index + c])
        after += Math.abs(upper[u + c] - lower[v + c])
        total++
      }
    }
  }
  if (before < total || after > 10 * total || after > 0.8 * before) return null
  const bytes = new Uint8Array(upper.length)
  for (let y = 0; y < h; y++) {
    const first = y < mid
    const image = first ? upper : lower, dx = first ? dxA : dxB
    const depth = Math.max(0, (first ? y : h - 1 - y) - onset)
    for (let x = 0; x < w; x++) {
      const sy = waveRow(y, depth, rate[x], first)
      const sx = Math.max(0, Math.min(w - 1, x - dx[sy]))
      const i = (sy * w + sx) * 4, j = (y * w + x) * 4
      for (let c = 0; c < 4; c++) bytes[j + c] = image[i + c]
    }
  }
  return { start, end, shift, cut: start + shift + mid, bytes }
}
