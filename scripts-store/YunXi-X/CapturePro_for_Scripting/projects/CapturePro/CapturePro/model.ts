// The nine concentric groups tie weights across rotations and reflections.
// Gradients help distinguish antialiasing from a washed-out edge. The caller
// supplies a 3px border. Keep the same extraction code in training and on iOS.
export function patchFeatures(g: Uint8Array, w: number, i: number, x: Float32Array) {
  const mid = g[i]
  let k = 0
  for (let r = 1; r <= 3; r++) {
    const d = r * w
    x[k++] = (4 * mid - g[i - d] - g[i + d] - g[i - r] - g[i + r]) / (128 * r)
    for (let t = 1; t < r; t++) {
      const s = t * w
      x[k++] = (8 * mid - g[i - d - t] - g[i - d + t] - g[i + d - t] - g[i + d + t]
        - g[i - s - r] - g[i - s + r] - g[i + s - r] - g[i + s + r]) / (256 * r)
    }
    x[k++] = (4 * mid - g[i - d - r] - g[i - d + r] - g[i + d - r] - g[i + d + r]) / (128 * r)
  }
  x[9] = (Math.abs(g[i - 1] - g[i + 1]) + Math.abs(g[i - w] - g[i + w])) / 256
  x[10] = (Math.abs(g[i - 2] - g[i + 2]) + Math.abs(g[i - 2 * w] - g[i + 2 * w])) / 256
  x[11] = mid / 128 - 1
}

// One hidden layer with ReLU activation, followed by a brightness residual.
// Reuse the workspace across pixels, without allocating a tensor per patch.
export function createRestorer(weights: Float32Array) {
  if (weights.length !== 225) throw new Error("修复模型的参数不完整。")
  const x = new Float32Array(12)
  return (gray: Uint8Array, width: number, i: number) => {
    const col = i % width
    if (col < 3 || col >= width - 3 || i < 3 * width || i >= gray.length - 3 * width) return 0
    patchFeatures(gray, width, i, x)
    // A flat patch must stay flat, regardless of model biases.
    if (Math.abs(x[0]) + Math.abs(x[1]) + x[9] < 0.04 ||
        x[9] + x[10] < 0.12 && Math.abs(x[0]) < 0.2) return 0
    let value = weights[224]
    for (let j = 0; j < 208; j += 13) {
      let h = weights[j + 12]
      for (let k = 0; k < 12; k++) h += x[k] * weights[j + k]
      value += Math.max(0, h) * weights[208 + j / 13]
    }
    return Math.min(64, Math.max(-64, value * 128))
  }
}

// A faded header may already be sharp. Stop at the first sharp group of
// rows instead of enhancing the rest of the page or blank padding.
export function softMargin(gray: Uint8Array, width: number, height: number) {
  const step = Math.max(8, Math.round(width / 60))
  let end = 0
  for (let y = 1; y < height - 1; y += step) {
    const stop = Math.min(y + step, height - 1)
    let high = 0, variation = 0, edges = 0
    for (let i = y * width; i < stop * width; i++) {
      if (i % width === 0 || i % width === width - 1) continue
      const a = gray[i] - gray[i - 1], b = gray[i] - gray[i + 1]
      const c = gray[i] - gray[i - width], d = gray[i] - gray[i + width]
      if (Math.abs(a - b) + Math.abs(c - d) < 20) continue
      high += Math.abs(a + b + c + d)
      variation += Math.abs(a) + Math.abs(b) + Math.abs(c) + Math.abs(d)
      edges++
    }
    if (edges < width / 10) continue
    if (high >= variation * 0.46) break
    end = stop
  }
  return end
}

// Run only on visible pixels already selected for enhancement. A shared
// blur has a mask from both copies. A faded margin gets a smooth falloff
// away from the bar. Predict from the source to avoid sharpening artifacts
// introduced by the contrast pass. No new rows or alpha values are generated.
export function createBandModel(weights: Float32Array) {
  const predict = createRestorer(weights)
  return (source: Uint8Array, output: Uint8Array, width: number, mask?: Uint8Array) => {
    const n = source.length / 4
    if (n > 600000 || n % width || n < 7 * width || width < 7 ||
        source.length !== output.length || (mask && mask.length !== n)) return false
    const pad = mask ? 0 : 3 * width
    const gray = new Uint8Array(n + pad)
    let light = 0
    for (let i = 0; i < n; i++) {
      const p = i * 4
      gray[pad + i] = (77 * source[p] + 150 * source[p + 1] + 29 * source[p + 2]) >> 8
      if (gray[pad + i] > 128) light++
    }
    const rows = mask ? n / width : softMargin(gray.subarray(pad), width, n / width)
    if (!rows) return false
    // Extend the first visible row. Never read a single toolbar pixel.
    for (let y = 0; y < pad; y += width) gray.copyWithin(y, pad, pad + width)
    let changed = 0
    for (let i = 0; i < rows * width; i++) {
      if (mask && !mask[i]) continue
      const p = i * 4
      if (source[p + 3] !== 255) continue
      const y = Math.floor(i / width)
      const strength = mask ? 1 : 1.5 * (1 - y * width / n) ** 2 * Math.min(1, (rows - y) / 7)
      const delta = strength * predict(gray, width, pad + i)
      if (Math.abs(delta) < 2) continue
      const bg = light > n / 2 ? 255 : 0
      const contrast = Math.max(12, Math.abs(gray[pad + i] - bg))
      for (let c = p; c < p + 3; c++) {
        const gain = mask ? 1 : Math.abs(source[c] - bg) / contrast
        const adj = Math.min(60, Math.max(-60, Math.round(delta * gain)))
        const pixel = Math.min(255, Math.max(0, (mask ? source[c] : output[c]) + adj))
        if (output[c] !== pixel) changed++
        output[c] = pixel
      }
    }
    return changed > 0
  }
}
