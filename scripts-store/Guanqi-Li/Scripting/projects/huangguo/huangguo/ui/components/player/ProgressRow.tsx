// UI only: playback progress bar with scrub gesture.
// Scrub state lives on the session contract; this only renders
// and forwards touch intent.
//
// 自绘细轨道 + 小圆点：系统 Slider 在 iOS 26 是大白药丸滑块、
// 未播放轨道近黑，controlSize/局部 light 都压不下去（v1.8.1
// 真机截图仍是原样）。GeometryReader 只用来量轨道宽度，外层
// ZStack/HStack 固定高度 32 封顶，避免它纵向撑满控件层
// （v1.7.8 的坑是把 frame height 直接写在 GeometryReader 上）。

import {
  GeometryReader, HStack, Rectangle, Text, ZStack, useObservable,
} from "scripting"
import { formatPlayerTime } from "../../../domain/format"
import type { PlayerSessionContract } from "../../../domain/player"
import { PlayerIconButton } from "./PlayerButtons"

export function ProgressRow({ session, compact, showNext }: {
  session: PlayerSessionContract; compact?: boolean; showNext?: boolean
}) {
  const index = session.episodeIndex
  const nextEpisode = index >= 0 ? session.episodes[index + 1] : undefined
  const hasNext = !!nextEpisode && !nextEpisode.locked
  const duration = session.duration > 0 ? session.duration : 1
  // 拖动位置放本地 observable：只靠 session.notify 重渲染时
  // GeometryReader 里的轨道不跟着动，真机上拉动看不见位置
  // （v1.8.5 反馈）。本地值一变本行立刻重画。
  const localScrub = useObservable<number | null>(null)
  const value = Math.min(
    localScrub.value ?? (session.scrubbing
      ? session.scrubValue : session.current), duration)
  const fraction = Math.max(0, Math.min(1, value / duration))

  const scrubTo = (x: number, width: number) => {
    if (width <= 0) return
    const ratio = Math.max(0, Math.min(1, x / width))
    session.scrubValue = ratio * duration
    localScrub.setValue(session.scrubValue)
    session.scrubbing = true
    session.controls = true
    session.notify()
  }

  return <HStack spacing={8}
    frame={{ maxWidth: "infinity", height: 32 }}>
    {showNext
      ? <PlayerIconButton icon="forward.end.fill" size={20}
          disabled={!hasNext}
          action={() => { if (hasNext) session.stepEpisode(1) }} />
      : null}
    <Text font={13} foregroundStyle="white"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
      {formatPlayerTime(value)}
    </Text>
    <ZStack alignment="leading"
      frame={{ maxWidth: "infinity", height: 32 }}
      contentShape="rect">
      <GeometryReader>{(proxy: any) => {
        const width = typeof proxy?.size?.width === "number"
          ? proxy.size.width : 0
        const played = Math.max(4, fraction * width)
        const thumbX = Math.max(0, Math.min(width - 14, fraction * width - 7))
        return <ZStack alignment="leading"
          frame={{ width, height: 32 }}
          contentShape="rect"
          onDragGesture={{
            minDistance: 0,
            onChanged: (details: { location: { x: number } }) =>
              scrubTo(details.location.x, width),
            onEnded: (details: { location: { x: number } }) => {
              scrubTo(details.location.x, width)
              localScrub.setValue(null)
              session.scrubbing = false
              session.seekTo(session.scrubValue)
              session.showControls()
              session.notify()
            },
          }}>
          <Rectangle fill="rgba(255,255,255,0.35)"
            frame={{ width, height: session.scrubbing ? 6 : 4 }}
            clipShape="capsule" />
          <Rectangle fill="#FF2E4D"
            frame={{ width: played, height: session.scrubbing ? 6 : 4 }}
            clipShape="capsule" />
          <Rectangle fill="white"
            frame={{
              width: session.scrubbing ? 20 : 14,
              height: session.scrubbing ? 20 : 14,
            }} clipShape="circle"
            offset={{ x: thumbX, y: 0 }}
            shadow={{ color: "rgba(0,0,0,0.45)", radius: 3, x: 0, y: 1 }} />
        </ZStack>
      }}</GeometryReader>
    </ZStack>
    <Text font={13} foregroundStyle="white"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
      {session.duration > 0 ? formatPlayerTime(session.duration) : "--:--"}
    </Text>
    {compact ? null : null}
  </HStack>
}
