// UI layer: fullscreen episode picker panel.

import {
  Button, HStack, LazyVStack, ScrollView, Spacer, Text, VStack,
} from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"
import { portraitWidth, runtime } from "../../../platform/runtime"
import { ACCENT } from "../../theme"
import { PlayerIconButton } from "./PlayerButtons"

/** 全屏选集面板：横屏右侧窄栏，竖屏底部半屏。点集数切集关闭，
 *  当前集高亮；关闭靠点空白处或右上角叉（遮罩在调用处）。 */
export function EpisodePanel({ session, portrait, bottomInset = 0, onClose }: {
  session: PlayerSessionContract; portrait?: boolean; bottomInset?: number
  onClose: () => void
}) {
  const screen = runtime.Device?.screen
  const longEdge = screen ? Math.max(screen.width, screen.height) : 844
  const cellWidth = portrait
    ? Math.floor((portraitWidth() - 32 - 24) / 4)
    : 66
  return <VStack alignment="leading" spacing={10}
      frame={portrait
        ? { maxWidth: "infinity", height: Math.round(longEdge * 0.52) }
        : { width: 330, maxHeight: "infinity" }}
      padding={{ top: 18, leading: 16, trailing: 16, bottom: Math.max(portrait ? 30 : 18, bottomInset + 12) }}
      background="rgba(18,18,20,0.94)">
    <HStack frame={{ maxWidth: "infinity" }}>
      <Text font="headline" foregroundStyle="white">选集</Text>
      <Spacer />
      <PlayerIconButton icon="xmark" size={16} action={onClose} />
    </HStack>
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <LazyVStack alignment="leading" spacing={8}>
        {Array.from(
          { length: Math.ceil(session.episodes.length / 4) },
          (_, row) =>
            <HStack key={row} spacing={8}>
              {session.episodes.slice(row * 4, row * 4 + 4).map(ep =>
                <Button key={ep.id} buttonStyle="plain" action={() => {
                  onClose()
                  session.playEpisode(ep.id)
                }}>
                  <Text font="footnote"
                    foregroundStyle={ep.id === session.videoId
                      ? "white" : "rgba(255,255,255,0.85)"}
                    frame={{ width: cellWidth, height: 40 }}
                    background={ep.id === session.videoId
                      ? ACCENT : "rgba(255,255,255,0.14)"}
                    clipShape={{ type: "rect", cornerRadius: 8 }}>
                    {`第${ep.no}集`}
                  </Text>
                </Button>)}
            </HStack>)}
      </LazyVStack>
    </ScrollView>
  </VStack>
}
