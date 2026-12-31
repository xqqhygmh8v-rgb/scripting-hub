// UI only: renders playback state, reports user intent via callbacks.
// It never touches the player service directly.

import {
  Button, HStack, Image, Slider, Text, VStack,
} from "scripting"
import { formatTime } from "../../domain/format"
import type { Song } from "../../domain/types"
import { ACCENT } from "../theme"

declare const UIGlass: { regular(): unknown }

export type PlayerBarProps = {
  playing: Song | null
  paused: boolean
  position: number
  duration: number
  onToggle: () => void
  onSeek: (ratio: number) => void
}

export function PlayerBar(props: PlayerBarProps) {
  const { playing, paused, position, duration } = props
  return <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity",
      alignment: "bottom" }} padding={{ horizontal: 12, bottom: 6 }}
    ignoresSafeArea={{ regions: "keyboard", edges: "bottom" }}>
    <VStack spacing={4} padding={{ horizontal: 14, vertical: 10 }}
      glassEffect={{ glass: UIGlass.regular(),
        shape: { type: "rect", cornerRadius: 24 } }}>
      <HStack spacing={12}>
        {playing?.cover
          ? <Image imageUrl={playing.cover}
              frame={{ width: 44, height: 44 }}
              clipShape={{ type: "rect", cornerRadius: 8,
                style: "continuous" }} />
          : <Image systemName="music.note" font="title3"
              foregroundStyle="secondaryLabel"
              frame={{ width: 44, height: 44 }} />}
        <VStack alignment="leading" spacing={2}
          frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="subheadline" fontWeight="semibold"
            foregroundStyle="black" lineLimit={1}>
            {playing ? playing.name : "未在播放"}
          </Text>
          {playing
            ? <Text font="caption" foregroundStyle="secondaryLabel"
                lineLimit={1}>{playing.artist}</Text>
            : null}
        </VStack>
        <Button buttonStyle="plain" action={props.onToggle}>
          <Image systemName={paused
              ? "play.circle.fill" : "pause.circle.fill"}
            font="largeTitle" foregroundStyle={ACCENT} />
        </Button>
      </HStack>
      {playing
        ? <HStack spacing={8}>
        <Text font="caption" foregroundStyle="secondaryLabel">
          {formatTime(position)}
        </Text>
        <Slider frame={{ maxWidth: "infinity" }} min={0} max={1}
          value={duration ? position / duration : 0}
          tint={ACCENT}
          onChanged={props.onSeek} />
        <Text font="caption" foregroundStyle="secondaryLabel">
          {formatTime(duration)}
        </Text>
      </HStack>
        : null}
    </VStack>
  </VStack>
}
