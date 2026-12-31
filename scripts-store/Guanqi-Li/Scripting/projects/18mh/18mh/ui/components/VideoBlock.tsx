// UI only: hosts the native player view for one stream.
// Stream resolution is scheduled by the app layer; session
// creation/disposal goes through the PlayerFactory contract.

import {
  AVPlayerView, ProgressView, Text, VStack, ZStack,
  useEffect, useObservable, useState,
} from "scripting"
import { screenWidth } from "../../platform/runtime"
import type { PlayerFactory, PlayerSession } from "../../domain/types"

export type VideoBlockProps = {
  stream: string
  resolving: boolean
  diag: string
  playerFactory: PlayerFactory
}

export function VideoBlock(props: VideoBlockProps) {
  const pipStatus = useObservable()
  const [session, setSession] = useState<PlayerSession | null>(null)
  const [error, setError] = useState("")
  useEffect(() => {
    if (!props.stream) return
    let alive = true
    let dispose: (() => void) | null = null
    void props.playerFactory.create(props.stream, message => {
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
  }, [props.stream])
  return <ZStack frame={{ width: screenWidth() - 28, height: 220 }}
    background={{ style: "black", shape: { type: "rect", cornerRadius: 10 } }}
    clipShape={{ type: "rect", cornerRadius: 10 }}>
    {session
      ? <AVPlayerView player={session.player} pipStatus={pipStatus}
          renderingMode="controller" showsPlaybackControls
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }} />
      : <VStack spacing={8} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {props.resolving ? <ProgressView progressViewStyle="circular" tint="white" /> : null}
          <Text foregroundStyle="white">
            {error || (props.resolving ? "正在拉播放地址…" : "拉不到播放地址")}
          </Text>
          {!props.resolving && props.diag
            ? <Text font="caption" foregroundStyle="rgba(255,255,255,0.75)">{props.diag}</Text>
            : null}
        </VStack>}
  </ZStack>
}
