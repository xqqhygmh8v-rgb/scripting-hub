import type { Fingerprint, Viewport } from "./matching"

// Divide the same row samples as fingerprint() into four independent strips.
// Vertical gradients suppress uniform panels and the sides of tall icons.
// Normalizing separately lets sharp and defocused strips vote together.
const strips = 4
function gradients(frame: Fingerprint, radius: number) {
  const stride = frame.rows.length / frame.height
  const block = stride / strips, delta = radius * stride
  const unit = new Float32Array(frame.rows.length)
  const active = new Uint8Array(frame.height * strips)
  for (let first = delta; first < unit.length - delta; first += block) {
    let energy = 0
    for (let k = first; k < first + block; k++) {
      const v = frame.rows[k + delta] - frame.rows[k - delta]
      energy += v * v
    }
    if (energy < block * 11 ** 2) continue
    active[first / block] = 1
    const norm = Math.sqrt(energy)
    for (let k = first; k < first + block; k++) {
      unit[k] = (frame.rows[k + delta] - frame.rows[k - delta]) / norm
    }
  }
  return { unit, active, block }
}

// Fallback registration when complete rows no longer agree. Return only a
// supported translation; the caller still has to choose the source pixels.
export function registerOverlap(a: Fingerprint, b: Fingerprint, bounds: Viewport):
  { shift: number, cut: number } | null {
  const { top, end } = bounds
  if (a.width !== b.width || a.height !== b.height || top < 0 || end > a.height) return null
  const span = end - top
  const radius = Math.max(2, Math.round(a.height / 400))
  const step = Math.ceil(span / 160)
  const maxShift = span - Math.max(70, Math.ceil(span * 0.14))
  if (maxShift < 1) return null
  const upper = gradients(a, radius), lower = gradients(b, radius)
  const { block } = upper
  const scores = new Float32Array(maxShift + 1)
  const supportX = new Uint16Array(strips), supportY = new Uint16Array(4)
  const seenY = new Uint16Array(4)
  let best = 0, supported = false
  // Include zero displacement as a competitor for identical or stationary UI.
  for (let d = 0; d <= maxShift; d++) {
    supportX.fill(0)
    supportY.fill(0)
    seenY.fill(0)
    let seen = 0, votes = 0, precise = 0, sum = 0
    for (let y = top + radius; y < end - radius - d; y += step) {
      const band = Math.floor(4 * (y - top) / (span - d))
      for (let x = 0; x < strips; x++) {
        const j = y * strips + x, i = j + d * strips
        if (!upper.active[i] && !lower.active[j]) continue
        seen++
        seenY[band]++
        if (!upper.active[i] || !lower.active[j]) continue
        let dot = 0
        for (let k = 0; k < block; k++) {
          dot += upper.unit[i * block + k] * lower.unit[j * block + k]
        }
        sum += dot
        if (dot <= 0.80) continue
        votes++
        supportY[band]++
        supportX[x]++
        if (dot > 0.99) precise++
      }
    }
    if (seen < 32) continue
    scores[d] = (sum + votes + 0.35 * precise) / (2.35 * seen)
    if (d !== 0 && scores[d] <= scores[best]) continue
    best = d
    // Reject narrow repeated UI, and apparent offsets supported only near
    // the centre, a common symptom of vertical stretching at both ends.
    supported = votes >= 18 && precise >= 4 &&
      supportX.filter(n => n >= Math.max(3, votes * 0.10)).length >= 3 &&
      // A shared block in only one half and unrelated details in the
      // other must not masquerade as a partially blurred overlap.
      (supportY[0] + supportY[1]) >= 0.25 * (seenY[0] + seenY[1]) &&
      (supportY[2] + supportY[3]) >= 0.25 * (seenY[2] + seenY[3]) &&
      supportY.every((n, band) => n >= 1 && n >= seenY[band] * 0.12)
  }
  if (!best || !supported || scores[best] < 0.35) return null
  for (let d = 0; d <= maxShift; d++) {
    if (d === best) continue
    // A smooth blur broadens a single peak. A separate peak points to
    // repetitive content and needs a larger margin to disambiguate.
    const margin = Math.abs(d - best) <= 2 ? 0.02 : 0.11
    if (scores[best] - scores[d] < margin) return null
  }
  // Identical cell borders and toggle shapes can outvote changing labels.
  // Recheck the winning offset at full y resolution on patches that have
  // both rising and falling strokes, excluding simple horizontal edges.
  let details = 0, consistent = 0
  for (let z = top + radius; z < end - radius - best; z++) {
    for (let x = 0; x < strips; x++) {
      const j = z * strips + x, i = j + best * strips
      if (!upper.active[i] || !lower.active[j]) continue
      let dot = 0, signsA = 0, signsB = 0
      for (let k = 0; k < block; k++) {
        const u = upper.unit[i * block + k], v = lower.unit[j * block + k]
        signsA |= u > 0.12 ? 1 : u < -0.12 ? 2 : 0
        signsB |= v > 0.12 ? 1 : v < -0.12 ? 2 : 0
        dot += u * v
      }
      if (signsA !== 3 && signsB !== 3) continue
      details++
      if (dot > 0.85) consistent++
    }
  }
  if (consistent < Math.max(4, details * 0.22)) return null
  const middle = Math.round((top + end + best) / 2)
  const range = Math.floor((span - best) / 5)
  let cut = middle, cost = Infinity
  for (let y = middle - range; y <= middle + range; y++) {
    const value = a.texture[y] + b.texture[y - best] + 6 * Math.abs(y - middle)
    if (value < cost) {
      cut = y
      cost = value
    }
  }
  return { shift: best, cut }
}
