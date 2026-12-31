// UI layer: re-render when the player session notifies.

import { useEffect, useState } from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"

export function useSession(session: PlayerSessionContract) {
  const [, setTick] = useState(0)
  useEffect(() => session.subscribe(() => setTick(tick => tick + 1)), [session])
}
