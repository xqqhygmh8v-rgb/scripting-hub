// UI only: fullscreen episode picker sheet.

import {
  Button, HStack, Image, LazyVStack, ScrollView, Spacer, Text,
  VStack, useObservable,
} from "scripting"
import { ACCENT, PAGE_BACKGROUND } from "../../../design"
import type { PlayerSessionContract } from "../../../domain/player"
import { portraitWidth } from "../../../platform/runtime"
import { useSession } from "./use-session"

export function EpisodeSheet({ session, onClose }: {
  session: PlayerSessionContract; onClose: () => void
}) {
  useSession(session)
  const notice = useObservable("")
  const cellWidth = Math.floor((portraitWidth() - 32 - 24) / 4)
  return <VStack alignment="leading" spacing={12}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      padding={{ top: 20, leading: 16, trailing: 16, bottom: 24 }}
      background={PAGE_BACKGROUND}
      presentationDetents={["medium"]}
      presentationDragIndicator="visible"
      presentationBackground={PAGE_BACKGROUND}
      preferredColorScheme="dark">
    <HStack frame={{ maxWidth: "infinity" }}>
      <Text font="title3" fontWeight="bold">选集</Text>
      <Spacer />
      <Button title="关闭" action={onClose} />
    </HStack>
    {notice.value
      ? <Text font="footnote" foregroundStyle="systemRed">{notice.value}</Text>
      : null}
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <LazyVStack alignment="leading" spacing={8}>
        {Array.from(
          { length: Math.ceil(session.episodes.length / 4) },
          (_, row) =>
            <HStack key={row} spacing={8}>
              {session.episodes.slice(row * 4, row * 4 + 4).map(ep =>
                <Button key={ep.id} buttonStyle="plain" action={() => {
                  if (ep.locked) {
                    notice.setValue("第" + ep.no + "集已锁定")
                    return
                  }
                  onClose()
                  session.playEpisode(ep.id)
                }}>
                  <HStack spacing={3} alignment="center"
                    frame={{ width: cellWidth, height: 44, alignment: "center" }}
                    opacity={ep.locked ? 0.45 : 1}
                    background={ep.id === session.videoId
                      ? ACCENT : "tertiarySystemFill"}
                    clipShape={{ type: "rect", cornerRadius: 8 }}>
                    {ep.locked
                      ? <Image systemName="lock.fill" font="caption2"
                          foregroundStyle={ep.id === session.videoId
                            ? "white" : "secondaryLabel"} />
                      : null}
                    <Text font="subheadline"
                      foregroundStyle={ep.id === session.videoId
                        ? "white" : "label"}>
                      {`第${ep.no}集`}
                    </Text>
                  </HStack>
                </Button>)}
            </HStack>)}
      </LazyVStack>
    </ScrollView>
  </VStack>
}

