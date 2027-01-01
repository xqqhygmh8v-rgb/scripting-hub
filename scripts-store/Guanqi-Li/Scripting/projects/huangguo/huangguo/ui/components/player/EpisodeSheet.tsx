// UI only: fullscreen episode picker sheet.

import {
  Button, HStack, Image, LazyVStack, ScrollView, Spacer, Text,
  VStack, useObservable,
} from "scripting"
import { ACCENT } from "../../../design"
import type { PlayerSessionContract } from "../../../domain/player"
import { portraitWidth } from "../../../platform/runtime"
import { useSession } from "./use-session"

export function EpisodeSheet({ session, onClose, side }: {
  session: PlayerSessionContract; onClose: () => void
  // side=true：横屏右侧滑出面板（宽 400、全高），不用底部 sheet，
  // 底部 sheet 在横屏会占满整屏。竖屏仍走 sheet 从下往上推。
  side?: boolean
}) {
  useSession(session)
  const notice = useObservable("")
  const cellWidth = side
    ? Math.floor((376 - 32 - 24) / 4)
    : Math.floor((portraitWidth() - 32 - 24) / 4)
  return <VStack alignment="leading" spacing={12}
      frame={side
        ? { width: 376, maxHeight: "infinity", alignment: "topLeading" }
        : { maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      padding={{ top: 20, leading: 16, trailing: 16, bottom: 24 }}
      // 横屏侧边面板背板用系统液态玻璃（和投屏系统菜单同款
      // 材质），不再叠半透明黑底。
      // 竖屏底部 sheet 与横屏右侧面板同步：背板都用液态玻璃。
      background={undefined}
      glassEffect={{ type: "rect", cornerRadius: 28 }}
      presentationDetents={side ? undefined : ["medium"]}
      presentationDragIndicator={side ? undefined : "visible"}
      presentationBackground={undefined}
      preferredColorScheme="dark">
    <HStack frame={{ maxWidth: "infinity" }}>
      <Text font="title3" fontWeight="bold">选集</Text>
      <Spacer />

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

