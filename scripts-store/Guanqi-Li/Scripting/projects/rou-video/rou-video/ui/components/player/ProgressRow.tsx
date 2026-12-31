// UI layer: seek slider row. Scrub state lives on the session
// contract; this view only renders and reports slider intents.

import { HStack, Slider, Text } from "scripting"
import { fmtTime } from "../../../domain/format"
import type { PlayerSessionContract } from "../../../domain/player"
import { PlayerIconButton } from "./PlayerButtons"

export function ProgressRow({ session, compact, showNext }: {
  session: PlayerSessionContract; compact?: boolean; showNext?: boolean
}) {
  const index = session.episodeIndex
  const hasNext = session.episodes.length > 0 &&
    index >= 0 && index < session.episodes.length - 1
  const duration = session.duration > 0 ? session.duration : 1
  const value = Math.min(
    session.scrubbing ? session.scrubValue : session.current, duration)
  return <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
    {showNext
      ? <PlayerIconButton icon="forward.end.fill" size={18}
          disabled={!hasNext}
          action={() => { if (hasNext) session.stepEpisode(1) }} />
      : null}
    <Text font={11} foregroundStyle="white"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
      {fmtTime(session.scrubbing ? session.scrubValue : session.current)}
    </Text>
    <Slider min={0} max={duration} step={1} value={value}
      onChanged={(next: number) => {
        session.scrubValue = next
        if (!session.scrubbing) session.scrubbing = true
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
    <Text font={11} foregroundStyle="white"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
      {session.duration > 0 ? fmtTime(session.duration) : "--:--"}
    </Text>
    {compact ? null : null}
  </HStack>
}
