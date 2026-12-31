// Service: remembers the most recently saved export file so the
// filter home can load it automatically.

import { join } from "node:path"
import { EXPORT_FOLDER } from "../exporter"
import type { LatestExport } from "../domain/types"

const LATEST_KEY = "telegram.latestExport.v1"

declare const FileManager: { documentsDirectory: string }
declare const Storage: {
  get<T>(key: string): T | null
  set(key: string, value: unknown): boolean
}

export function loadLatestExport(): LatestExport | null {
  try {
    const v = Storage.get<LatestExport>(LATEST_KEY)
    return v && typeof v.path === "string" ? v : null
  } catch { return null }
}

export function latestExportFor(file: string): LatestExport {
  return {
    path: join(FileManager.documentsDirectory, EXPORT_FOLDER, file),
    name: file,
    version: Date.now(),
  }
}

export function rememberLatestExport(latest: LatestExport) {
  try { Storage.set(LATEST_KEY, latest) } catch { /* optional */ }
}
