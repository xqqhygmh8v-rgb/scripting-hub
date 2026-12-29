import type { Fingerprint, Join } from "./matching"
import type { bridgeOcclusion } from "./occlusion"
import type { createCNN, createConvolution } from "./cnn"

type GapBand = NonNullable<ReturnType<typeof bridgeOcclusion>>
type GlassReader = (index:number, start:number, end:number) => Uint8Array
type GlassPair = { seen: Uint8Array, clear: Uint8Array }
type GlassEstimate = { bytes: Uint8Array, base: Uint8Array, changed: number, transmitted: number, ms: number, softened: boolean, specialized?: boolean, limited?: number }

// Compare a screen coordinate through the material with the SAME piece
// of page, visible in a neighbouring shot. No examples from the gap itself.
function sampleGlass(keys: Fingerprint[], joins: Join[], i: number, read: GlassReader,
    rows: number, upper: boolean) {
  const { cut, shift } = joins[i], top = cut - shift
  const from = upper ? cut : top - rows
  const pairs: GlassPair[] = []
  for (let k = 0; k < joins.length && pairs.length < 4; k++) {
    const ref = joins[k]
    if (k === i || !ref.clear || ref.manual || !ref.shift) continue
    const at = from + (upper ? -ref.shift : ref.shift)
    if (at < top || at + rows > cut || from < 0 || from + rows > keys[k].height) continue
    pairs.push({
      seen: read(upper ? k : k+1, from, from+rows),
      clear: read(upper ? k+1 : k, at, at+rows)
    })
  }
  return pairs
}

function glassMedian(bins: Uint32Array) {
  let n = 0
  for (const count of bins) n += count
  for (let k = 0; k < bins.length; k++) if ((n -= 2*bins[k]) <= 0) return k
  return 0
}

// A local colour under frosted glass is approximately a * blurred_RGB + b.
// Estimate a by differencing views to cancel the fixed layer. Take the
// median over pixels with a measurable change of background. The foreground
// icons have zero transmission. Never sharpen the overlaid controls.
function fitGlass(pairs: GlassPair[], mask: Uint8Array, width: number, first = 0, last = mask.length) {
  if (pairs.length < 2) return null
  const slopes = new Uint32Array(257)
  const stride = width * 4
  const step = Math.max(1, Math.floor((last-first)/24000))
  let support = 0, votes = 0
  for (let n = first+width; n < last-width; n += step) {
    if (!mask[n]) continue
    const p = 4*n+1
    let best = 0, delta = 0
    for (let j = 0; j < pairs.length; j++) {
      const u = pairs[j]
      for (let k = 0; k < j; k++) {
        const v = pairs[k]
        const d = u.clear[p] - v.clear[p]
        if (Math.abs(d) < 32 || Math.abs(d) <= Math.abs(best)) continue
        // Prefer broad changes over single strokes attenuated by blur.
        if (Math.abs(u.clear[p-stride]-v.clear[p-stride]-d) > 24 ||
            Math.abs(u.clear[p+stride]-v.clear[p+stride]-d) > 24 ||
            Math.abs(u.clear[p-4]-v.clear[p-4]-d) > 24 ||
            Math.abs(u.clear[p+4]-v.clear[p+4]-d) > 24) continue
        best = d
        delta = u.seen[p] - v.seen[p]
      }
    }
    if (!best) continue
    votes++
    const ratio = delta / best
    if (ratio < 0.06 || ratio > 1.06) continue
    slopes[Math.min(256,Math.round(ratio*256))]++
    support++
  }
  if (support < 24 || support < votes*0.15) return null
  const gain = glassMedian(slopes) / 256
  const colors = [new Uint32Array(511),new Uint32Array(511),new Uint32Array(511)]
  for (let n = first+width; n < last-width; n += step) {
    if (!mask[n]) continue
    for (const { seen, clear } of pairs) {
      for (let c = n*4; c < n*4+3; c++) colors[c%4][255 + Math.round(seen[c]-gain*clear[c])]++
    }
  }
  const bias = colors.map(b => glassMedian(b)-255)
  let close = 0
  for (let k = 0; k < slopes.length; k++) if (Math.abs(k/256-gain) < .04) close += slopes[k]
  return { gain, bias, consistent: close >= .65*support }
}

function estimateGlass(pairs: GlassPair[], band: GapBand, width: number, observed: Uint8Array,
    source: Uint8Array, strength: Uint8Array, fit: NonNullable<ReturnType<typeof fitGlass>>) {
  const { mask } = band
  // Material thickness can change from the rim to the middle. Only
  // override a global estimate when a narrower band agrees internally.
  const depth = Math.max(8, Math.round(band.rows/8))
  const profile = []
  for (let y=0; y<band.rows; y+=depth) {
    const local = fit.consistent ? null : fitGlass(pairs, mask, width,
      Math.max(0,y-2)*width, Math.min(band.rows,y+depth+2)*width)
    profile.push(local?.consistent ? local : fit)
  }
  let samples = 0
  const stride = width*4
  for (let n = width; n < mask.length-width; n++) {
    if (!mask[n] || n%width === 0 || n%width === width-1) continue
    const { gain, bias } = profile[Math.floor(n/(width*depth))]
    const p = n*4
    if (observed[p+3] !== 255) continue
    let low = 255, high = 0, loSrc = 255, hiSrc = 0, errors = 0
    for (const { seen, clear } of pairs) {
      low = Math.min(low, seen[p+1]); high = Math.max(high, seen[p+1])
      loSrc = Math.min(loSrc, clear[p+1]); hiSrc = Math.max(hiSrc, clear[p+1])
      let err = 0
      for (let c = p; c < p+3; c++) {
        const avg = (clear[c-stride-4]+clear[c-stride]+clear[c-stride+4]+
          clear[c-4]+clear[c]+clear[c+4]+clear[c+stride-4]+clear[c+stride]+clear[c+stride+4])/9
        err = Math.max(err, Math.abs(seen[c]-gain*avg-bias[c%4]))
      }
      if (err > 4 + 24*gain) errors++
    }
    if (errors*2 >= pairs.length || (high-low < 3 && gain*(hiSrc-loSrc) > 12)) continue
    const score = Math.round(200 * gain * (1-errors/pairs.length))
    if (score <= strength[n]) continue
    let valid = true
    for (let c = 0; c < 3; c++) {
      const v = (observed[p+c]-bias[c])/gain
      if (v < -30 || v > 285) valid = false
    }
    if (!valid) continue
    for (let c = 0; c < 3; c++) {
      source[p+c] = Math.min(255, Math.max(0, Math.round((observed[p+c]-bias[c])/gain)))
    }
    strength[n] = score
    samples++
  }
  return fit.consistent ? samples : -samples
}

// Fill the holes where opaque controls were removed. Prefer the closer
// pair of trustworthy edges. This interpolation is not a CNN prediction.
function interpolateGlass(src: Uint8Array, valid: Uint8Array, width: number, rows: number) {
  const left = new Int32Array(valid.length), right = new Int32Array(valid.length)
  for (let y = 1; y <= rows; y++) {
    let a = -1, b = -1
    for (let x = 0; x < width; x++) {
      const u = y*width+x, v = y*width+width-1-x
      if (valid[u]) a = u
      if (valid[v]) b = v
      left[u] = a
      right[v] = b
    }
  }
  for (let x = 0; x < width; x++) {
    let u = x
    for (let y = 1; y <= rows+1; y++) {
      const v = y*width+x
      if (!valid[v]) continue
      for (let p = u+width; p < v; p += width) {
        const a = left[p], b = right[p], dy = (v-u)/width, dx = b-a
        const f = a < 0 || b < 0 ? 0 : dy*dy/(dy*dy+dx*dx)
        for (let c = 0; c < 3; c++) {
          const vertical = (src[4*u+c]*(v-p)+src[4*v+c]*(p-u))/(v-u)
          const lateral = f ? (src[4*a+c]*(b-p)+src[4*b+c]*(p-a))/dx : 0
          src[4*p+c] = Math.round(vertical*(1-f)+lateral*f)
        }
      }
      u = v
    }
  }
}

// A curved, reflective rim violates the single-transmission fit. Let the
// colour of the nearest clear edge guide the first rows of the estimate.
// Diffuse unreliable high frequencies in two dimensions so a covered icon
// does not turn the last clear row into long vertical streaks.
function softenRim(src: Uint8Array, mask: Uint8Array, valid: Uint8Array, width: number,
    rows: number, pad: number, flat: boolean, fromTop: boolean) {
  const stride = width*4, start = pad*stride
  const original = src.slice(start, start+rows*stride)
  for (let x = 0; x < width; x++) {
    let distance = 0
    const sign = fromTop ? 1 : -1
    for (let y = 0; y < rows; y++) {
      const n = (fromTop ? y : rows-1-y)*width+x
      if (!mask[n]) { distance = 0; continue }
      distance++
      const at = start+4*n, anchor = at - distance*stride*sign
      const t = distance/(rows+1)
      const older = anchor - sign*stride*(pad-1)
      let variation = 0
      for (let c=0; c<3; c++) variation = Math.max(variation, Math.abs(src[anchor+c]-src[older+c]))
      const weight = Math.min(1, distance/Math.max(5, rows*.08)) *
        (valid[width+n] ? 1 : variation < 11 ? .78 : .94)
      for (let c=0; c<3; c++) {
        const end = start+4*x+c+(fromTop ? rows*stride : -stride)
        const v = src[anchor+c]
        if (flat && Math.abs(src[end]-v) < 24) {
          const ramp = v + (src[end]-v)*t
          src[at+c] = Math.round(ramp + Math.max(-2,Math.min(2,(src[at+c]-ramp)*.12)))
        } else {
          src[at+c] = Math.round(v + weight*(src[at+c]-v))
        }
      }
    }
  }
  if (flat) return
  // Separable low-pass filter with fixed boundary conditions. Seed the
  // interior with the measured colours, never an icon from the raw view.
  const tmp = src.slice()
  for (const d of [1,2,1]) {
    for (let n=0; n<mask.length; n++) {
      if (!mask[n]) continue
      const p = start+4*n, dx = 4*Math.min(d,n%width,width-1-n%width)
      for (let c=p; c<p+3; c++) tmp[c] = (src[c-dx]+2*src[c]+src[c+dx]+2)>>2
    }
    for (let n=0; n<mask.length; n++) {
      if (!mask[n]) continue
      const p = start+4*n, y = Math.floor(n/width)
      const a = stride*Math.min(d,y+(fromTop ? 1 : 0))
      const b = stride*Math.min(d,rows-y-(fromTop ? 1 : 0))
      for (let c=p; c<p+3; c++) src[c] = (tmp[c-a]+2*tmp[c]+tmp[c+b]+2)>>2
    }
  }
  // Retain a small amount of observed texture away from the reflective
  // rim. No detail is taken from interpolated holes.
  for (let n=0; n<mask.length; n++) {
    if (!mask[n] || !valid[width+n]) continue
    for (let p=4*n; p<4*n+3; p++) {
      const v = src[start+p]
      src[start+p] = v + Math.round(Math.max(-5, Math.min(5,(original[p]-v)*.14)))
    }
  }
}

type DockReference = { pairs: GlassPair[], observed: Uint8Array, gain: number }

function* prepareGlass(band: GapBand, keys: Fingerprint[], joins: Join[], i: number, read: GlassReader) {
  let reference: DockReference | undefined
  const j = joins[i], { width, height } = keys[i], { rows, mask } = band
  if (!j?.barTrim || !j.gapShift || j.raw || j.manual || !j.review ||
      j.gapShift - j.shift !== rows || mask.length !== rows*width || !mask.includes(1)) return null
  const top = j.cut - j.shift, stride = width * 4
  const pad = Math.min(10, j.cut, height-top)
  if (pad < 1 || rows < 3 || (rows+2*pad)*width > 600000) return null
  const data = new Uint8Array(band.bytes), power = new Uint8Array(mask.length)
  let above = 0, below = 0
  for (const upper of [true, false]) {
    const pairs = sampleGlass(keys, joins, i, read, rows, upper)
    if (pairs.length < 2) continue
    const a = upper ? read(i,j.cut,j.cut+rows) : read(i+1,top-rows,top)
    const fit = fitGlass(pairs, band.mask, width)
    if (!fit) continue
    const count = estimateGlass(pairs, band, width, a, data, power, fit)
    if (Math.abs(count) > Math.abs(above)) reference = { pairs: pairs.slice(0,3), observed: a, gain: fit.gain }
    if (upper) above = count
    else below = count
    yield
  }
  const before = read(i,j.cut-pad,j.cut), after = read(i+1,top,top+pad)
  let transmitted = 0, missing = 0, smooth = 0
  const valid = new Uint8Array((rows+2)*width)
  valid.fill(1,0,width)
  valid.fill(1,valid.length-width)
  for (let n = 0; n < mask.length; n++) {
    if (!mask[n]) { valid[width+n] = 1; continue }
    missing++
    const q = 4*(n%width), p = (pad-1)*stride+q
    if (before[p+3] !== 255 || after[q+3] !== 255) return null
    let diff = 0, detail = 0
    for (let c = 0; c < 3; c++) {
      diff = Math.max(diff,Math.abs(before[p+c]-after[q+c]))
      detail = Math.max(detail,Math.abs(before[p+c]-data[n*4+c]))
    }
    if (diff < 22) smooth++
    // Short gutters between cards often coincide with the reflective
    // rim. A near-flat boundary is more reliable there than unmixing.
    if (power[n] && !(rows <= height*.009 && diff < 22 && detail < 18)) {
      valid[width+n] = 1
      transmitted++
    }
  }
  if (transmitted < 0.12*missing && !(rows <= height*.009 && smooth > .88*missing)) return null
  const src = new Uint8Array((rows+2*pad)*stride)
  src.set(before)
  src.set(data,pad*stride)
  src.set(after,(pad+rows)*stride)
  interpolateGlass(src.subarray((pad-1)*stride), valid, width, rows)
  const fromTop = Math.abs(above) >= Math.abs(below)
  const flat = rows <= height*.009 && smooth > .88*missing && transmitted < .25*missing
  const softened = (fromTop ? above : below) < 0 || flat
  if (softened) {
    softenRim(src,mask,valid,width,rows,pad,flat,fromTop)
    yield
  }
  const gutter = rows <= height*.009 && smooth > .88*missing
  return { width, rows, mask, valid, data, src, gutter, pad, stride, softened, flat, transmitted, reference, fromTop }
}

// The pre-trained model estimates a high-frequency luminance residual.
// Only its input is reconstructed here. It never sees an ellipsis and its
// output cannot replace pixels already verified by the original matcher.
export function* inferGlass(band: GapBand, keys: Fingerprint[], joins: Join[], i: number,
    read: GlassReader, model: Pick<ReturnType<typeof createCNN>, "tiles">): Generator<void, GlassEstimate | null> {
  const state = yield* prepareGlass(band, keys, joins, i, read)
  if (!state) return null
  return yield* deblurGlass(state, model)
}

function* deblurGlass(state: GlassState, model: Pick<ReturnType<typeof createCNN>, "tiles">) {
  const { width, rows, mask, valid, data, src, pad, stride, softened, transmitted } = state
  const target = src.slice(), eligible = new Uint8Array(src.length/4)
  for (let n = 0; n < mask.length; n++) if (mask[n] && valid[width+n]) eligible[pad*width+n] = 1
  yield
  const job = transmitted ? model.tiles(src, target, width, eligible) : null
  let ms = 0, changed = 0
  while (job) {
    const start = Date.now()
    const step = job.next()
    ms += Date.now()-start
    if (step.done) break
    yield
  }
  for (let n = 0; n < mask.length; n++) {
    if (!mask[n]) continue
    const p = n*4, q = p+pad*stride
    let modified = false
    for (let c = 0; c < 3; c++) {
      const delta = target[q+c]-src[q+c]
      const correction = eligible[n+pad*width] ? Math.round(delta*.8) : 0
      if (correction) modified = true
      data[p+c] = src[q+c]+correction
    }
    if (modified) changed++
  }
  return { bytes: data, base: src.subarray(pad*stride,(pad+rows)*stride), changed, transmitted, ms, softened }
}

// Each cell represents a small rectangle, independent of screen scale.
// The network sees one channel at a time. The same kernel serves R, G and
// B. Pixel positions in the reference pairs are aligned by scroll offset.
type DockModel = { convolve: ReturnType<typeof createConvolution>, deblur?: Pick<ReturnType<typeof createCNN>, "tiles"> }
type GlassState = NonNullable<ReturnType<typeof prepareGlass> extends Generator<void, infer T> ? T : never>

function dockInput(state: GlassState, ref: DockReference, cols: number, lines: number, c: number) {
  const { width, rows, pad, src, fromTop } = state
  const { pairs, gain, observed } = ref
  const count = pairs.length
  const input = new Float32Array(cols*lines*9)
  const seen = new Float64Array(count), clear = new Float64Array(count)
  for (let x=0; x<cols; x++) {
    const x0 = Math.round(x*width/cols), x1 = Math.round((x+1)*width/cols)
    let a=0, b=0
    for (let u=x0; u<x1; u++) {
      a += src[4*((pad-1)*width+u)+c]
      b += src[4*((pad+rows)*width+u)+c]
    }
    for (let y=0; y<lines; y++) {
      const y0 = Math.round(y*rows/lines), y1 = Math.round((y+1)*rows/lines)
      seen.fill(0); clear.fill(0)
      let sum=0
      for (let v=y0; v<y1; v++) {
        const start = (fromTop ? v : rows-1-v)*width
        for (let u=x0; u<x1; u++) {
          const p = 4*(start+u)+c
          sum += observed[p]
          for (let n=0; n<count; n++) {
            seen[n] += pairs[n].seen[p]
            clear[n] += pairs[n].clear[p]
          }
        }
      }
      let lo=0, hi=0, sm=0, cm=0
      for (let n=0; n<count; n++) {
        if (clear[n] < clear[lo]) lo=n
        if (clear[n] > clear[hi]) hi=n
        sm += seen[n]; cm += clear[n]
      }
      const scale = 1/((x1-x0)*(y1-y0)*255)
      const p = 9*(y*cols+x)
      input[p] = 2*cm*scale/count-1
      input[p+1] = 4*(sum-sm/count)*scale
      input[p+2] = (clear[hi]-clear[lo])*scale
      input[p+3] = 4*(seen[hi]-seen[lo])*scale
      input[p+4] = 2*sm*scale/count-1
      input[p+5] = 2*(fromTop ? a : b)/((x1-x0)*255)-1
      input[p+6] = 2*(fromTop ? b : a)/((x1-x0)*255)-1
      input[p+7] = (2*y+1)/lines-1
      input[p+8] = 2*gain
    }
  }
  return input
}

// The shared convolution engine processes at most 24 x 12 cells per
// tile. Duplicate the *input* halo, so neighbouring tiles agree exactly.
function* dockPlane(input: Float32Array, cols: number, lines: number, model: DockModel) {
  const field = new Float32Array(cols*lines*9), tile = new Float32Array(30*18*9)
  let ms=0
  for (let y=0; y<lines; y+=12) {
    for (let x=0; x<cols; x+=24) {
      const w=Math.min(24,cols-x), h=Math.min(12,lines-y)
      for (let v=0; v<h+6; v++) {
        const row = Math.max(0,Math.min(lines-1,v+y-3))*cols
        for (let u=0; u<w+6; u++) {
          const p=9*(row+Math.max(0,Math.min(cols-1,u+x-3)))
          const q=9*(v*(w+6)+u)
          for (let k=0;k<9;k++) tile[q+k]=input[p+k]
        }
      }
      const start=Date.now()
      const out = model.convolve(tile,w+6,h+6)
      ms += Date.now()-start
      for (let v=0; v<h; v++) for (let u=0; u<w; u++) {
        const base=9*(v*w+u)
        for (let k=0; k<9; k++) {
          const p = (3*(y+v)+Math.floor(k/3))*cols*3+3*(x+u)+k%3
          field[p] = Math.min(255,Math.max(0,(1+out[base+k])*127.5))
        }
      }
      yield
    }
  }
  return { field, ms }
}

function sampleDock(field: Float32Array, cols: number, lines: number, x: number, y: number) {
  const u=Math.min(cols-1,Math.max(0,x)), v=Math.min(lines-1,Math.max(0,y))
  const a=Math.floor(u), b=Math.floor(v), dx=u-a, dy=v-b
  const p=b*cols+a, q=p+(a<cols-1 ? 1 : 0), stride=b<lines-1 ? cols : 0
  return (field[p]*(1-dx)+field[q]*dx)*(1-dy)+(field[p+stride]*(1-dx)+field[q+stride]*dx)*dy
}

// Heavy stroke density just outside the gap is a warning that a
// reduced-resolution prediction could erase letters or numerical detail.
function denseStrokes(state: GlassState) {
  const { pad, width, rows, src, stride } = state
  let dx=0, dy=0
  for (const start of [0, pad+rows]) {
    for (let y=start+1;y<start+pad;y++) {
      for (let p=y*stride+5;p<(y+1)*stride;p+=4) {
        if (Math.abs(src[p]-src[p-4])>32) dx++
        if (Math.abs(src[p]-src[p-stride])>32) dy++
      }
    }
  }
  return Math.min(dx,dy) > .07*2*(pad-1)*width
}

// Controls and tint may change between scrolls. In that case the network
// can amplify the difference between two foregrounds into a dark band or
// a saturated icon. Project onto the RGB segment between the clear edge
// and the analytic estimate. Use *one* weight for all three channels so
// the projection cannot combine unrelated red, green and blue extrema.
function constrainDock(rgb: Float32Array, anchor: Float32Array, base: Uint8Array, p: number) {
  let dot=0, norm=0
  for (let c=0;c<3;c++) {
    const axis=base[p+c]-anchor[c]
    dot+=(rgb[c]-anchor[c])*axis
    norm+=axis*axis
  }
  const t=Math.max(0,Math.min(1,dot/Math.max(1,norm)))
  let low=255, high=-255
  for (let c=0;c<3;c++) {
    const residual=rgb[c]-anchor[c]-t*(base[p+c]-anchor[c])
    low=Math.min(low,residual)
    high=Math.max(high,residual)
  }
  // Penalize unsupported chroma more than luminance. This soft limiter
  // bounds excursions to 8 levels (6 for chroma) before rounding:
  // max |x| / (1 + (x/k)^2) = k/2.
  const error=Math.max(Math.abs(low)/16,Math.abs(high)/16,(high-low)/12)
  const trust=1/(1+error*error)
  for (let c=0;c<3;c++) {
    const projected=anchor[c]+t*(base[p+c]-anchor[c])
    rgb[c]=projected+trust*(rgb[c]-projected)
  }
  return error>1
}

// Learned reconstruction is confined to the missing mask. With no
// calibration we retain the normal omission marker or the flat background.
export function* inferDock(band: GapBand, keys: Fingerprint[], joins: Join[], i: number,
    read: GlassReader, model: DockModel): Generator<void, GlassEstimate | null> {
  const state = yield* prepareGlass(band, keys, joins, i, read)
  if (!state) return null
  const { width, rows, mask, src, pad, stride, softened, transmitted, gutter, reference, fromTop } = state
  if (model.deblur && ((!softened && !gutter) || denseStrokes(state))) return yield* deblurGlass(state,model.deblur)
  const base = src.subarray(pad*stride,(pad+rows)*stride), bytes = base.slice()
  let changed=0, ms=0
  if (!transmitted || !reference) return { bytes, base, changed, transmitted, ms, softened }
  const step = Math.max(4,Math.min(12,Math.round(width/130),Math.floor(rows/3)))
  // For near-uniform gutters, pool across the width rather than applying
  // hundreds of convolutions to essentially the same colour.
  const cols = Math.max(1,Math.min(gutter ? 72 : width, Math.round(width/step)))
  const lines = Math.max(1,Math.round(rows/step))
  const planes: Float32Array[] = []
  for (let c=0;c<3;c++) {
    const input = dockInput(state, reference, cols, lines, c)
    yield
    const plane = yield* dockPlane(input,cols,lines,model)
    ms += plane.ms
    planes.push(plane.field)
  }
  // The reflectance changes most rapidly near the rim. Feather into the
  // closest known row on the glass side, including the rounded corners.
  let limited=0
  const distance = new Uint16Array(width)
  const rgb = new Float32Array(3), anchor = new Float32Array(3)
  for (let depth=0;depth<rows;depth++) {
    const y = fromTop ? depth : rows-1-depth
    const v = (depth+.5)*3*lines/rows-.5
    for (let x=0;x<width;x++) {
      const n=y*width+x
      if (!mask[n]) { distance[x]=0; continue }
      const d = ++distance[x]
      const u=(x+.5)*3*cols/width-.5
      const p=4*n
      const edge = p + pad*stride + (fromTop ? -d : d)*stride
      const far = (fromTop ? pad+rows : pad-1)*stride+4*x
      let modified=false, diff=0, rise=0, spread=0
      for (let c=0;c<3;c++) {
        rgb[c]=sampleDock(planes[c],3*cols,3*lines,u,v)
        // Gradually average a few neighbours along the known edge.
        // Extending a single noisy pixel would create a vertical stripe.
        const radius = Math.min(5,x,width-1-x,Math.floor(d/3))
        let sum=0
        for (let k=-radius;k<=radius;k++) sum+=src[edge+4*k+c]
        anchor[c]=sum/(2*radius+1)
        rise=Math.max(rise,Math.abs(rgb[c]-anchor[c]))
        spread=Math.max(spread,Math.abs(src[edge+c]-src[edge+1]))
        diff=Math.max(diff,Math.abs(src[edge+c]-src[far+c]))
      }
      const mean=(rgb[0]+rgb[1]+rgb[2])/3
      const tint = Math.max(0,1-spread/24)*Math.max(0,1-rise/68)
      const weight = Math.min(1,d/Math.max(3,step))*(.3+.7*Math.min(1,rise/45))
      for (let c=0;c<3;c++) {
        const a=anchor[c]
        let value = rgb[c]+tint*(mean-rgb[c])
        if (gutter && diff < 26) {
          const ramp=src[edge+c]+(src[far+c]-src[edge+c])*d/(rows+1)
          const safeBase = Math.abs(base[p+c]-ramp) < 3 ? base[p+c] : ramp
          value = safeBase + Math.min(1,Math.max(-1,.025*(value-safeBase)))
        } else {
          // A thin high-contrast vertical feature inside a gutter can be
          // much narrower than a pooled cell. Keep its full-resolution base.
          value = gutter ? base[p+c] : a+(value-a)*weight
        }
        rgb[c]=gutter ? Math.round(value) : value
      }
      if (!gutter && constrainDock(rgb,anchor,base,p)) limited++
      for (let c=0;c<3;c++) {
        bytes[p+c]=Math.round(rgb[c])
        if (bytes[p+c]!==base[p+c]) modified=true
      }
      if (modified) changed++
    }
    if (depth%24===23) yield
  }
  return { bytes, base, changed, transmitted, ms, softened, specialized:true, limited }
}
