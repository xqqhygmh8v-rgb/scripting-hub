/** Match the device audio clock without changing the emulated frame rate. */
export function audioInputStep(queued: number, target: number): number {
  return 1 + Math.min(0.006, Math.max(-0.006, (queued - target) / (target * 48)))
}

/** Align and crossfade short stereo grains (WSOLA) to change tempo without resampling them. */
export function createTempoStretcher(hop: number) {
  const overlap = hop / 2
  const seek = hop / 2
  const tailL = new Int16Array(overlap)
  const tailR = new Int16Array(overlap)
  const mix = Float32Array.from(tailL, (_, i) => 0.5 - 0.5 * Math.cos(Math.PI * i / overlap))
  let tailEnergy: number | null = null

  return {
    requiredFrames: hop + overlap + 2 * seek,
    reset() { tailEnergy = null },
    render(left: Int16Array, right: Int16Array, head: number, outL: Float32Array, outR: Float32Array, offset: number) {
      const capacity = left.length
      const stride = 4
      let best = seek
      const referenceEnergy = tailEnergy
      if (referenceEnergy) {
        const similarity = (start: number) => {
          let dot = 0
          let energy = 0
          for (let i = 0; i < overlap; i += stride) {
            const index = (head + start + i) % capacity
            const l = left[index]
            const r = right[index]
            dot += tailL[i] * l + tailR[i] * r
            energy += l * l + r * r
          }
          return (energy ? dot / Math.sqrt(energy * referenceEnergy) : 0) - 0.02 * ((start - seek) / seek) ** 2
        }
        let score = similarity(best)
        for (let start = 0; start <= 2 * seek; start += stride) {
          const candidate = similarity(start)
          if (candidate > score) {
            best = start
            score = candidate
          }
        }
        const coarse = best
        for (let start = Math.max(0, coarse - stride + 1); start <= Math.min(2 * seek, coarse + stride - 1); start++) {
          const candidate = similarity(start)
          if (candidate > score) {
            best = start
            score = candidate
          }
        }
      }

      for (let i = 0; i < hop; i++) {
        const index = (head + best + i) % capacity
        const blend = referenceEnergy !== null && i < overlap ? mix[i] : 1
        outL[offset + i] = (left[index] * blend + (i < overlap ? tailL[i] * (1 - blend) : 0)) / 32768
        outR[offset + i] = (right[index] * blend + (i < overlap ? tailR[i] * (1 - blend) : 0)) / 32768
      }
      tailEnergy = 0
      for (let i = 0; i < overlap; i++) {
        const index = (head + best + hop + i) % capacity
        tailL[i] = left[index]
        tailR[i] = right[index]
        if (i % stride === 0) tailEnergy += tailL[i] ** 2 + tailR[i] ** 2
      }
    },
  }
}

/** 5-bit RGB lookup table based on hunterk and Pokefan531's public-domain gba-color profile. */
export function buildGbaColorTable(): Uint8ClampedArray {
  const table = new Uint8ClampedArray(32 * 32 * 32 * 3)
  const linear = Array.from({ length: 32 }, (_, value) => 0.94 * (value / 31) ** 3.2)
  for (let r = 0; r < 32; r++) {
    for (let g = 0; g < 32; g++) {
      for (let b = 0; b < 32; b++) {
        const red = linear[r]
        const green = linear[g]
        const blue = linear[b]
        const offset = ((r << 10) | (g << 5) | b) * 3
        table[offset] = 255 * Math.max(0, 0.82 * red + 0.24 * green - 0.06 * blue) ** (1 / 2.2)
        table[offset + 1] = 255 * (0.125 * red + 0.665 * green + 0.21 * blue) ** (1 / 2.2)
        table[offset + 2] = 255 * (0.195 * red + 0.075 * green + 0.73 * blue) ** (1 / 2.2)
      }
    }
  }
  return table
}
