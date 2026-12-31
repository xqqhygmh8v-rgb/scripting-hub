// UI layer: fullscreen player view. Renders the shared AVPlayer
// surface plus hand-built controls; orientation locking follows the
// session's portrait flag, AirPlay presentation is an app callback.

import {
  AVPlayerView, Button, GeometryReader, HStack, Image, Menu,
  Navigation, Rectangle, Spacer, Text, VStack, ZStack,
  useEffect, useObservable, useState,
} from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"
import { runtime } from "../../../platform/runtime"
import { CenterOverlay } from "./CenterOverlay"
import { EpisodePanel } from "./EpisodePanel"
import { GestureLayer } from "./GestureLayer"
import { CenterIconButton, PlayerIconButton } from "./PlayerButtons"
import { ProgressRow } from "./ProgressRow"
import { useSession } from "./use-session"

export function FullscreenPlayer({ session, onPresentAirPlay }: {
  session: PlayerSessionContract
  onPresentAirPlay: () => void
}) {
  useSession(session)
  const pipStatus = useObservable()
  const dismiss = Navigation.useDismiss()
  const [panel, setPanel] = useState(false)
  const episode = session.currentEpisode

  // 全屏方向按视频本身：拉流/就绪时已从本地读好尺寸并缓存，进全屏
  // 直接用；竖视频竖屏、横视频横屏。极端情况下还没拿到就先不锁
  // （横竖都行），尺寸一到立刻转过来，哪怕已在全屏里。切集同理。
  // 退出先强制竖屏把详情页转回来，再延迟恢复用户配置。
  const orientationPortrait = session.orientationPortrait
  useEffect(() => {
    try {
      if (runtime.Device) {
        runtime.Device.supportedInterfaceOrientations =
          orientationPortrait === null
            ? ["allButUpsideDown"]
            : orientationPortrait
              ? ["portrait"]
              : ["landscapeLeft", "landscapeRight"]
      }
    } catch { /* ignore */ }
  }, [orientationPortrait])
  // 选集面板打开期间不自动隐藏控件（也不会被 3 秒计时关掉）。
  useEffect(() => {
    session.setPanelOpen(panel)
    return () => session.setPanelOpen(false)
  }, [panel])
  useEffect(() => {
    session.showControls()
    return () => {
      try {
        if (runtime.Device) {
          runtime.Device.supportedInterfaceOrientations = ["portrait"]
          const configured = runtime.Device.userConfiguredInterfaceOrientations
          setTimeout(() => {
            try {
              if (runtime.Device) {
                runtime.Device.supportedInterfaceOrientations = configured
              }
            } catch { /* ignore */ }
          }, 700)
        }
      } catch { /* ignore */ }
      session.setSpeed2(false)
    }
  }, [])

  // 上下栏间距按当前设备安全区自适应，不写死：灵动岛/刘海/无刘海/iPad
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
          <Text font="footnote" foregroundStyle="white"
            padding={{ horizontal: 12, vertical: 5 }}
            background="rgba(0,0,0,0.55)" clipShape="capsule">2倍速</Text>
        </VStack>
      : null}
    {session.error
      ? <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}
          padding={{ top: topPadding + 40 }}>
          <Text font="footnote" foregroundStyle="white"
            padding={{ horizontal: 12, vertical: 5 }}
            background="rgba(0,0,0,0.55)" clipShape="capsule">{session.error}</Text>
        </VStack>
      : null}
    {session.controls
      ? <VStack spacing={0}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <HStack spacing={4} padding={{ leading: topLeading, trailing: topTrailing, top: topPadding, bottom: 8 }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <PlayerIconButton icon="chevron.down" size={20} hitSize={64}
              action={() => dismiss()} />
            <Text font="subheadline" foregroundStyle="white" lineLimit={1}
              shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}>
              {session.title + (episode ? ` · 第${episode.no}集` : "")}
            </Text>
            <Spacer />
            <Button buttonStyle="plain" action={() => session.refetch()}>
              <HStack spacing={4} padding={{ horizontal: 10, vertical: 6 }}
                  background="rgba(0,0,0,0.35)" clipShape="capsule">
                <Image systemName="arrow.counterclockwise" font={14}
                  foregroundStyle="white" />
                <Text font="footnote" foregroundStyle="white">重新拉取</Text>
              </HStack>
            </Button>
          </HStack>
          <Spacer />
          <HStack spacing={36} frame={{ maxWidth: "infinity", alignment: "center" }}>
            <CenterIconButton icon="gobackward.15" size={28} diameter={64}
              action={() => session.seekBy(-15)} />
            <CenterIconButton
              icon={session.playing ? "pause.fill" : "play.fill"}
              size={34} diameter={76}
              action={() => session.togglePlay()} />
            <CenterIconButton icon="goforward.15" size={28} diameter={64}
              action={() => session.seekBy(15)} />
          </HStack>
          <Spacer />
          <VStack spacing={4} padding={{ leading: bottomLeading, trailing: bottomTrailing, top: 8, bottom: bottomPadding }}>
            <ProgressRow session={session} showNext />
            <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
              <Spacer />
              <Button buttonStyle="plain"
                  action={() => {
                    if (session.episodes.length) setPanel(!panel)
                  }}>
                <Text font="footnote" foregroundStyle="white"
                  padding={{ horizontal: 10, vertical: 6 }}
                  background="rgba(0,0,0,0.35)" clipShape="capsule"
                  opacity={session.episodes.length ? 1 : 0.35}>选集</Text>
              </Button>
              <Menu label={
                <Text font="footnote" foregroundStyle="white"
                  padding={{ horizontal: 10, vertical: 6 }}
                  background="rgba(0,0,0,0.35)" clipShape="capsule">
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
                  action={onPresentAirPlay}>
                <HStack spacing={4} padding={{ horizontal: 10, vertical: 6 }}
                    background="rgba(0,0,0,0.35)" clipShape="capsule"
                    contentShape="capsule">
                  <Image systemName="airplayvideo" font={13}
                    foregroundStyle="white" />
                  <Text font="footnote" foregroundStyle="white">投屏</Text>
                </HStack>
              </Button>
            </HStack>
          </VStack>
        </VStack>
      : null}
    {panel && session.episodes.length
      ? <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {/* 点空白处收起选集 */}
          <Rectangle fill="rgba(0,0,0,0.001)"
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            onTapGesture={() => setPanel(false)} />
          {orientationPortrait
            // 竖屏：选集从下往上推出，宽度铺满、约半屏高，
            // 不从右侧推（会把可看区域压得太小）。
            ? <VStack spacing={0}
                frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "bottom" }}>
                <Spacer />
                <EpisodePanel session={session} portrait
                  bottomInset={hasInsets ? insets.bottom : 0}
                  onClose={() => setPanel(false)} />
              </VStack>
            // 横屏：从右侧推出，只占小部分屏幕（li 认可，保持现状）。
            : <HStack spacing={0}
                frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "trailing" }}>
                <Spacer />
                <EpisodePanel session={session}
                  bottomInset={hasInsets ? insets.bottom : 0}
                  onClose={() => setPanel(false)} />
              </HStack>}
        </ZStack>
      : null}
    </ZStack>
  }}</GeometryReader>
}
