// Service: system AirPlay route picker.

import { runtime } from "../platform/runtime"

export async function presentAirPlay(): Promise<void> {
  if (!runtime.AirPlay?.presentRoutePicker) {
    throw new Error("当前设备不支持投屏")
  }
  await runtime.AirPlay.presentRoutePicker({
    prioritizesVideoDevices: true,
  })
}
