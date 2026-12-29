import type { Fingerprint, Join } from "./matching"

type ReadRows = (index: number, start: number, end: number) => Uint8Array

function colorDistance(a: Uint8Array, p: number, b: Uint8Array, q: number) {
  return Math.max(Math.abs(a[p] - b[q]), Math.abs(a[p+1] - b[q+1]),
    Math.abs(a[p+2] - b[q+2]), Math.abs(a[p+3] - b[q+3]))
}

// Another scroll on the same screen can reveal the page behind a dock.
// Learn the shape of each edge separately. Require all available reference
// views to agree and follow the page continuously out from the known body.
function exposedDepth(keys: Fingerprint[], joins: Join[], i: number, read: ReadRows,
    source: Uint8Array, width: number, rows: number, upper: boolean) {
  const edge = joins[i].cut, top = edge - joins[i].shift
  const from = upper ? edge : top - rows
  const stride = 4 * width
  const blocked = new Uint8Array(width * rows)
  let peers = 0
  for (let k = 0; k < joins.length; k++) {
    const ref = joins[k]
    if (k === i || !ref.clear || ref.manual || !ref.shift) continue
    const y = upper ? from : from + ref.shift
    const z = y - ref.shift
    if (upper ? z < top || z + rows > edge : y + rows > edge || y < top) continue
    const a = read(k, y, y + rows), b = read(k + 1, z, z + rows)
    for (let n = 0; n < blocked.length; n++) {
      if (colorDistance(a, 4*n, b, 4*n) > 2) blocked[n] = 1
    }
    peers++
  }
  const depth = new Uint16Array(width)
  if (peers >= 2) {
    // Erode the good mask by a pixel on either side of the boundary.
    for (let x = 0; x < width; x++) {
      for (let d = 0; d < rows; d++) {
        const n = (upper ? d : rows - 1 - d) * width + x
        if (blocked[n] || (x && blocked[n-1]) || (x+1 < width && blocked[n+1])) break
        depth[x]++
      }
    }
    return depth
  }

  // With just two shots, recognize a hard, stationary inset divider.
  // Confirm each uncovered side against the aligned page beyond the gap.
  // A change at a single screen coordinate can also be tinted glass.
  const h = keys[i].height, shift = joins[i].gapShift!
  const count = Math.min(rows, 2)
  const rim = upper ? edge : top - count
  const a = read(i, rim-1, rim+count+1), b = read(i+1, rim-1, rim+count+1)
  const side = upper ? -stride : stride
  let left = width, right = 0, longest = 0, run = 0, strong = 0
  for (let x = 0; x < width; x++) {
    const p = (upper ? 1 : count) * stride + 4*x
    if (colorDistance(a, p, b, p) <= 2) {
      if (Math.min(colorDistance(a,p,a,p+side), colorDistance(b,p,b,p+side)) >= 12) strong++
      run++
      if (run > longest) { longest = run; left = x+1-run; right = x+1 }
    } else run = 0
  }
  if (longest < width * 0.5 || strong < width * 0.45 || (left === 0 && right === width)) return depth
  const span = Math.min(Math.max(6, Math.round(width * 0.035)), upper ? h-shift-top : edge-shift)
  if (span < 5) return depth
  const start = upper ? top : edge-shift-span
  const u = read(i, start+shift, start+shift+span), v = read(i+1, start, start+span)
  const opposite = read(upper ? i+1 : i, from, from+rows)
  for (let x = 0; x < width; x++) {
    if (x >= left && x < right) continue
    let hits = 0
    for (let p = 4*x; p < u.length; p += stride) if (colorDistance(u,p,v,p) <= 2) hits++
    if (hits < 0.9 * span) continue
    let moving = 0
    for (let p = 4*x; p < source.length; p += stride) if (colorDistance(source,p,opposite,p) > 8) moving++
    if (moving >= Math.ceil(rows * 0.5)) depth[x] = rows
  }
  return depth
}

// Mark the widest unresolved region. Never paint over a recovered pixel,
// even for a thin gap, a split mask or a small transparent image.
function markMissing(bytes: Uint8Array, width: number, rows: number, mask: Uint8Array) {
  let best = 0, cx = 0, cy = 0
  for (let y = 0; y < rows; y++) {
    let run = 0
    for (let x = 0; x < width; x++) {
      run = mask[y*width+x] ? run + 1 : 0
      if (run > best || (run === best && Math.abs(y-rows/2) < Math.abs(cy-rows/2))) {
        best = run; cx = x - Math.floor(run/2); cy = y
      }
    }
  }
  if (!best) return
  const diameter = Math.max(1, Math.min(Math.round(width / 100), Math.floor(rows / 2), Math.floor(best / 6)))
  const shade = bytes[4 * (cy*width+cx)+1] > 128 ? 108 : 174
  for (const offset of [-2, 0, 2]) {
    const x0 = cx + offset*diameter
    for (let y = Math.max(0, cy-diameter); y <= Math.min(rows-1, cy+diameter); y++) {
      for (let x = Math.max(0, x0-diameter); x <= Math.min(width-1, x0+diameter); x++) {
        if ((x-x0)**2 + (y-cy)**2 > diameter**2/4 || !mask[y*width+x]) continue
        const p = 4*(y*width+x)
        bytes[p] = bytes[p+1] = bytes[p+2] = shade
      }
    }
  }
}

// Insert exactly the missing page interval, never another copy of the
// matching tail. Both screen crops and the user's manual cuts stay intact.
export function bridgeOcclusion(keys: Fingerprint[], joins: Join[], i: number, read: ReadRows, repair = true) {
  const j = joins[i]
  if (!j?.gapShift || !j.review || !j.barTrim || j.raw || j.manual) return null
  const { width, height } = keys[i], rows = j.gapShift - j.shift, stride = width * 4
  const edge = j.cut, top = edge - j.shift
  if (rows <= 0 || !Number.isInteger(rows) || rows * width > 500000 ||
      rows > height * 0.07 || top - rows < 1 || edge + rows >= height) return null
  const a = read(i, edge, edge+rows), b = read(i+1, top-rows, top)
  const up = exposedDepth(keys, joins, i, read, a, width, rows, true)
  const down = exposedDepth(keys, joins, i, read, b, width, rows, false)
  const bytes = new Uint8Array(rows*stride), mask = new Uint8Array(rows*width)
  const pad = Math.min(5, edge, height-top)
  const before = read(i, edge-pad, edge), after = read(i+1, top, top+pad)
  const neutral = keys[i].mean[edge-1] + keys[i+1].mean[top] < 256 ? 33 : 246
  let kept = 0, background = 0
  for (let x = 0; x < width; x++) {
    const p = (pad-1)*stride + x*4, q = x*4
    // A smooth, nearly uniform margin can be continued. Do not stretch
    // a stroke, photo or number into rows hidden in both originals.
    let flat = repair && before[p+3] === 255 && after[q+3] === 255 && colorDistance(before,p,after,q) <= 20
    for (let k = 1; flat && k < pad; k++) {
      if (colorDistance(before,p,before,p-k*stride) > 4 || colorDistance(after,q,after,q+k*stride) > 4) flat = false
    }
    for (let y = 0; y < rows; y++) {
      const n = y*width+x, at = n*4
      const upper = y < up[x], lower = y >= rows-down[x]
      const conflict = upper && lower && colorDistance(a,at,b,at) > 4
      if (!conflict && (upper || lower)) {
        const src = upper ? a : b
        for (let c = 0; c < 4; c++) bytes[at+c] = src[at+c]
        kept++
      } else {
        mask[n] = 1
        if (flat) background++
        const t = (y+1)/(rows+1)
        for (let c = 0; c < 3; c++) bytes[at+c] = flat ? Math.round(before[p+c]*(1-t)+after[q+c]*t) : neutral
        bytes[at+3] = 255
      }
    }
  }
  markMissing(bytes, width, rows, mask)
  return { bytes, rows, kept, background, mask }
}
