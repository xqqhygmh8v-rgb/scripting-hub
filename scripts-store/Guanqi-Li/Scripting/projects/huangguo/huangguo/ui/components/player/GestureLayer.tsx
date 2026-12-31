// UI only: tap / double-tap / long-press gesture layer over video.

import { Rectangle, useRef } from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"

export function GestureLayer({ session, fullscreen, onIdleTap }: {
  session: PlayerSessionContract; fullscreen?: boolean; onIdleTap?: () => void
}) {
  const lastTapRef = useRef(0)
  const singleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressedRef = useRef(false)

  function handleTap() {
    if (longPressedRef.current) {
      longPressedRef.current = false
      return
    }
    if (session.phase === "idle" || session.phase === "failed") {
      onIdleTap?.()
      return
    }
    const now = Date.now()
    if (now - lastTapRef.current < 320) {
      lastTapRef.current = 0
      if (singleTimerRef.current) clearTimeout(singleTimerRef.current)
      singleTimerRef.current = null
      session.togglePlay()
      session.showControls()
      return
    }
    lastTapRef.current = now
    if (singleTimerRef.current) clearTimeout(singleTimerRef.current)
    singleTimerRef.current = setTimeout(() => {
      singleTimerRef.current = null
      session.toggleControls()
    }, 320)
  }

  return <Rectangle fill="rgba(0,0,0,0.001)"
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    onTapGesture={handleTap}
    onLongPressGesture={fullscreen ? {
      minDuration: 400,
      perform: () => {
        longPressedRef.current = true
        session.setSpeed2(true)
      },
      onPressingChanged: (pressing: boolean) => {
        // 只有真长按触发过才恢复速度：普通点按松手也会走这里，
        // 无条件恢复会把刚点的暂停顶回去（v2.0.0 暂停失效根因）。
        if (!pressing && longPressedRef.current) {
          session.setSpeed2(false)
          // 长按松手若没触发单击，别让标记吞掉下一次真单击。
          setTimeout(() => { longPressedRef.current = false }, 400)
        }
      },
    } : undefined} />
}

