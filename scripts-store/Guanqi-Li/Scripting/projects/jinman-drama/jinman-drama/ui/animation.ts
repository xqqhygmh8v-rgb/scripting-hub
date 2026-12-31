import { runtime, type Anim } from "../platform/runtime"

export const easeOut = (duration: number): Anim | undefined => {
  try { return runtime.Animation?.easeOut(duration) } catch { return undefined }
}
