// Service layer: the single cached AVPlayer shared by detail pages.
// Popping a detail page only pauses it (progress kept, no re-fetch on
// re-entry); switching video/episode releases it and the proxy stream.

import type { PlayerSessionContract } from "../domain/player"
import type { AVPlayerInstance } from "../platform/runtime"
import { releaseStream } from "../proxy"

export type CachedPlayer = {
  videoId: string
  player: AVPlayerInstance
  owner: object | null   // 当前使用它的 PlayerSession；离开详情后置空
  session: PlayerSessionContract | null   // 同步暂停状态回界面用
  portrait: boolean | null   // 视频本身是否竖向；null=还没探到
}

// Module-level singleton holder: one cached player for the whole app,
// never recreated per render.
export const playerCache: { current: CachedPlayer | null } = { current: null }

export function cachedVideoId(): string | undefined {
  return playerCache.current?.videoId
}

/** 只暂停缓存播放器，不释放：保留进度，重新点进同一视频不重拉地址。
 *  由 destination() 的 pop 信号调用。必须连 session 状态一起同步，
 *  只 pause 播放器的话再进来图标还显示播放中、要点两次才能继续
 *  （v2.2.0 实测）。 */
export function pauseCachedPlayer() {
  try { playerCache.current?.player.pause() } catch { /* ignore */ }
  playerCache.current?.session?.syncPausedOutside()
}

export function releaseCachedPlayer() {
  const cached = playerCache.current
  playerCache.current = null
  if (!cached) return
  try { cached.player.onError = undefined } catch { /* ignore */ }
  try { cached.player.onEnded = undefined } catch { /* ignore */ }
  try { cached.player.onReadyToPlay = undefined } catch { /* ignore */ }
  try { cached.player.onTimeControlStatusChanged = undefined } catch { /* ignore */ }
  try { cached.player.pause() } catch { /* ignore */ }
  try { cached.player.stop() } catch { /* ignore */ }
  try { cached.player.dispose() } catch { /* ignore */ }
  releaseStream()
}
