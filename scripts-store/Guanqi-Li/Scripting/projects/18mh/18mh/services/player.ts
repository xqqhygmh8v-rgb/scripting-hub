// Service: creates native AVPlayer sessions.
// It executes playback setup; it does not decide what to play.

import { runtime } from "../platform/runtime"
import type { PlayerCreateResult, PlayerFactory } from "../domain/types"

export const playerFactory: PlayerFactory = {
  async create(stream, onError): Promise<PlayerCreateResult> {
    if (!stream || !runtime.AVPlayer) return { kind: "unavailable" }
    const av = new runtime.AVPlayer()
    av.onError = message => onError(message || "播放失败")
    const dispose = () => {
      try { av.stop(); av.dispose() } catch { /* ignore */ }
    }
    try {
      const audio = runtime.SharedAudioSession
      await audio?.setCategory("playback", [])
      await audio?.setActive(true)
    } catch { /* ignore */ }
    if (!av.setSource(stream)) {
      return { kind: "error", message: "没有可播放的地址", dispose }
    }
    return { kind: "ready", session: { player: av, dispose } }
  },
}
