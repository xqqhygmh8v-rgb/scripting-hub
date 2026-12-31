// Service layer: shared audio-session setup before playback starts.

export async function configureAudioSession(): Promise<void> {
  try {
    const audio = (globalThis as { SharedAudioSession?: {
      setCategory(c: string, o: string[]): Promise<void>
      setActive(a: boolean): Promise<void>
      configure?(options: {
        category: string; mode?: string; routeSharingPolicy?: string
      }): Promise<void>
    } }).SharedAudioSession
    // longFormVideo 让系统隔空播放按长视频处理；不支持就退回旧设置。
    if (audio?.configure) {
      await audio.configure({
        category: "playback", mode: "moviePlayback",
        routeSharingPolicy: "longFormVideo",
      })
    } else {
      await audio?.setCategory("playback", [])
    }
    await audio?.setActive(true)
  } catch { /* ignore */ }
}
