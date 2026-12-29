import { Path } from "scripting"

type Size = { width: number; height: number }

const BACKDROPS = ["backdrop.jpg", "backdrop-next.jpg"] as const
const MAX_EDGE = 720
const folder = () => Path.join(FileManager.appGroupDocumentsDirectory, "loon-panel-plus")

// The previous versions stored the absolute App Group path.
const storedName = (photo: string) => BACKDROPS.find((name) => photo === name || photo.endsWith(`/loon-panel-plus/${name}`))

function storedPath(photo: string): string {
  const name = storedName(photo)
  return name ? Path.join(folder(), name) : photo
}

export function hasBackdrop(photo: string): boolean {
  return Boolean(photo && FileManager.existsSync(storedPath(photo)))
}

function thumbnail(image: UIImage, area: number): UIImage | null {
  const { width, height } = image
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height), Math.sqrt(area / (width * height)))
  if (scale === 1) return image
  return image.preparingThumbnail({ width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) })
}

export async function pickBackdrop(previous: string): Promise<string | undefined> {
  const [result] = await Photos.pick({ filter: PHPickerFilter.images(), limit: 1 })
  if (!result) return
  const temporary = await result.imagePath().catch(() => null)
  try {
    const original = (temporary ? UIImage.fromFile(temporary) : null) ?? (await result.uiImage())
    const data = original && thumbnail(original, MAX_EDGE * MAX_EDGE)?.toJPEGData(0.82)
    if (!data) throw new Error("Could not create the backdrop thumbnail")

    // Keep the currently published photo available until the replacement is saved.
    const name = storedName(previous) === BACKDROPS[0] ? BACKDROPS[1] : BACKDROPS[0]
    await FileManager.createDirectory(folder(), true)
    await FileManager.writeAsData(Path.join(folder(), name), data)
    return name
  } finally {
    if (temporary) await FileManager.remove(temporary).catch(() => {})
  }
}

export function readBackdrop(photo: string, size: Size, blur: number): UIImage | null {
  let image: UIImage | null
  try {
    if (!hasBackdrop(photo)) return null
    const original = UIImage.fromFile(storedPath(photo))
    // Keep a separate pixel budget for each widget size, including legacy photos.
    image = original && thumbnail(original, size.width * size.height * 2.25)
  } catch {
    return null
  }
  try {
    return blur && image ? (image.blurred?.(blur) ?? image) : image
  } catch {
    return image
  }
}
