// UI only: playback progress bar with scrub gesture.
// Scrub state lives on the session contract; this only renders
// and forwards touch intent.
//
// 用系统 Slider 而不是 GeometryReader 手搓轨道：GeometryReader
// 在 Scripting 里会纵向撑满父容器（frame height 不生效），把
// 全屏控件层撑散——进度条贴顶、时间居中、按钮压底（v1.7.8
// 真机截图）。Slider 与 rou-video 同款，高度固定。

import { HStack, Slider, Text } from "scripting"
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
  const value = Math.min(
    session.scrubbing ? session.scrubValue : session.current, duration)
  return <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
    {showNext
      ? <PlayerIconButton icon="forward.end.fill" size={20}
          disabled={!hasNext}
          action={() => { if (hasNext) session.stepEpisode(1) }} />
      : null}
    <Text font={13} foregroundStyle="white"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
      {formatPlayerTime(session.scrubbing ? session.scrubValue : session.current)}
    </Text>
    <Slider min={0} max={duration} step={1} value={value}
      tint="#FF2E4D"
      onChanged={(next: number) => {
        session.scrubValue = next
        if (!session.scrubbing) session.scrubbing = true
        session.controls = true
        session.notify()
      }}
      onEditingChanged={(editing: boolean) => {
        if (editing) {
          session.scrubbing = true
          session.controls = true
        } else {
          session.scrubbing = false
          session.seekTo(session.scrubValue)
          session.showControls()
        }
        session.notify()
      }}
      frame={{ maxWidth: "infinity" }} />
    <Text font={13} foregroundStyle="white"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
      {session.duration > 0 ? formatPlayerTime(session.duration) : "--:--"}
    </Text>
    {compact ? null : null}
  </HStack>
}
