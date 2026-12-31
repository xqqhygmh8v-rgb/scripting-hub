// Platform layer: shapes of the native globals Scripting injects
// (not imported from "scripting"), plus tiny accessors over them.
// No other layer is imported here.

export type Anim = unknown
export type Trans = unknown
export const runtime = globalThis as unknown as {
  Animation?: {
    easeOut(duration?: number): Anim
    smooth(options?: { duration?: number; extraBounce?: number }): Anim
  }
  Transition?: {
    opacity(): Trans
    offset(position?: { x: number; y: number }): Trans
  }
  withAnimation?: {
    (body: () => void): Promise<void>
    (animation: Anim, body: () => void): Promise<void>
  }
  AVPlayer?: new () => {
    setSource(url: string): boolean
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
  Device?: {
    screen: { width: number; height: number }
    supportedInterfaceOrientations: string[]
    userConfiguredInterfaceOrientations: string[]
  }
  AVAsset?: new (url: string) => {
    loadTracks(mediaType?: string): Promise<{
      loadNaturalSize(): Promise<{ width: number; height: number }>
      loadPreferredTransform(): Promise<{ a: number; b: number }>
    }[]>
  }
  // AirPlay 是运行时全局（Scripting 3.2.2+），不从 scripting 导入。
  AirPlay?: {
    presentRoutePicker(options?: {
      prioritizesVideoDevices?: boolean
    }): Promise<void>
  }
  // Dialog 是运行时全局，不从 scripting 导入（导入得到 undefined）。
  Dialog?: {
    alert(options: {
      title: string; message: string; buttonLabel: string
    }): Promise<void>
  }
}

export const screenWidth = () => runtime.Device?.screen.width ?? 390
// 详情页永远竖屏：退出全屏瞬间屏幕尺寸可能还是横屏的，取短边当宽度，
// 避免播放器/选集/推荐按横屏宽度排版、右半边被挡住。
export const portraitWidth = () => {
  const screen = runtime.Device?.screen
  return screen ? Math.min(screen.width, screen.height) : 390
}

export function hideKeyboard() {
  try {
    (globalThis as { Keyboard?: { hide(): void } }).Keyboard?.hide()
  } catch { /* ignore */ }
}

export type AVPlayerInstance = InstanceType<NonNullable<typeof runtime.AVPlayer>>
