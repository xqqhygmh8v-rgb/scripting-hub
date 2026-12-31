// Service: the single cached AVPlayer shared by detail and
// fullscreen. Pausing keeps progress for re-entry; releasing is
// only for switching video/episode. See player-session for use.

import type { PlayerSessionContract } from "../domain/player"
import type { AVPlayerLike } from "../platform/runtime"

// 画面用 AVPlayerView layer 模式（只有画面、没有系统控件），控件全部手搓
// 叠在画面上。打开详情不拉流：封面 + 播放按钮，点播放才拉播放地址并在内嵌播放器里播。全屏是 Navigation.present 的横屏 modal，和
// 内嵌共用同一个 AVPlayer 实例（PlayerSession 持有），进出全屏不重拉、
// 进度接着。绝不在 onDisappear 暂停/释放（全屏触发 disappear，v1.2.0
// 的坑）；退出详情靠 destination() 的 pop 信号暂停，缓存保留进度，
// 再进同一视频不重拉、点播放接着播；换视频/切集才释放旧的。
export type CachedPlayer = {
  videoId: string
  player: AVPlayerLike
  owner: object | null   // 当前使用它的 PlayerSession；离开详情后置空
  session: PlayerSessionContract | null   // 同步暂停状态回界面用
  portrait: boolean | null   // 视频本身是否竖向；null=还没探到
}
let cachedPlayer: CachedPlayer | null = null

export function getCachedPlayer(): CachedPlayer | null { return cachedPlayer }
export function setCachedPlayer(next: CachedPlayer | null): void {
  cachedPlayer = next
}

/** 只暂停缓存播放器，不释放：保留进度，重新点进同一视频不重拉地址。
 *  由 destination() 的 pop 信号调用。必须连 session 状态一起同步，
 *  只 pause 播放器的话再进来图标还显示播放中、要点两次才能继续
 *  （v2.2.0 实测）。 */
export function pauseCachedPlayer() {
  try { cachedPlayer?.player.pause() } catch { /* ignore */ }
  if (cachedPlayer) cachedPlayer.owner = null
  cachedPlayer?.session?.syncPausedOutside()
}

export function releaseCachedPlayer() {
  const cached = cachedPlayer
  cachedPlayer = null
  if (!cached) return
  try { cached.player.onError = undefined } catch { /* ignore */ }
  try { cached.player.onEnded = undefined } catch { /* ignore */ }
  try { cached.player.onReadyToPlay = undefined } catch { /* ignore */ }
  try { cached.player.onTimeControlStatusChanged = undefined } catch { /* ignore */ }
  try { cached.player.pause() } catch { /* ignore */ }
  try { cached.player.stop() } catch { /* ignore */ }
  try { cached.player.dispose() } catch { /* ignore */ }
}
