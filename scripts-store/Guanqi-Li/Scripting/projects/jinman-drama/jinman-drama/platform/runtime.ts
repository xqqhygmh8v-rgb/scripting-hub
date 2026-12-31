// Platform layer: shapes of the native objects Scripting injects
// as globals, plus tiny accessors. Services use these to talk to
// the device; the UI only receives opaque handles as props.

export type Anim = unknown

export type Observable<T> = {
  value: T
  setValue(value: T): void
}

export type WebController = {
  addScriptMessageHandler(
    name: string, handler: (params: unknown) => unknown): Promise<void>
  loadHTML(html: string, baseURL?: string): Promise<boolean>
  evaluateJavaScript(js: string): Promise<unknown>
  dispose(): void
}

export type AVPlayerLike = {
  setSource(url: string): boolean
  play(): void
  pause(): void
  stop(): void
  dispose(): void
  rate: number
  onReadyToPlay?: () => void
  onError?: (message: string) => void
}

export const runtime = globalThis as {
  Animation?: { easeOut(duration?: number): Anim }
  AVPlayer?: new () => AVPlayerLike
  UIImage?: {
    fromData(data: unknown): { width: number; height: number } | null
    fromFile?(path: string): { width: number; height: number } | null
  }
  Data?: {
    fromUint8Array(bytes: Uint8Array): { toBase64String(): string }
    fromBase64String?(b64: string): { toUint8Array(): Uint8Array | null } | null
  }
  Device?: { screen: { width: number } }
  FileManager?: {
    documentsDirectory: string
    exists(path: string): Promise<boolean>
    existsSync?(path: string): boolean
    createDirectory(path: string, intermediate?: boolean): Promise<void>
    writeAsBytes(path: string, bytes: Uint8Array): Promise<void>
    remove(path: string): Promise<void>
  }
  WebViewController?: new () => WebController
  SharedAudioSession?: {
    setCategory(category: string, options: string[]): Promise<void>
    setActive(active: boolean): Promise<void>
  }
  Keyboard?: { hide(): void }
  Dialog?: {
    actionSheet(options: {
      title: string
      actions: { label: string; destructive?: boolean }[]
    }): Promise<number>
    alert(options: {
      title: string; message: string; buttonLabel: string
    }): Promise<void>
  }
}

export const screenWidth = (): number =>
  runtime.Device?.screen.width ?? 390

export function hideKeyboard(): void {
  try { runtime.Keyboard?.hide() } catch { /* ignore */ }
}
