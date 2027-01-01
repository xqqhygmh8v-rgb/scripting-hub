// Legacy UI module (kept at its original path): fullscreen player
// view. Session state/logic lives in services/player-session.ts,
// presentation/orientation scheduling in app/player-actions.tsx,
// controls in ui/components/player/. This file only renders the
// session contract and forwards intent via callbacks.

import {
  AVPlayerView, Button, GeometryReader, HStack, Image, Menu,
  Rectangle, Spacer, Text, VStack, ZStack, useObservable,
} from "scripting"
import type { PlayerSessionContract } from "./domain/player"
import { AirPlayPanel } from "./ui/components/player/AirPlayPanel"
import { CenterOverlay } from "./ui/components/player/CenterOverlay"
import { EpisodeSheet } from "./ui/components/player/EpisodeSheet"
import { GestureLayer } from "./ui/components/player/GestureLayer"
import { CenterIconButton } from "./ui/components/player/PlayerButtons"
import { ProgressRow } from "./ui/components/player/ProgressRow"
import { animate } from "./ui/animation"
import { Pressable } from "./ui/components/Pressable"
import { useSession } from "./ui/components/player/use-session"

export function FullscreenPlayerView({ session, onDismiss }: {
  session: PlayerSessionContract
  onDismiss: () => void
}) {
  useSession(session)
  const pipStatus = useObservable()
  const sheetPresented = useObservable(false)
  const panelPresented = useObservable(false)
  const airplaySheet = useObservable(false)
  const airplayPanel = useObservable(false)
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
          {/* 顶部栏照禁漫天堂的玻璃顶栏：黑色渐变淡出打底，
              关闭/标题/重新加载都是液态玻璃胶囊。 */}
          <ZStack alignment="top"
              frame={{ maxWidth: "infinity" }}>
            <Rectangle frame={{ maxWidth: "infinity", height: topPadding + 60 }}
              fill={{
                gradient: [
                  { color: "rgba(0,0,0,0.58)", location: 0 },
                  { color: "rgba(0,0,0,0.50)", location: 0.3 },
                  { color: "rgba(0,0,0,0.38)", location: 0.52 },
                  { color: "rgba(0,0,0,0.24)", location: 0.7 },
                  { color: "rgba(0,0,0,0.11)", location: 0.85 },
                  { color: "rgba(0,0,0,0.03)", location: 0.95 },
                  { color: "rgba(0,0,0,0)", location: 1 },
                ],
                startPoint: { x: 0.5, y: 0 },
                endPoint: { x: 0.5, y: 1 },
              }} />
            <HStack spacing={4} padding={{ leading: topLeading, trailing: topTrailing, top: topPadding, bottom: 8 }}
                frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Button buttonStyle="plain" action={onDismiss}>
                <Image systemName="xmark" font={17} foregroundStyle="white"
                  frame={{ width: 44, height: 44 }}
                  glassEffect={{ type: "rect", cornerRadius: 22 }}
                  contentShape="circle" />
              </Button>
              <Spacer />
              <VStack spacing={2} alignment="center"
                  padding={{ horizontal: 18, vertical: 7 }}
                  glassEffect>
                <Text font="headline" foregroundStyle="white" lineLimit={1}>
                  {session.title}
                </Text>
                {episode
                  ? <Text font="caption" foregroundStyle="rgba(255,255,255,0.75)">
                      {"第" + episode.no + "集"}
                    </Text>
                  : null}
              </VStack>
              <Spacer />
              <Button buttonStyle="plain" action={() => session.refetch()}>
                <HStack spacing={4} padding={{ horizontal: 14, vertical: 11 }}
                    glassEffect
                    contentShape="capsule">
                  <Image systemName="arrow.counterclockwise" font={16}
                    foregroundStyle="white" />
                  <Text font="subheadline" foregroundStyle="white">重新加载</Text>
                </HStack>
              </Button>
            </HStack>
          </ZStack>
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
            <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
              <Pressable cornerRadius={999}
                  frame={{ maxWidth: "infinity" }}
                  action={() => {
                    if (!session.episodes.length) return
                    session.setPanelOpen(true)
                    // 竖屏底部 sheet 从下往上推；横屏改右侧面板
                    // 从右往左推，底部 sheet 在横屏会占满整屏。
                    if (orientationPortrait === false) {
                      animate(() => panelPresented.setValue(true))
                    } else {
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
                  background="rgba(255,255,255,0.16)" clipShape="capsule"
                  contentShape="capsule"
                  opacity={session.episodes.length ? 1 : 0.35}>选集</Text>
              </Pressable>
              {/* 倍速用苹果原生 Menu 小窗（用户选择）。Menu 没有
                  打开/关闭回调：点按钮时暂停自动收回，选完恢复
                  3 秒收；没选就关掉时脚本收不到通知，面板会
                  留着，点一下视频恢复。 */}
              <Menu frame={{ maxWidth: "infinity" }} label={
                <Text font="subheadline" foregroundStyle="white"
                  padding={{ horizontal: 16, vertical: 11 }}
                  frame={{ maxWidth: "infinity", alignment: "center" }}
                  background="rgba(255,255,255,0.16)" clipShape="capsule"
                  contentShape="capsule"
                  onTapGesture={() => session.setPanelOpen(true)}>
                  {`倍速 ${session.speed}x`}
                </Text>}>
                {[0.5, 1, 2, 3].map(value =>
                  <Button key={value} title={value + " 倍速"}
                    action={() => {
                      session.setSpeed(value)
                      session.setPanelOpen(false)
                      session.showControls()
                    }} />)}
              </Menu>
              {/* 投屏入口是自己的面板：竖屏底部 sheet 从下往上推，
                  横屏右侧半框从右往左推；面板里嵌系统 AirPlay
                  按钮点开设备菜单。系统菜单本身改不了位置。 */}
              <Pressable cornerRadius={999}
                  frame={{ maxWidth: "infinity" }}
                  action={() => {
                    session.setPanelOpen(true)
                    if (orientationPortrait === false) {
                      animate(() => airplayPanel.setValue(true))
                    } else {
                      airplaySheet.setValue(true)
                    }
                  }}
                  sheet={{
                    isPresented: airplaySheet.value,
                    onChanged: (presented: boolean) => {
                      airplaySheet.setValue(presented)
                      if (!presented) {
                        session.setPanelOpen(false)
                        session.showControls()
                      }
                    },
                    content: <AirPlayPanel />,
                  }}>
                <HStack spacing={4} padding={{ horizontal: 16, vertical: 11 }}
                    frame={{ maxWidth: "infinity", alignment: "center" }}
                    background="rgba(255,255,255,0.16)" clipShape="capsule"
                    contentShape="capsule">
                  <Image systemName="airplayvideo" font={15}
                    foregroundStyle="white" />
                  <Text font="subheadline" foregroundStyle="white">投屏</Text>
                </HStack>
              </Pressable>
            </HStack>
            <ProgressRow session={session} showNext />
          </VStack>
        </VStack>
      : null}
    {orientationPortrait === false
      ? <HStack spacing={0}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {/* 点面板外的视频区域自动缩回，不必点关闭按钮。 */}
          <ZStack
              frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
              background={panelPresented.value || airplayPanel.value
                ? "rgba(0,0,0,0.35)" : "rgba(0,0,0,0)"}
              contentShape="rect"
              allowsHitTesting={panelPresented.value || airplayPanel.value}
              onTapGesture={() => {
                animate(() => {
                  panelPresented.setValue(false)
                  airplayPanel.setValue(false)
                })
                session.setPanelOpen(false)
                session.showControls()
              }} />
          <VStack spacing={0}
              padding={{ top: 12, bottom: 12, trailing: 12 }}
              frame={{ width: 400, maxHeight: "infinity" }}
              offset={{
                // 关时推到 440：400 时液态玻璃边缘在右屏边露一条。
                x: panelPresented.value || airplayPanel.value ? 0 : 440,
                y: 0,
              }}>
            {airplayPanel.value
              ? <AirPlayPanel side />
              : <EpisodeSheet session={session} side
                  onClose={() => {
                    animate(() => panelPresented.setValue(false))
                    session.setPanelOpen(false)
                    session.showControls()
                  }} />}
          </VStack>
        </HStack>
      : null}
    </ZStack>
  }}</GeometryReader>
}

