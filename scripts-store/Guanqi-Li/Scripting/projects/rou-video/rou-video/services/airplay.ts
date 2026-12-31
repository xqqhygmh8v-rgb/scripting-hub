// Service layer: AirPlay route picker presentation.
// Returns an error message to show, or null on success.

import { runtime } from "../platform/runtime"

export async function presentAirPlay(): Promise<string | null> {
  try {
    if (!runtime.AirPlay?.presentRoutePicker) {
      throw new Error("当前版本不支持投屏")
    }
    await runtime.AirPlay.presentRoutePicker({
      prioritizesVideoDevices: true,
    })
    return null
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "未知错误"
    try {
      if (runtime.Dialog) {
        await runtime.Dialog.alert({
          title: "投屏打不开", message, buttonLabel: "知道了",
        })
        return null
      }
    } catch { /* ignore */ }
    return `投屏打不开：${message}`
  }
}
