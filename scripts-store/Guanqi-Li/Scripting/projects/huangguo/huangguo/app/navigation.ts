// App layer (调度): pushed-page state inside a tab stack.
// Popping pauses the cached player (progress is kept for re-entry).

import { useObservable } from "scripting"
import type { Push } from "../domain/navigation"
import { pauseCachedPlayer } from "../services/player-cache"

export function usePushState() {
  const push = useObservable<Push | null>(null)
  return {
    push: push.value,
    pushPresented: push.value != null,
    onPushPresentedChange: (presented: boolean) => {
      if (!presented) {
        pauseCachedPlayer()
        push.setValue(null)
      }
    },
    onPush: (next: Push) => push.setValue(next),
  }
}
