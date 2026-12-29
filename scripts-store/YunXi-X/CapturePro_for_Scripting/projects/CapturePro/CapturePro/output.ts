import type { createPNGStream } from "./png"

type OutputPart = {
  image: UIImage, height: number,
  gap?: { height: number, diameter: number, dark: boolean }
}
export type OutputFile = { path: string, name: string, size: number }

export const outputFolder = "文件 → 浏览 → 我的 iPhone → Scripting → CapturePro"

// Read the same original crops and patched tiles that make up the preview.
// croppedTo works in points, while getPixelData returns physical pixels.
function partPixels(part: OutputPart, width: number, y: number, rows: number) {
  const image = part.image, unit = image.height / part.height
  const strip = rows === part.height ? image : image.croppedTo({
    x: 0, y: y * unit, width: image.width, height: y + rows === part.height ? image.height - y * unit : rows * unit,
  })
  const data = strip?.getPixelData()
  const rgba = data?.data.toUint8Array()
  if (!data || !rgba || data.width !== width || data.height !== rows || rgba.length !== 4 * width * rows) {
    throw new Error("读取长图分段失败，原图和预览仍保留。")
  }
  return rgba
}

function markerPixels(width: number, gap: NonNullable<OutputPart["gap"]>) {
  const { diameter: d, height, dark } = gap
  const bytes = new Uint8Array(width * height * 4).fill(dark ? 0 : 255)
  if (dark) for (let i = 3; i < bytes.length; i += 4) bytes[i] = 255
  for (let n = -1; n <= 1; n++) {
    const cx = Math.round(width / 2) + 2 * n * d
    for (let y = 2 * d; y < 3 * d; y++) {
      for (let x = Math.floor(cx - d / 2); x < cx + d / 2; x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - height / 2) ** 2 <= d * d / 4) {
          const p = 4 * (y * width + x)
          bytes[p] = bytes[p + 1] = bytes[p + 2] = 136
        }
      }
    }
  }
  return bytes
}

// Publish only a completed file. Keep it independently of Photos access,
// including when the user cancels the permission prompt or retries later.
export async function writeOutput(parts: OutputPart[], width: number, height: number,
    progress: (percent: number) => void, stream: typeof createPNGStream): Promise<OutputFile> {
  const dir = FileManager.documentsDirectory + "/CapturePro"
  await FileManager.createDirectory(dir, true)
  const name = "CapturePro-" + Date.now() + "-" + Math.floor(Math.random() * 10000) + ".png"
  const path = dir + "/" + name, staging = FileManager.temporaryDirectory + "/" + name + ".part"
  if (await FileManager.exists(path) || await FileManager.exists(staging)) throw new Error("文件名冲突，请重试。")
  let size = 0, completed = 0, last = Date.now()
  const step = Math.max(1, Math.floor(128000 / width))
  try {
    const file = FileEntity.openNewForWriting(staging)
    try {
      const writer = stream(width, height, bytes => {
        const data = Data.fromUint8Array(bytes)
        if (!data) throw new Error("转换 PNG 分段失败。")
        file.write(data)
        size += bytes.length
      })
      for (const part of parts) {
        for (let y = 0; y < part.height; y += step) {
          const rows = Math.min(step, part.height - y)
          writer.append(partPixels(part, width, y, rows))
          completed += rows
          if (Date.now() - last > 60) {
            progress(Math.floor(100 * completed / height))
            await new Promise<void>(resolve => setTimeout(resolve, 1))
            last = Date.now()
          }
        }
        if (part.gap) {
          writer.append(markerPixels(width, part.gap))
          completed += part.gap.height
        }
      }
      writer.finish()
    } finally {
      file.close()
    }
    if (completed !== height || size < 57 || (await FileManager.stat(staging)).size !== size) {
      throw new Error("PNG 写入不完整，请检查设备剩余空间。")
    }
    await FileManager.rename(staging, path)
    if ((await FileManager.stat(path)).size !== size) throw new Error("未能核对已保存文件的大小。")
    return { path, name, size }
  } finally {
    try {
      if (await FileManager.exists(staging)) await FileManager.remove(staging)
    } catch { /* Only an unfinished, private temporary file may remain. */ }
  }
}

export async function addToPhotos(file: OutputFile) {
  if (typeof Photos.authorizationStatus === "function") {
    const state = Photos.authorizationStatus("addOnly")
    if (state === "denied" || state === "restricted") {
      throw new Error("相册写入权限受限。请在系统设置中允许 Scripting 添加照片后重试。")
    }
  }
  const options = { fileName: file.name, shouldMoveFile: false }
  if (!await Photos.savePhoto(file.path, options)) {
    throw new Error("系统未确认写入相册。请检查 Scripting 的照片权限和设备剩余空间。")
  }
}
