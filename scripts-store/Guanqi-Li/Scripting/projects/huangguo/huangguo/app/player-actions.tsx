// App layer (调度): fullscreen presentation, orientation locking,
// and the detail-page play flow. AirPlay uses the embedded
// system AirPlayRoutePicker in player.tsx. Rendering lives
// in player.tsx (legacy UI) + ui/components/player/; playback
// state in services/player-session.ts.

import { Navigation, useEffect, useRef } from "scripting"
import type { PlayerSessionContract } from "../domain/player"
import { FullscreenPlayerView } from "../player"
import { runtime } from "../platform/runtime"
import { PlayerSession } from "../services/player-session"
import { useSession } from "../ui/components/player/use-session"

function FullscreenPlayer({ session }: { session: PlayerSessionContract }) {
  useSession(session)
  const dismiss = Navigation.useDismiss()
  // 全屏方向按视频本身：拉流/就绪时已从本地读好尺寸并缓存，进全屏
  // 直接用；竖视频竖屏、横视频横屏。还没拿到就先不锁，尺寸一到
  // 立刻转过来。退出先强制竖屏把详情页转回来，再延迟恢复用户配置。
  const orientationPortrait = session.orientationPortrait
  useEffect(() => {
    try {
      if (runtime.Device) {
        runtime.Device.supportedInterfaceOrientations =
          orientationPortrait === null
            ? ["allButUpsideDown"]
            : orientationPortrait
              ? ["portrait"]
              : ["landscapeLeft", "landscapeRight"]
      }
    } catch { /* ignore */ }
  }, [orientationPortrait])
  useEffect(() => {
    session.showControls()
    return () => {
      try {
        if (runtime.Device) {
          runtime.Device.supportedInterfaceOrientations = ["portrait"]
          const configured = runtime.Device.userConfiguredInterfaceOrientations
          setTimeout(() => {
            try {
              if (runtime.Device) {
                runtime.Device.supportedInterfaceOrientations = configured
              }
            } catch { /* ignore */ }
          }, 700)
        }
      } catch { /* ignore */ }
      session.setSpeed2(false)
    }
  }, [])
  return <FullscreenPlayerView session={session}
    onDismiss={() => dismiss()} />
}

async function presentFullscreen(session: PlayerSessionContract) {
  if (session.inFullscreen) return
  // 不等方向：点集立刻进全屏显示拉取中，方向探到后自动转过去；
  // 还没探到就不锁方向。
  session.inFullscreen = true
  session.notify()
  let presentError: unknown = null
  try {
    await Navigation.present({
      element: <FullscreenPlayer session={session} />,
      modalPresentationStyle: "fullScreen",
    })
  } catch (caught) {
    presentError = caught
  } finally {
    session.inFullscreen = false
    session.setSpeed2(false)
    // 退出全屏先强制竖屏，详情页转回来后再恢复用户配置；
    // 延迟再通知一次，让内嵌播放器按竖屏宽度重排。
    try {
      if (runtime.Device) {
        runtime.Device.supportedInterfaceOrientations = ["portrait"]
        const configured = runtime.Device.userConfiguredInterfaceOrientations
        setTimeout(() => {
          try {
            if (runtime.Device) {
              runtime.Device.supportedInterfaceOrientations = configured
            }
          } catch { /* ignore */ }
          session.notify()
        }, 700)
      }
    } catch { /* ignore */ }
    session.pause()
    session.notify()
  }
  if (presentError) throw presentError
}

/** 详情页点播放/点集：先拉到播放地址再进全屏（原脚本的顺序）。
 *  点按当下立刻弹全屏会被界面刷新吞掉，看起来毫无反应。
 *  返回是否成功进全屏；失败时 session.error 有原因。 */
export async function playInFullscreen(
  session: PlayerSessionContract, id: string,
): Promise<boolean> {
  const episode = session.episodes.find(item => item.id === id)
  if (episode?.locked) {
    session.error = "第" + episode.no + "集已锁定"
    session.notify()
    return false
  }
  session.activate()
  if (id === session.videoId && session.phase === "ready" && session.player) {
    if (session.ended) session.seekTo(0)
    session.resume()
  } else {
    await session.playEpisode(id)
    if (session.phase === "failed" || !session.player) return false
  }
  await presentFullscreen(session)
  return true
}

export function usePlayerSession(): PlayerSessionContract {
  const ref = useRef<PlayerSessionContract | null>(null)
  if (!ref.current) ref.current = new PlayerSession()
  return ref.current
}
