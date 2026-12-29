import { Path } from "scripting"
import { t } from "./i18n"
import { haptic } from "./haptics"
import { originalFile } from "./media"
import { allowedURL, removeFile } from "./safe"
import type { Variant, Wallpaper } from "./types"

function permissionDenied() {
  const status = Photos.authorizationStatus("addOnly")
  return status === "denied" || status === "restricted"
}

function photoHelp() {
  return Dialog.alert({ title: t.photoPermission, message: t.photoSettings, buttonLabel: t.ok })
}

export async function saveWallpaper(wallpaper: Wallpaper, variant: Variant) {
  if (permissionDenied()) { await photoHelp(); return }
  let path: string | undefined
  try {
    path = await originalFile(wallpaper, variant, FileManager.temporaryDirectory)
    if (!await Photos.savePhoto(path, { fileName: Path.basename(path) })) throw new Error("Unable to save photo")
    haptic.success()
  } catch {
    if (permissionDenied()) await photoHelp()
    else await Dialog.alert({ message: t.saveFailed, buttonLabel: t.ok })
  } finally {
    if (path) await removeFile(path)
  }
}

export async function shareWallpaper(wallpaper: Wallpaper, variant: Variant) {
  let path: string | undefined
  try {
    path = await originalFile(wallpaper, variant, FileManager.temporaryDirectory)
    await ShareSheet.present([path])
  } catch {
    await Dialog.alert({ message: t.shareFailed, buttonLabel: t.ok })
  } finally {
    if (path) await removeFile(path)
  }
}

export function openSource(wallpaper: Wallpaper) {
  const url = allowedURL(wallpaper.pageURL, "page")
  if (url) void Safari.openURL(url.href).catch(() => {})
}
