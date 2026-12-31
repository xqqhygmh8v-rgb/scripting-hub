// Platform layer: the shapes of the native objects Scripting injects
// as globals. Services use these to talk to the device; the UI only
// ever receives opaque handles (e.g. the WebView controller) as props.

export type WebController = {
  addScriptMessageHandler(
    name: string, handler: (params: unknown) => unknown): Promise<void>
  loadURL(url: string): Promise<boolean>
  evaluateJavaScript(js: string): Promise<unknown>
  dispose(): void
}

export type AVPlayerLike = {
  setSource(url: string): boolean
  play(): void
  pause(): void
  currentTime: number
  duration: number
}

export type FileManagerLike = {
  documentsDirectory: string
  createDirectory(path: string, intermediate: boolean): Promise<void>
  writeAsBytes(path: string, bytes: Uint8Array): Promise<void>
  readAsBytes(path: string): Promise<Uint8Array>
  readDirectory(path: string): Promise<string[]>
  remove(path: string): Promise<void>
  stat(path: string): Promise<{ size?: number; modificationDate?: number }>
  exists(path: string): Promise<boolean>
}

export type DocumentPickerLike = {
  exportFiles(options: {
    files: { data: unknown; name: string }[]
  }): Promise<string[]>
}

export const runtime = globalThis as {
  AVPlayer?: new () => AVPlayerLike
  WebViewController?: new () => WebController
  Dialog?: {
    alert(options: {
      title: string; message: string; buttonLabel: string
    }): Promise<void>
  }
}
