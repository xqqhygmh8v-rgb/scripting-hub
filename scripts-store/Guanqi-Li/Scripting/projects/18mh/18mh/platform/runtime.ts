// Platform layer: shapes of the native objects Scripting injects
// as globals, plus tiny accessors. Animation / Transition /
// withAnimation / AVPlayer are runtime globals, not "scripting"
// imports (importing them yields undefined and white-screens).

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

export type NativeImage = {
  width: number; height: number
  preparingThumbnail?(size: { width: number; height: number }): NativeImage | null
}

export const runtime = globalThis as {
  Animation?: { easeOut(duration?: number): Anim }
  Transition?: {
    opacity(): unknown
    move(edge: string): { combined(other: unknown): unknown }
  }
  withAnimation?: (animation: Anim, body: () => void) => Promise<void>
  AVPlayer?: new () => AVPlayerLike
  UIImage?: {
    fromData(data: unknown): NativeImage | null
    fromFile?(path: string): NativeImage | null
  }
  Data?: {
    fromUint8Array(bytes: Uint8Array): { toBase64String(): string }
    fromBase64String?(b64: string): { toUint8Array(): Uint8Array | null } | null
    fromJPEG?(image: NativeImage, quality?: number): { toUint8Array(): Uint8Array | null } | null
  }
  Device?: { screen: { width: number } }
  FileManager?: {
    documentsDirectory: string
    exists(path: string): Promise<boolean>
    existsSync?(path: string): boolean
    createDirectory(path: string, intermediate?: boolean): Promise<void>
    readAsData(path: string): Promise<unknown>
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
    prompt(options: {
      title: string; message: string; defaultValue: string
      confirmLabel: string; cancelLabel: string
    }): Promise<string | null>
    alert(options: {
      title: string; message: string; buttonLabel: string
    }): Promise<void>
  }
}

export function screenWidth(): number {
  try { return runtime.Device?.screen.width ?? 390 } catch { return 390 }
}

export function hideKeyboard(): void {
  try { runtime.Keyboard?.hide() } catch { /* never break an action */ }
}
