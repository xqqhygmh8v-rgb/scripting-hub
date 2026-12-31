// UI layer: 重新拉取 capsule button on detail title rows.

import { Button, HStack, Image, Text } from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"
import { ACCENT } from "../../theme"

/** 详情页标题行最右边的重新拉取胶囊按钮（视频/剧集详情共用）。 */
export function RefetchCapsule({ session }: { session: PlayerSessionContract }) {
  return <Button buttonStyle="plain" action={() => session.refetch()}>
    <HStack spacing={4} padding={{ horizontal: 12, vertical: 6 }}
        background="rgba(225,29,72,0.10)" clipShape="capsule"
        contentShape="capsule">
      <Image systemName="arrow.counterclockwise" font={12}
        foregroundStyle={ACCENT} />
      <Text font="footnote" foregroundStyle={ACCENT}>重新拉取</Text>
    </HStack>
  </Button>
}
