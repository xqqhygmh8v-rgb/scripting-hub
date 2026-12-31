// App layer: one player session per detail page, created once and
// kept in a ref (never recreated per render).

import { useRef } from "scripting"
import { PlayerSession } from "../services/player-controls"

export function usePlayerSession(): PlayerSession {
  const ref = useRef<PlayerSession | null>(null)
  if (!ref.current) ref.current = new PlayerSession()
  return ref.current
}
