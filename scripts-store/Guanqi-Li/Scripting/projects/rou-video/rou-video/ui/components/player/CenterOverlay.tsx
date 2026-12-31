// UI layer: center overlay （加载 / 失败重试 / 播放按钮 / 缓冲）.

import {
  Button, Image, ProgressView, Rectangle, Text, VStack, ZStack,
} from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"
import { ACCENT } from "../../theme"

export function CenterOverlay({ session, onPlay, fullscreen }: {
  session: PlayerSessionContract; onPlay: () => void; fullscreen?: boolean
}) {
  if (session.phase === "loading") {
    return <VStack spacing={8}>
      <ProgressView progressViewStyle="circular" tint="white" />
      <Text font="footnote" foregroundStyle="white">正在拉取…</Text>
    </VStack>
  }
  if (session.phase === "failed") {
    return <VStack spacing={10}>
      <Text foregroundStyle="white">拉不到播放地址</Text>
      <Button buttonStyle="plain" action={() => session.refetch()}>
        <Text font="footnote" foregroundStyle="white"
          padding={{ horizontal: 14, vertical: 7 }}
          background={ACCENT} clipShape="capsule">重新拉取</Text>
      </Button>
    </VStack>
  }
  if (session.phase === "idle") {
    return <Button buttonStyle="plain" action={onPlay}>
      <ZStack frame={{ width: 64, height: 64 }}>
        <Rectangle fill="rgba(0,0,0,0.55)" clipShape="circle"
          frame={{ width: 64, height: 64 }} />
        <Image systemName="play.fill" font={28} foregroundStyle="white"
          offset={{ x: 2, y: 0 }} />
      </ZStack>
    </Button>
  }
  if (session.buffering && session.playing) {
    return <ProgressView progressViewStyle="circular" tint="white" />
  }
  // 全屏暂停时中间已有播放钮，不再叠一个。
  if (!fullscreen && !session.playing && session.controls) {
    return <Button buttonStyle="plain" action={() => session.togglePlay()}>
      <ZStack frame={{ width: 56, height: 56 }}>
        <Rectangle fill="rgba(0,0,0,0.45)" clipShape="circle"
          frame={{ width: 56, height: 56 }} />
        <Image systemName="play.fill" font={24} foregroundStyle="white"
          offset={{ x: 2, y: 0 }} />
      </ZStack>
    </Button>
  }
  return null
}
