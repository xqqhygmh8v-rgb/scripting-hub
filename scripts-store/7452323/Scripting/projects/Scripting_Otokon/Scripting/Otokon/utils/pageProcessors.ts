// ============================================================
// pageProcessors — 阅读器页图后处理（对齐官方）
// - CropBordersProcessor：裁切透明 / 近白 / 近黑边缘
// - DownsampleProcessor：超过屏幕宽度时缩小，不放大
// ============================================================

const WHITE_THRESHOLD = 0xaa
const BLACK_THRESHOLD = 0x05
const CROP_SCAN_SCALE = 0.4

async function yieldToMain(ms: number = 0): Promise<void> {
  try {
    await new Promise<void>((resolve) => {
      setTimeout(() => resolve(), ms)
    })
  } catch {
    await Promise.resolve()
  }
}

/** 当前屏幕宽度对应的像素宽度（与官方 DownsampleProcessor(width: screenWidth) 对齐）。 */
export function getDownsampleTargetWidth(): number {
  try {
    const width = Device.sceneBounds?.width || Device.screen?.width || 390
    const scale = Device.screen?.scale || 3
    return Math.max(320, Math.round(width * scale))
  } catch {
    return 1170
  }
}

/** 只在图片宽度大于目标宽度时缩小，绝不上采样。 */
export async function downsampleToWidth(
  image: UIImage,
  targetWidth: number = getDownsampleTargetWidth(),
): Promise<UIImage | null> {
  try {
    const w = image.width
    if (!w || !image.height || w <= targetWidth) return null
    const ratio = targetWidth / w
    const h = Math.max(1, Math.round(image.height * ratio))
    // 先尝试缩略图接口（内部走 CGImageSource 解码缩放，内存占用低）
    try {
      const thumb = image.preparingThumbnail({ width: targetWidth, height: h })
      if (thumb && thumb.width > 0 && thumb.width <= targetWidth * 1.1) return thumb
    } catch {
      // fall through
    }
    try {
      const rendered = image.renderedIn({ width: targetWidth, height: h })
      if (rendered && rendered.width > 0) return rendered
    } catch {
      // fall through
    }
    return null
  } catch {
    return null
  }
}

/** 检测并裁切黑边/白边/透明边；无可裁切区域时返回 null。 */
export async function cropBordersAsync(image: UIImage): Promise<UIImage | null> {
  try {
    const iw = image.width
    const ih = image.height
    if (!(iw > 0 && ih > 0)) return null
    // 先缩到 40% 再扫描，对齐官方 CropBordersProcessor
    let scan: UIImage | null = null
    const sw = Math.max(1, Math.round(iw * CROP_SCAN_SCALE))
    const sh = Math.max(1, Math.round(ih * CROP_SCAN_SCALE))
    try {
      scan = image.preparingThumbnail({ width: sw, height: sh })
    } catch {
      scan = null
    }
    if (!scan || scan.width <= 0 || scan.height <= 0) {
      try {
        scan = image.renderedIn({ width: sw, height: sh })
      } catch {
        scan = null
      }
    }
    if (!scan) scan = image
    const pixels: any = scan.getPixelData()
    if (!pixels || !pixels.width || !pixels.height || !pixels.data) return null
    const W: number = pixels.width
    const H: number = pixels.height
    const raw = pixels.data
    const buf: Uint8Array =
      raw && typeof raw.toUint8Array === "function" ? raw.toUint8Array() : raw
    if (!buf || buf.length < W * H * 4) return null

    let minX = W
    let minY = H
    let maxX = -1
    let maxY = -1
    let found = false
    for (let y = 0; y < H; y++) {
      const rowBase = y * W * 4
      for (let x = 0; x < W; x++) {
        const i = rowBase + x * 4
        const r = buf[i]
        const g = buf[i + 1]
        const b = buf[i + 2]
        const a = buf[i + 3]
        if (a === 0) continue
        if (r > WHITE_THRESHOLD && g > WHITE_THRESHOLD && b > WHITE_THRESHOLD) continue
        if (r < BLACK_THRESHOLD && g < BLACK_THRESHOLD && b < BLACK_THRESHOLD) continue
        found = true
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
      if (H > 512 && (y & 127) === 127) await yieldToMain(0)
    }
    if (!found || maxX < minX || maxY < minY) return null

    const sx = iw / W
    const sy = ih / H
    const x = Math.max(0, Math.floor(minX * sx))
    const y = Math.max(0, Math.floor(minY * sy))
    const x2 = Math.min(iw, Math.ceil((maxX + 1) * sx))
    const y2 = Math.min(ih, Math.ceil((maxY + 1) * sy))
    const cw = x2 - x
    const ch = y2 - y
    if (cw < 4 || ch < 4) return null
    // 仅当有效区域确实变小才裁切
    if (cw >= iw * 0.995 && ch >= ih * 0.995) return null
    const cropped = image.croppedTo({ x, y, width: cw, height: ch })
    return cropped || null
  } catch {
    return null
  }
}
