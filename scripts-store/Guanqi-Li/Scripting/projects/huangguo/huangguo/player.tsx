// Legacy UI module (kept at its original path): fullscreen player
// view. Session state/logic lives in services/player-session.ts,
// presentation/orientation scheduling in app/player-actions.tsx,
// controls in ui/components/player/. This file only renders the
// session contract and forwards intent via callbacks.

import {
  AVPlayerView, Button, GeometryReader, HStack, Image, Menu,
  Spacer, Text, VStack, ZStack, useObservable,
} from "scripting"
import type { PlayerSessionContract } from "./domain/player"
import { CenterOverlay } from "./ui/components/player/CenterOverlay"
import { EpisodeSheet } from "./ui/components/player/EpisodeSheet"
import { GestureLayer } from "./ui/components/player/GestureLayer"
import {
  CenterIconButton, PlayerIconButton,
} from "./ui/components/player/PlayerButtons"
import { ProgressRow } from "./ui/components/player/ProgressRow"
import { useSession } from "./ui/components/player/use-session"

export function FullscreenPlayerView({ session, onDismiss, onAirPlay }: {
  session: PlayerSessionContract
  onDismiss: () => void
  onAirPlay: () => void
}) {
  useSession(session)
  const pipStatus = useObservable()
  const sheetPresented = useObservable(false)
  const episode = session.currentEpisode

  // 全屏方向按视频本身：拉流/就绪时已从本地读好尺寸并缓存，进全屏
  // 直接用；竖视频竖屏、横视频横屏。极端情况下还没拿到就先不锁
  // （横竖都行），尺寸一到立刻转过来，哪怕已在全屏里。切集同理。
  // 退出先强制竖屏把详情页转回来，再延迟恢复用户配置。
  const orientationPortrait = session.orientationPortrait
  // 系统给的安全区都不同，读出来加小边距即可。GeometryReader 在
  // ignoresSafeArea 的 ZStack 外层读，拿到的是真实安全区。
  // 横屏取 max(原间距, 安全区+边距)，避开左右刘海/Home 条且观感接近原样；
  // 拿不到安全区时回退基础边距。
  return <GeometryReader>{(proxy: any) => {
    const insets = proxy?.safeAreaInsets
    const hasInsets = !!insets
      && [insets.top, insets.bottom, insets.leading, insets.trailing]
        .every(value => typeof value === "number" && isFinite(value))
    const margin = 8
    const topPadding = hasInsets
      ? (orientationPortrait
        ? insets.top + margin
        : Math.max(14, insets.top + margin))
      : 14
    const bottomPadding = hasInsets
      ? (orientationPortrait
        ? insets.bottom + margin
        : Math.max(14, insets.bottom + margin))
      : 14
    const topLeading = hasInsets
      ? Math.max(16, insets.leading + margin) : 16
    const topTrailing = hasInsets
      ? Math.max(16, insets.trailing + margin) : 16
    const bottomLeading = hasInsets
      ? Math.max(20, insets.leading + margin) : 20
    const bottomTrailing = hasInsets
      ? Math.max(20, insets.trailing + margin) : 20
    return <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background="black" ignoresSafeArea>
    {session.player
      ? <AVPlayerView player={session.player} pipStatus={pipStatus}
          renderingMode="layer" videoGravity="resizeAspect"
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }} />
      : null}
    <GestureLayer session={session} fullscreen />
    <CenterOverlay session={session} fullscreen onPlay={() => session.refetch()} />
    {session.speed2
      ? <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}
          padding={{ top: topPadding + 40 }}>
          <Text font="subheadline" foregroundStyle="white"
            padding={{ horizontal: 14, vertical: 7 }}
            background="rgba(0,0,0,0.55)" clipShape="capsule">2倍速</Text>
        </VStack>
      : null}
    {session.error
      ? <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}
          padding={{ top: topPadding + 40 }}>
          <Text font="subheadline" foregroundStyle="white"
            padding={{ horizontal: 14, vertical: 7 }}
            background="rgba(0,0,0,0.55)" clipShape="capsule">{session.error}</Text>
        </VStack>
      : null}
    {session.controls
      ? <VStack spacing={0}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <HStack spacing={4} padding={{ leading: topLeading, trailing: topTrailing, top: topPadding, bottom: 8 }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <PlayerIconButton icon="xmark" size={20} hitSize={64}
              action={onDismiss} />
            <Spacer />
            <VStack spacing={2} alignment="center">
              <Text font="headline" foregroundStyle="white" lineLimit={1}
                shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
                {session.title}
              </Text>
              {episode
                ? <Text font="caption" foregroundStyle="rgba(255,255,255,0.75)"
                    shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
                    {"第" + episode.no + "集"}
                  </Text>
                : null}
            </VStack>
            <Spacer />
            <Button buttonStyle="plain" action={() => session.refetch()}>
              <HStack spacing={4} padding={{ horizontal: 14, vertical: 8 }}
                  background="rgba(20,20,26,0.55)" clipShape="capsule"
                  contentShape="capsule">
                <Image systemName="arrow.counterclockwise" font={16}
                  foregroundStyle="white" />
                <Text font="subheadline" foregroundStyle="white">重新加载</Text>
              </HStack>
            </Button>
          </HStack>
          <Spacer />
          {session.phase === "ready"
            ? <HStack spacing={36}
                frame={{ maxWidth: "infinity", alignment: "center" }}>
                <CenterIconButton icon="gobackward.15" size={28}
                  diameter={64} action={() => session.seekBy(-15)} />
                <CenterIconButton
                  icon={session.playing ? "pause.fill" : "play.fill"}
                  size={40} diameter={80}
                  action={() => session.togglePlay()} />
                <CenterIconButton icon="goforward.15" size={28}
                  diameter={64} action={() => session.seekBy(15)} />
              </HStack>
            : null}
          <Spacer />
          <VStack spacing={14} padding={{ leading: bottomLeading, trailing: bottomTrailing, top: 8, bottom: bottomPadding }}>
            <ProgressRow session={session} showNext />
            <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
              <Button buttonStyle="plain"
                  action={() => {
                    if (session.episodes.length) {
                      session.setPanelOpen(true)
                      sheetPresented.setValue(true)
                    }
                  }}
                  sheet={{
                    isPresented: sheetPresented.value,
                    onChanged: (presented: boolean) => {
                      sheetPresented.setValue(presented)
                      if (!presented) {
                        session.setPanelOpen(false)
                        session.showControls()
                      }
                    },
                    content: <EpisodeSheet session={session}
                      onClose={() => sheetPresented.setValue(false)} />,
                  }}>
                <Text font="subheadline" foregroundStyle="white"
                  padding={{ horizontal: 16, vertical: 11 }}
                  frame={{ maxWidth: "infinity", alignment: "center" }}
                  background="rgba(20,20,26,0.55)" clipShape="capsule"
                  contentShape="capsule"
                  opacity={session.episodes.length ? 1 : 0.35}>选集</Text>
              </Button>
              <Menu label={
                <Text font="subheadline" foregroundStyle="white"
                  padding={{ horizontal: 16, vertical: 11 }}
                  frame={{ maxWidth: "infinity", alignment: "center" }}
                  background="rgba(20,20,26,0.55)" clipShape="capsule"
                  contentShape="capsule">
                  {`倍速 ${session.speed}x`}
                </Text>
              }>
                {[0.5, 1, 2, 3].map(value =>
                  <Button key={value} title={`${value} 倍速`}
                    systemImage={session.speed === value
                      ? "checkmark" : undefined}
                    action={() => session.setSpeed(value)} />)}
              </Menu>
              <Button buttonStyle="plain"
                  action={onAirPlay}>
                <HStack spacing={4} padding={{ horizontal: 16, vertical: 9 }}
                    background="rgba(20,20,26,0.55)" clipShape="capsule"
                    contentShape="capsule">
                  <Image systemName="airplayvideo" font={15}
                    foregroundStyle="white" />
                  <Text font="subheadline" foregroundStyle="white">投屏</Text>
                </HStack>
              </Button>
            </HStack>
          </VStack>
        </VStack>
      : null}
    </ZStack>
  }}</GeometryReader>
}

