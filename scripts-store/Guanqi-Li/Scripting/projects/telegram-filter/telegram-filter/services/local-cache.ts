// Service: local cache files (account avatar, export page cache).
// File operations only; when to clear them is the app layer's decision.

import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { PAGE_ROOT } from "../exporter"

export function readAvatarPath(): string | null {
  const path = join(PAGE_ROOT(), "avatar.jpg")
  return existsSync(path) ? path : null
}

export function saveAvatar(photo: Buffer): string {
  mkdirSync(PAGE_ROOT(), { recursive: true })
  const path = join(PAGE_ROOT(), "avatar.jpg")
  writeFileSync(path, photo)
  return path
}

export function clearArchiveCache() {
  rmSync(PAGE_ROOT(), { force: true, recursive: true })
}
