// UI only: hosts the native player view for one stream.
// Session creation/disposal goes through the PlayerFactory contract.

import {
  AVPlayerView, ProgressView, Text, VStack, ZStack,
  useEffect, useObservable, useState,
} from "scripting"
import { screenWidth } from "../../platform/runtime"
import type { PlayerFactory, PlayerSession } from "../../domain/types"

export function PlayerBlock({ stream, status, playerFactory }: {
  stream: string; status: string; playerFactory: PlayerFactory
}) {
  const pipStatus = useObservable()
  const [session, setSession] = useState<PlayerSession | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    if (!stream) return
    let alive = true
    let dispose: (() => void) | null = null
    void playerFactory.create(stream, message => {
      if (alive) setError(message || "播放失败")
    }).then(result => {
      if (result.kind === "ready") {
        dispose = result.session.dispose
        if (alive) setSession(result.session)
        else dispose()
      } else if (result.kind === "error") {
        dispose = result.dispose
        if (alive) setError(result.message)
        else dispose()
      }
    })
    return () => {
      alive = false
      setSession(null)
      dispose?.()
    }
  }, [stream])
  return <ZStack frame={{ width: screenWidth() - 24, height: 220 }}
    background={{ style: "black", shape: { type: "rect", cornerRadius: 10 } }}
    clipShape={{ type: "rect", cornerRadius: 10 }}>
    {session
      ? <AVPlayerView player={session.player} pipStatus={pipStatus}
          renderingMode="controller" showsPlaybackControls
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }} />
      : <VStack spacing={8} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {!stream && !error && !status ? <ProgressView progressViewStyle="circular" tint="white" /> : null}
          <Text foregroundStyle="white">{error || status}</Text>
        </VStack>}
  </ZStack>
}
