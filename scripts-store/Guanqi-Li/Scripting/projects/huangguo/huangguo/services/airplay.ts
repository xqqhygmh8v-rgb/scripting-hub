// Service: system AirPlay route picker panel. Superseded in
// v1.8.6 by the embedded AirPlayRoutePicker in player.tsx
// (this panel is full-screen white in landscape); kept only
// because snapshot pushes cannot delete files.

import { runtime } from "../platform/runtime"

export async function presentAirPlay(): Promise<void> {
  if (!runtime.AirPlay?.presentRoutePicker) {
    throw new Error("当前设备不支持投屏")
  }
  await runtime.AirPlay.presentRoutePicker({
    prioritizesVideoDevices: true,
  })
}
