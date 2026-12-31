// Platform layer: shapes of the native objects Scripting injects
// as globals, plus tiny accessors. Services use these to talk to
// the device; the UI only receives opaque handles as props.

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
  setSource(url: string, options?: { headers?: Record<string, string> }): boolean
  play(): void
  pause(): void
  stop(): void
  dispose(): void
  rate: number
  defaultRate?: number
  allowsExternalPlayback?: boolean
  currentTime: number
  duration: number
  timeControlStatus?: string
  onReadyToPlay?: () => void
  onEnded?: () => void
  onTimeControlStatusChanged?: (status: string) => void
  onError?: (message: string) => void
}

export const runtime = globalThis as unknown as {
  Animation?: { spring(options: { duration: number }): unknown }
  withAnimation?: (fn: () => void) => void
  AVPlayer?: new () => AVPlayerLike
  AVAsset?: new (url: string) => {
    loadTracks(mediaType?: string): Promise<{
      loadNaturalSize(): Promise<{ width: number; height: number }>
      loadPreferredTransform(): Promise<{ a: number; b: number }>
    }[]>
  }
  AirPlay?: {
    presentRoutePicker(options?: {
      prioritizesVideoDevices?: boolean
    }): Promise<void>
  }
  SharedAudioSession?: {
    setCategory(category: string, options: string[]): Promise<void>
    setActive(active: boolean): Promise<void>
    configure?(options: {
      category: string; mode?: string; routeSharingPolicy?: string
    }): Promise<void>
  }
  UIImage?: {
    fromData(data: unknown): { width: number; height: number } | null
    fromFile?(path: string): { width: number; height: number } | null
  }
  Data?: {
    fromUint8Array(bytes: Uint8Array): { toBase64String(): string }
    fromBase64String?(b64: string): { toUint8Array(): Uint8Array | null } | null
  }
  Device?: {
    screen: { width: number; height: number }
    supportedInterfaceOrientations: string[]
    userConfiguredInterfaceOrientations: string[]
  }
  FileManager?: {
    documentsDirectory: string
    exists(path: string): Promise<boolean>
    existsSync?(path: string): boolean
    createDirectory(path: string, intermediate?: boolean): Promise<void>
    writeAsBytes(path: string, bytes: Uint8Array): Promise<void>
  }
  WebViewController?: new () => WebController
  Keyboard?: { hide(): void }
  Script?: { exit(): void }
  Dialog?: {
    alert(options: {
      title: string; message: string; buttonLabel: string
    }): Promise<void>
  }
}

export const screenWidth = (): number =>
  runtime.Device?.screen.width ?? 390

export const portraitWidth = (): number => {
  const screen = runtime.Device?.screen
  return screen ? Math.min(screen.width, screen.height) : 390
}

export function hideKeyboard(): void {
  try { runtime.Keyboard?.hide() } catch { /* ignore */ }
}
