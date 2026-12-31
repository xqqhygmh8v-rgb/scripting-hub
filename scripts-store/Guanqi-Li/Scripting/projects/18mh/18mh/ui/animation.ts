import { runtime, type Anim } from "../platform/runtime"

export const easeOut = (duration: number): Anim | undefined => {
  try { return runtime.Animation?.easeOut(duration) } catch { return undefined }
}

export function animate(body: () => void): void {
  try {
    const anim = easeOut(0.25)
    if (runtime.withAnimation && anim) { void runtime.withAnimation(anim, body); return }
  } catch { /* fall through to plain update */ }
  body()
}
