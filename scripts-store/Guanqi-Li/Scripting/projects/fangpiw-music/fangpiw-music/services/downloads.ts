// Service: downloaded-song files on disk, plus export / share / delete.
// It performs file operations only; selection state and page flow
// belong to the app layer.

import { Path } from "scripting"
import type {
  DocumentPickerLike,
  FileManagerLike,
} from "../platform/runtime"
import { downloadFileName } from "../domain/format"
import type { DownloadedSong, Song } from "../domain/types"

declare const FileManager: FileManagerLike
declare const DocumentPicker: DocumentPickerLike
declare const Data: { fromUint8Array(bytes: Uint8Array): unknown }
declare const ShareSheet: {
  present(items: unknown[]): Promise<boolean>
}

const DOWNLOAD_FOLDER = "放屁网音乐下载"

export class DownloadsService {
  private get directory(): string {
    return Path.join(FileManager.documentsDirectory, DOWNLOAD_FOLDER)
  }

  async list(): Promise<DownloadedSong[]> {
    try {
      const names = await FileManager.readDirectory(this.directory)
      const items: DownloadedSong[] = []
      for (const name of names) {
        if (!name.toLowerCase().endsWith(".mp3")) continue
        const full = Path.join(this.directory, name)
        let time = 0
        try {
          const stat = await FileManager.stat(full)
          time = stat.modificationDate ?? 0
        } catch { /* ignore */ }
        items.push({ name, path: full, time })
      }
      items.sort((a, b) => b.time - a.time)
      return items
    } catch {
      return []
    }
  }

  async fetchBytes(url: string): Promise<{
    ok: boolean
    status: number
    bytes?: Uint8Array
  }> {
    const response = await fetch(url)
    if (!response.ok) return { ok: false, status: response.status }
    return {
      ok: true,
      status: response.status,
      bytes: new Uint8Array(await response.arrayBuffer()),
    }
  }

  async save(song: Song, bytes: Uint8Array): Promise<void> {
    await FileManager.createDirectory(this.directory, true)
    const file = Path.join(
      this.directory, downloadFileName(song.name, song.artist))
    await FileManager.writeAsBytes(file, bytes)
  }

  async exportFiles(paths: string[]): Promise<void> {
    const files = []
    for (const p of paths) {
      const bytes = await FileManager.readAsBytes(p)
      files.push({
        data: Data.fromUint8Array(bytes),
        name: p.split("/").pop() ?? "song.mp3",
      })
    }
    await DocumentPicker.exportFiles({ files })
  }

  async shareFiles(paths: string[]): Promise<void> {
    try { await ShareSheet.present(paths) } catch { /* ignore */ }
  }

  async deleteFiles(paths: string[]): Promise<void> {
    for (const p of paths) {
      try { await FileManager.remove(p) } catch { /* ignore */ }
    }
  }
}
