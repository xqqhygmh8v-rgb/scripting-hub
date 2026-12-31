// UI layer: animation helpers over the platform runtime globals.

import { runtime } from "../platform/runtime"
import type { Anim, Trans } from "../platform/runtime"

export const easeOut = (duration: number): Anim | undefined => {
  try { return runtime.Animation?.easeOut(duration) } catch { return undefined }
}
export const smoothAnim = (): Anim | undefined => {
  try { return runtime.Animation?.smooth({ duration: 0.35 }) } catch { return undefined }
}
// 展开/收起走系统动画：状态变更包进 withAnimation，内容带淡入+上移过渡。
export function animateChange(body: () => void) {
  const anim = smoothAnim()
  try {
    if (runtime.withAnimation && anim) void runtime.withAnimation(anim, body)
    else if (runtime.withAnimation) void runtime.withAnimation(body)
    else body()
  } catch { body() }
}
export function expandTransition(): Trans | undefined {
  try {
    const t = runtime.Transition
    if (!t) return undefined
    const fade = t.opacity() as { combined?: (other: Trans) => Trans }
    return fade.combined ? fade.combined(t.offset({ x: 0, y: -8 })) : fade
  } catch { return undefined }
}
