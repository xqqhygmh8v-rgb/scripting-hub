import { runtime } from "../platform/runtime"

export const Animation = runtime.Animation

export const animate = (fn: () => void): void => {
  if (runtime.withAnimation) runtime.withAnimation(fn)
  else fn()
}
