// Convolve 3x3 blocks with three 3x3 kernels. Add the
// predicted residual back to the original pixels. The 9px halo is read
// from the source, never the preceding tile's predictions.
const cnnTileWidth = 72, cnnTileHeight = 36
const cnnHalo = 9

export function createConvolution(weights: Float32Array) {
  const channels = [9, 24, 27, 9]
  if (weights.length !== 10023) throw new Error("卷积模型的参数不完整。")
  // Compute nine outputs per input read. Use dense JS number arrays for
  // this hot loop in JavaScriptCore. The first layer has 24 channels, so
  // zero-pad its last group without adding parameters or output channels.
  let pos = 0
  const layers = channels.slice(1).map((outputs, layer) => {
    const inputs = channels[layer], taps = 9 * inputs
    const kernel: number[] = []
    for (let o = 0; o < outputs; o += 9) {
      for (let i = 0; i < taps; i++) {
        for (let j = o; j < o + 9; j++) kernel.push(j < outputs ? weights[pos + i * outputs + j] : 0)
      }
    }
    pos += taps * outputs
    const bias = new Float32Array(27)
    bias.set(weights.subarray(pos, pos + outputs))
    pos += outputs
    return { inputs, outputs, kernel, bias }
  })
  // Two alternating scratch buffers are reused for every tile and seam.
  const capacity = (cnnTileWidth / 3 + 4) * (cnnTileHeight / 3 + 4) * 27
  const buffers = [new Float32Array(capacity), new Float32Array(capacity)]
  const masks = [new Uint8Array(capacity / 27), new Uint8Array(capacity / 27)]

  // Returns a borrowed array. Its first (w-6)*(h-6)*9 values are the result.
  return (source: Float32Array, w: number, h: number, selected?: Uint8Array) => {
    if (w < 7 || h < 7 || w > cnnTileWidth / 3 + 6 || h > cnnTileHeight / 3 + 6 ||
        source.length < w * h * 9) throw new Error("卷积输入尺寸错误。")
    // Propagate demand backwards. Each requested cell needs all nine cells
    // from the previous layer; skipped scratch values must never be read.
    if (selected) {
      for (let n = 1; n >= 0; n--) {
        const active = n === 1 ? selected : masks[1]
        const cols = w - 4 - 2*n, rows = h - 4 - 2*n
        const dest = masks[n]
        dest.fill(0)
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            if (!active[y * cols + x]) continue
            for (let dy = 0; dy < 3; dy++) {
              const j = (y + dy) * (cols + 2) + x
              dest[j] = dest[j+1] = dest[j+2] = 1
            }
          }
        }
      }
    }
    for (let n = 0; n < layers.length; n++) {
      const { inputs, outputs, kernel, bias } = layers[n]
      const target = buffers[n & 1], row = w * inputs
      const hidden = n < layers.length - 1
      const active = selected && (hidden ? masks[n] : selected)
      w -= 2
      h -= 2
      let out = 0
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (active && !active[y * w + x]) {
            out += outputs
            continue
          }
          const start = y * row + x * inputs
          let k = 0
          for (let o = 0; o < outputs; o += 9) {
            let a = bias[o], b = bias[o + 1], c = bias[o + 2]
            let d = bias[o + 3], e = bias[o + 4], f = bias[o + 5]
            let g = bias[o + 6], u = bias[o + 7], t = bias[o + 8]
            for (let j = start; j < start + 3 * row; j += row) {
              const end = j + 3 * inputs
              for (let i = j; i < end; i++) {
                const v = source[i]
                a += v * kernel[k++]
                b += v * kernel[k++]
                c += v * kernel[k++]
                d += v * kernel[k++]
                e += v * kernel[k++]
                f += v * kernel[k++]
                g += v * kernel[k++]
                u += v * kernel[k++]
                t += v * kernel[k++]
              }
            }
            target[out++] = hidden && a < 0 ? 0.1 * a : a
            target[out++] = hidden && b < 0 ? 0.1 * b : b
            target[out++] = hidden && c < 0 ? 0.1 * c : c
            target[out++] = hidden && d < 0 ? 0.1 * d : d
            target[out++] = hidden && e < 0 ? 0.1 * e : e
            target[out++] = hidden && f < 0 ? 0.1 * f : f
            if (o + 8 < outputs) {
              target[out++] = hidden && g < 0 ? 0.1 * g : g
              target[out++] = hidden && u < 0 ? 0.1 * u : u
              target[out++] = hidden && t < 0 ? 0.1 * t : t
            }
          }
        }
      }
      source = target
    }
    return source
  }
}

// Use the same margin detector, mask, alpha checks and 60-level adjustment
// bound as the small MLP. Skip tiles without eligible textured pixels.
export function createCNN(weights: Float32Array,
    detectSoft: (gray: Uint8Array, width: number, height: number) => number) {
  const convolve = createConvolution(weights)
  const packed = new Float32Array((cnnTileWidth + 18) * (cnnTileHeight + 18))
  const cells = new Uint8Array(cnnTileWidth * cnnTileHeight / 9)
  const visible = new Uint8Array(cnnTileWidth * cnnTileHeight)
  function* tiles(source: Uint8Array, output: Uint8Array, width: number, mask?: Uint8Array): Generator<void, boolean> {
    const n = source.length / 4, height = n / width
    if (n > 600000 || !Number.isInteger(height) || !Number.isInteger(width) || height < 7 || width < 7 ||
        source.length !== output.length || (mask && mask.length !== n)) return false
    const gray = new Uint8Array(n)
    let light = 0
    for (let i = 0; i < n; i++) {
      const p = 4 * i
      gray[i] = (77 * source[p] + 150 * source[p+1] + 29 * source[p+2]) >> 8
      if (gray[i] > 128) light++
    }
    const rows = mask ? height : detectSoft(gray, width, height)
    const bg = light > n / 2 ? 255 : 0
    let changed = false
    for (let y0 = 0; y0 < rows; y0 += cnnTileHeight) {
      const y1 = Math.min(rows, y0 + cnnTileHeight)
      for (let x0 = 0; x0 < width; x0 += cnnTileWidth) {
        const x1 = Math.min(width, x0 + cnnTileWidth)
        const w = Math.ceil((x1 - x0) / 3) + 6, h = Math.ceil((y1 - y0) / 3) + 6
        cells.fill(0)
        visible.fill(0)
        let active = false
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = y * width + x
            if ((mask && !mask[i]) || source[4*i+3] !== 255) continue
            const v = gray[i]
            const gradient = Math.abs(v - gray[x ? i-1 : i]) + Math.abs(v - gray[x+1 < width ? i+1 : i])
              + Math.abs(v - gray[y ? i-width : i]) + Math.abs(v - gray[y+1 < height ? i+width : i])
            if (gradient < 6) continue
            visible[(y-y0)*cnnTileWidth + x-x0] = 1
            cells[Math.floor((y-y0)/3) * (w-6) + Math.floor((x-x0)/3)] = 1
            active = true
          }
        }
        if (!active) continue

        for (let y = 0; y < 3 * h; y++) {
          const sy = Math.min(height - 1, Math.max(0, y0 + y - cnnHalo))
          for (let x = 0; x < 3 * w; x++) {
            const sx = Math.min(width - 1, Math.max(0, x0 + x - cnnHalo))
            const i = sy * width + sx
            const lap = 4 * gray[i] - gray[sx ? i - 1 : i] - gray[sx < width - 1 ? i + 1 : i]
              - gray[sy ? i - width : i] - gray[sy < height - 1 ? i + width : i]
            const cell = Math.floor(y / 3) * w + Math.floor(x / 3)
            packed[9 * cell + 3 * (y % 3) + x % 3] = 0.15 * (gray[i] / 127.5 - 1) + 2 * lap / 255
          }
        }
        const prediction = convolve(packed, w, h, cells)
        for (let y = y0; y < y1; y++) {
          const strength = mask ? 1 : 1.5 * (1 - y / height) ** 2 * Math.min(1, (rows - y) / 7)
          for (let x = x0; x < x1; x++) {
            const i = y * width + x, p = 4 * i
            const dx = x - x0, dy = y - y0
            if (!visible[dy * cnnTileWidth + dx]) continue
            const cell = Math.floor(dy / 3) * (w - 6) + Math.floor(dx / 3)
            const delta = strength * 127.5 * prediction[9 * cell + 3 * (dy % 3) + dx % 3]
            if (Math.abs(delta) < 2) continue
            const contrast = Math.max(12, Math.abs(gray[i] - bg))
            for (let c = p; c < p + 3; c++) {
              const gain = mask ? 1 : Math.abs(source[c] - bg) / contrast
              const adj = Math.min(60, Math.max(-60, Math.round(delta * gain)))
              const pixel = Math.min(255, Math.max(0, (mask ? source[c] : output[c]) + adj))
              if (output[c] !== pixel) changed = true
              output[c] = pixel
            }
          }
        }
        yield
      }
    }
    return changed
  }
  function run(...args: Parameters<typeof tiles>) {
    const job = tiles(...args)
    let step = job.next()
    while (!step.done) step = job.next()
    return step.value
  }
  return Object.assign(run, { tiles })
}
