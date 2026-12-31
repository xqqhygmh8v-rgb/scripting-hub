// UI layer: inline detail-page player. Attach/detach on mount/unmount
// goes through the session contract; fullscreen presentation is an
// app callback. Never pauses/releases on disappear （全屏会触发）.

import {
  AVPlayerView, HStack, Image, Rectangle, Text, VStack, ZStack,
  useEffect, useObservable,
} from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"
import { portraitWidth } from "../../../platform/runtime"
import { CenterOverlay } from "./CenterOverlay"
import { GestureLayer } from "./GestureLayer"
import { PlayerIconButton } from "./PlayerButtons"
import { ProgressRow } from "./ProgressRow"
import { useSession } from "./use-session"

/** 详情页内嵌播放器：点中间播放就在小框里播，点全屏按钮才进全屏。 */
export function DetailPlayer({ session, videoId, cover, coverHint,
  onFullscreen }: {
  session: PlayerSessionContract; videoId: string; cover: string
  coverHint?: boolean   // 单视频封面宽高可作方向兜底；剧集海报不行
  onFullscreen: () => void
}) {
  useSession(session)
  const pipStatus = useObservable()
  const width = portraitWidth() - 24
  const height = Math.round(width * 9 / 16)

  // 只在挂载/卸载时 attach/detach：选集切换改 videoId 不能触发 detach，
  // 否则会把刚开始拉的新一集暂停掉。切集由 session.playEpisode 直接驱动。
  useEffect(() => {
    session.attach(videoId)
    if (coverHint) void session.probeCoverHint(cover)
    return () => session.detach()
  }, [])

  // 从相关视频返回时缓存可能已被占用：重新出现时校准到封面态，不自动拉。
  function handleAppear() {
    if (!session.inFullscreen) session.attach(videoId)
  }

  return <VStack alignment="leading" spacing={8}>
    <ZStack frame={{ width, height }}
        background={{ style: "black", shape: { type: "rect", cornerRadius: 10 } }}
        clipShape={{ type: "rect", cornerRadius: 10 }}
        onAppear={handleAppear}>
      {session.player && !session.inFullscreen
        ? <AVPlayerView player={session.player} pipStatus={pipStatus}
            renderingMode="layer" videoGravity="resizeAspect"
            frame={{ width, height }} />
        : cover
          ? <Image imageUrl={cover} resizable scaleToFit
              frame={{ width, height, alignment: "center" }} />
          : null}
      {session.phase === "idle" || session.phase === "failed"
        ? <Rectangle fill="rgba(0,0,0,0.35)" frame={{ width, height }} />
        : null}
      <GestureLayer session={session}
        onIdleTap={() => session.pressPlay(videoId)} />
      <CenterOverlay session={session}
        onPlay={() => session.pressPlay(videoId)} />
      {session.error && session.phase === "ready"
        ? <VStack frame={{ width, height, alignment: "top" }}
            padding={{ top: 10 }}>
            <Text font={11} foregroundStyle="white"
              padding={{ horizontal: 10, vertical: 4 }}
              background="rgba(0,0,0,0.55)" clipShape="capsule">
              {session.error}
            </Text>
          </VStack>
        : null}
      {session.phase === "ready" && session.controls && !session.inFullscreen
        ? <VStack spacing={0} frame={{ width, height, alignment: "bottom" }}>
            <HStack spacing={2}
                padding={{ horizontal: 8, top: 4, bottom: 6 }}
                background="rgba(0,0,0,0.45)"
                frame={{ maxWidth: "infinity" }}>
              <PlayerIconButton
                icon={session.playing ? "pause.fill" : "play.fill"} size={18}
                action={() => session.togglePlay()} />
              <ProgressRow session={session} compact />
              <PlayerIconButton
                icon="arrow.up.left.and.arrow.down.right" size={16}
                action={onFullscreen} />
            </HStack>
          </VStack>
        : null}
    </ZStack>
  </VStack>
}
