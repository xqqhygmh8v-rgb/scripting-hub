// App layer （调度）: fullscreen presentation flow and AirPlay.
// Inline and fullscreen share the same AVPlayer instance (held by
// the session), so entering/leaving fullscreen never re-fetches and
// progress continues.

import { Navigation } from "scripting"
import { runtime } from "../platform/runtime"
import { presentAirPlay } from "../services/airplay"
import type { PlayerSession } from "../services/player-controls"
import { FullscreenPlayer } from "../ui/components/player/FullscreenPlayer"

// 投屏：普通按钮调系统隔空播放面板，点了必有反应；打不开给提示。
// （之前的 AirPlayRoutePicker 在手势层上点了没反应，换掉。）
async function presentAirPlayFor(session: PlayerSession) {
  const message = await presentAirPlay()
  if (message) {
    session.error = message
    session.showControls()
  }
}

export async function presentFullscreen(session: PlayerSession) {
  if (session.inFullscreen) return
  // 方向正常在拉流/就绪时已缓存好，直接用；极端情况下还没拿到，
  // 最多短等 1.2 秒，还没有就先进全屏不锁方向，拿到再转。
  if (session.orientationPortrait === null) {
    const deadline = Date.now() + 1200
    while (session.orientationPortrait === null && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
  session.inFullscreen = true
  session.notify()
  try {
    await Navigation.present({
      element: <FullscreenPlayer session={session}
        onPresentAirPlay={() => void presentAirPlayFor(session)} />,
      modalPresentationStyle: "fullScreen",
    })
  } catch { /* ignore */ } finally {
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
    session.showControls()
    session.notify()
  }
}
