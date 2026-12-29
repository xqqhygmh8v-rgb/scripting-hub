import type { Fingerprint, Join, Viewport } from "./matching"

// A vertically warped overlap has no single global offset. Match a sparse
// set of textured rows in both directions and cut at one actual correspondence.
export function registerStretch(a: Fingerprint, b: Fingerprint, bounds: Viewport): Join | null {
  const { top, end } = bounds
  const span = end - top, stride = a.rows.length / a.height
  if (a.width !== b.width || a.height !== b.height || top < 0 || end > a.height || span < 80) return null

  function locate(source: Fingerprint, z: number, target: Fingerprint) {
    if (source.texture[z] < 160) return -1
    let first = -1, best = -1, score = 0.94
    for (let y = top + 2; y < end - 2; y++) {
      if (target.texture[y] < 160) continue
      let dot = 0
      for (let x = 0; x < stride; x++) dot += source.rows[z * stride + x] * target.rows[y * stride + x]
      const r = (dot - stride * source.mean[z] * target.mean[y]) / (source.norm[z] * target.norm[y])
      if (r < 0.87) continue
      // Adjacent copies are possible during resampling. Any further copy
      // makes this row ambiguous, including one in the reverse direction.
      if (first < 0) first = y
      if (y - first > 2) return -1
      if (r > score) { best = y; score = r }
    }
    return best
  }

  const anchors: { z: number, d: number }[] = []
  const step = Math.ceil(span / 160)
  for (let z = top + 2; z < end - 2; z += step) {
    const y = locate(b, z, a)
    if (y < 0 || Math.abs(y - z) <= 2) continue
    if (Math.abs(locate(a, y, b) - z) <= 1) anchors.push({ z, d: y - z })
  }
  const n = anchors.length
  if (n < 16) return null
  const offsets = anchors.map(row => row.d).sort((x, y) => x - y)
  const tail = Math.floor(n / 10)
  if (offsets[0] <= 0 || offsets[n - 1] - offsets[0] > span * 0.06 ||
      offsets[n - 1 - tail] - offsets[tail] < 3) return null
  const overlap = span - offsets[Math.floor(n / 2)]
  if (anchors[0].z > top + 0.25 * overlap || anchors[n - 1].z < top + 0.75 * overlap) return null

  let result: Join | null = null, cost = Infinity
  for (let i = 0; i < n; i++) {
    const { z, d } = anchors[i]
    if (i > 0) {
      const dz = z - anchors[i - 1].z, drift = d - anchors[i - 1].d
      if (dz > overlap * 0.25 || dz + drift <= 0 || Math.abs(drift) > 1.5 + dz * 0.25) return null
    }
    // Require the actual pixels around the seam to agree, not just one row.
    const distance = Math.abs(z - top - overlap / 2)
    if (distance > overlap * 0.2) continue
    let error = 0
    for (let j = (z - 2) * stride; j < (z + 3) * stride; j++) {
      error += Math.abs(a.rows[j + d * stride] - b.rows[j])
    }
    error /= 5 * stride
    if (error > 10 || error + distance / step >= cost) continue
    cost = error + distance / step
    result = { shift: d, cut: z + d }
  }
  if (!result) return null
  // Estimate two opposing stretch ramps from the outside ends of the overlap.
  // Only infer a scale if both independently measured slopes agree in magnitude.
  const count = Math.floor(n * 0.30)
  function fit(first: boolean) {
    let x = 0, y = 0, xx = 0, xy = 0
    const values = first ? anchors.slice(0, count) : anchors.slice(-count)
    for (const { z, d } of values) {
      const u = first ? z : z + d
      x += u
      y += d
      xx += u * u
      xy += u * d
    }
    const slope = (count * xy - x * y) / (count * xx - x * x)
    return { slope, x: x / count, y: y / count, values }
  }
  const left = fit(true), right = fit(false)
  const rate = (right.slope - left.slope) / 2
  if (count < 5 || rate < 0.025 || rate > 0.19 || Math.abs(left.slope + right.slope) > 0.2 * rate) return result
  if (left.values.some(r => Math.abs(r.d - left.y + rate * (r.z - left.x)) > 1) ||
      right.values.some(r => Math.abs(r.d - right.y - rate * (r.z + r.d - right.x)) > 1)) return result
  const upper = Math.round(result.shift - left.y + rate * (result.cut - result.shift - left.x))
  const lower = Math.round(result.shift - right.y - rate * (result.cut - right.x))
  if (upper > 0 && lower > 0 && (upper + lower) / rate < overlap * 0.55) {
    result.stretch = { rate, upper, lower }
  }
  return result
}
