import { fetch, Path } from "scripting"

// Loon's own icon belongs to its developer, so it isn't part of this repository. It is read from the App Store once
// and kept on the device, where the widgets can find it too.
const LOOKUP = "https://itunes.apple.com/lookup?id=1373567447&country=us"

const folder = () => Path.join(FileManager.appGroupDocumentsDirectory, "loon-panel-plus")
const iconPath = () => Path.join(folder(), "loon-icon.png")

/** `undefined` until it has been read. */
export function loonIcon(): string | undefined {
  const path = iconPath()
  return FileManager.existsSync(path) ? path : undefined
}

export async function readLoonIcon(): Promise<void> {
  if (loonIcon()) return
  try {
    const found = await (await fetch(LOOKUP, { timeout: 5 })).json()
    const artwork = String(found.results?.[0]?.artworkUrl512 ?? "")
    if (!artwork.startsWith("https://")) return
    const image = await fetch(artwork.replace(/\d+x\d+bb\.\w+$/, "180x180bb.png"), { timeout: 5 })
    if (!image.ok) return
    await FileManager.createDirectory(folder(), true)
    await FileManager.writeAsData(iconPath(), await image.data())
  } catch {
    // A balloon symbol stands in, and the next run tries again.
  }
}
