// UI hook: re-render when the player session notifies.

import { useEffect, useObservable } from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"

export function useSession(session: PlayerSessionContract) {
  const tick = useObservable(0)
  useEffect(
    () => session.subscribe(() => tick.setValue(tick.value + 1)),
    [session],
  )
}

