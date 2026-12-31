// UI only: center overlay (loading / failed / play / buffering).

import {
  Button, Image, ProgressView, Rectangle, Text, VStack, ZStack,
} from "scripting"
import { ACCENT } from "../../../design"
import type { PlayerSessionContract } from "../../../domain/player"

export function CenterOverlay({ session, onPlay, fullscreen }: {
  session: PlayerSessionContract; onPlay: () => void; fullscreen?: boolean
}) {
  if (session.phase === "loading") {
    return <VStack spacing={8}>
      <ProgressView progressViewStyle="circular" tint="white" />
      <Text font="footnote" foregroundStyle="white">正在加载视频…</Text>
    </VStack>
  }
  if (session.phase === "failed") {
    return <VStack spacing={10}>
      <Text foregroundStyle="white">{session.error || "视频加载失败"}</Text>
      <Button buttonStyle="plain" action={() => session.refetch()}>
        <Text font="footnote" foregroundStyle="white"
          padding={{ horizontal: 14, vertical: 7 }}
          background={ACCENT} clipShape="capsule">重新加载</Text>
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

/** 全屏选集：系统弹出层。之前的覆盖面板在竖屏点不出来，换机制，
 *  不再猜原因。点集数关掉弹出层并切集；锁定集只提示不关。 */
