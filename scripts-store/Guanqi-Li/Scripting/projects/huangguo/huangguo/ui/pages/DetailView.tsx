// UI only: detail page rendering. Loading, episode selection,
// and the play flow live in app/use-detail-controller.
// Widths use portraitWidth (min screen side), never the live
// screen width: returning from a landscape fullscreen re-renders
// this page while still landscape, and live-width frames would
// stay landscape-wide after rotating back (v1.8.4 screenshot).

import {
  Button, HStack, Image, LazyHStack, LazyVGrid, ProgressView,
  Rectangle,
  ScrollView, Spacer, Text, VStack, ZStack,
} from "scripting"
import { ACCENT, GOLD, PAGE_BACKGROUND, PAGE_PADDING, Pill } from "../../design"
import type { Push } from "../../domain/navigation"
import type {
  DetailData, EpisodeItem, ImageLoader, VideoItem,
} from "../../domain/types"
import { RemoteImage } from "../../images"
import { portraitWidth } from "../../platform/runtime"
import { animate } from "../animation"
import { CardGrid } from "../components/Cards"
import { DetailTopBar } from "../components/DetailTopBar"
import { Pressable } from "../components/Pressable"

export type DetailViewProps = {
  initial: VideoItem
  detail: DetailData | null
  loading: boolean
  error: string
  selectedEpisode: string
  lastPlayed: string | null
  playError: string
  resolving: string | null
  introExpanded: boolean
  loader: ImageLoader
  pushPresented: boolean
  pushContent: unknown
  onPushPresentedChange: (presented: boolean) => void
  onPush: (push: Push) => void
  onExit: () => void
  onBack: () => void
  onRetry: () => void
  onPlay: (id: string, episode: EpisodeItem) => void
  onToggleIntro: () => void
}

export function DetailView(props: DetailViewProps) {
  const { initial, loader } = props
  const detail = props.detail
  const episodes = detail?.episodes || [{ no: 1, locked: false }]
  return <VStack spacing={0}
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    background={PAGE_BACKGROUND}
    tabBarVisibility="hidden"
    navigationTitle=""
    navigationBarTitleDisplayMode="inline"
    navigationBarVisibility="hidden"
    navigationDestination={{
      isPresented: props.pushPresented,
      onChanged: props.onPushPresentedChange,
      content: props.pushContent,
    }}>
    {/* 最底层背景：整张封面铺满宽度、整体模糊，四周尤其
        下方羽化到纯黑，底部大约到选集区域；页面布局不变。 */}
    <ZStack alignment="top"
        ignoresSafeArea={{ regions: "container", edges: "top" }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <ScrollView scrollIndicator="hidden">
      {/* 底图在滚动内容里，跟着页面一起滚，不固定。 */}
      <ZStack alignment="top"
          frame={{ maxWidth: "infinity", alignment: "top" }}>
      <ZStack alignment="top"
          frame={{ width: portraitWidth(), height: 800 }}
          mask={<Rectangle
            frame={{ width: portraitWidth(), height: 800 }}
            fill={{
              gradient: [
                { color: "rgba(255,255,255,1)", location: 0 },
                { color: "rgba(255,255,255,0.95)", location: 0.45 },
                { color: "rgba(255,255,255,0.62)", location: 0.72 },
                { color: "rgba(255,255,255,0.28)", location: 0.88 },
                { color: "rgba(255,255,255,0)", location: 1 },
              ],
              startPoint: { x: 0.5, y: 0 },
              endPoint: { x: 0.5, y: 1 },
            }} />}>
        <ZStack blur={30} opacity={0.9}>
          <RemoteImage url={detail?.cover || initial.cover}
            width={portraitWidth()} height={800} loader={loader} />
        </ZStack>
        <Rectangle frame={{ width: portraitWidth(), height: 800 }}
          fill={{
            gradient: [
              { color: "rgba(0,0,0,0.30)", location: 0 },
              { color: "rgba(0,0,0,0.52)", location: 0.55 },
              { color: "rgba(0,0,0,0.92)", location: 0.88 },
              { color: "rgba(0,0,0,1)", location: 1 },
            ],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }} />
      </ZStack>
      <VStack alignment="leading" spacing={20}
        padding={{ bottom: 40 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <VStack alignment="leading" spacing={16}
            padding={{ horizontal: 16, top: 124 }}
            frame={{
              maxWidth: "infinity", maxHeight: "infinity",
              alignment: "topLeading",
            }}>
            <HStack spacing={16} alignment="top"
              frame={{ maxWidth: "infinity", alignment: "topLeading" }}>
              <ZStack shadow={{ color: "rgba(0,0,0,0.65)", radius: 14, x: 0, y: 8 }}>
                <RemoteImage url={detail?.cover || initial.cover}
                  width={132} height={184} loader={loader} />
              </ZStack>
              <VStack alignment="leading" spacing={7}
                frame={{ maxWidth: "infinity", alignment: "topLeading" }}>
                <Text font="title2" fontWeight="bold" lineLimit={2}
                  foregroundStyle="white"
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                  multilineTextAlignment="leading">
                  {detail?.title || initial.title}
                </Text>
                {(detail?.score || initial.score)
                  ? <HStack spacing={6}>
                      <Text font="title3" fontWeight="bold"
                        foregroundStyle={GOLD}>
                        {(detail?.score || initial.score) + "分"}
                      </Text>
                      <Text font="caption" foregroundStyle={GOLD}>
                        ★★★★★
                      </Text>
                    </HStack>
                  : null}
                {(detail?.views || initial.views)
                  ? <Text font="footnote" foregroundStyle="secondaryLabel">
                      {(detail?.views || initial.views) + "人在看"}
                    </Text>
                  : null}
                {detail?.category
                  ? <Text font="footnote" foregroundStyle="#D8D8E0">
                      {detail.category}
                    </Text>
                  : null}
                <Text font="footnote" foregroundStyle="secondaryLabel">
                  {detail
                    ? "共" + detail.episodes.length + "集" +
                      (detail.status ? " · " + detail.status : "") +
                      (detail.date ? " · " + detail.date : "")
                    : initial.episode || ""}
                </Text>
                {detail?.intro
                  ? <ZStack alignment="bottomTrailing"
                      frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font="footnote" foregroundStyle="secondaryLabel"
                        lineLimit={props.introExpanded ? undefined : 3}
                        frame={{ maxWidth: "infinity", alignment: "leading" }}
                        multilineTextAlignment="leading">
                        {props.introExpanded || detail.intro.length <= 60
                          ? detail.intro
                          : detail.intro.slice(0, 50) + "…"}
                      </Text>
                      {detail.intro.length > 60
                        ? <Button buttonStyle="plain" action={() =>
                            animate(props.onToggleIntro)}>
                            <HStack spacing={2}
                              padding={{ leading: 6, trailing: 2, vertical: 1 }}>
                              <Text font="footnote" fontWeight="semibold"
                                foregroundStyle="white"
                                shadow={{ color: "rgba(0,0,0,0.9)", radius: 4 }}>
                                {props.introExpanded ? "收起" : "展开"}
                              </Text>
                              <Image
                                systemName={props.introExpanded
                                  ? "chevron.up" : "chevron.down"}
                                font="caption2" fontWeight="bold"
                                foregroundStyle="white" />
                            </HStack>
                          </Button>
                        : null}
                    </ZStack>
                  : null}
              </VStack>
            </HStack>
            {detail?.tags.length
              ? <ScrollView axes="horizontal" scrollIndicator="hidden"
                  frame={{ height: 38 }}>
                  <LazyHStack spacing={8}>
                    {detail.tags.map(tag =>
                      <Button key={tag.path} buttonStyle="plain"
                        action={() => props.onPush({
                          type: "list", title: tag.name, path: tag.path,
                          tagPath: true,
                        })}>
                        <Pill title={tag.name} />
                      </Button>)}
                  </LazyHStack>
                </ScrollView>
              : null}
            {(() => {
              const selected = episodes.find(
                episode => initial.id + ":" + episode.no === props.selectedEpisode,
              ) || episodes[0]
              return <Pressable
                action={() => props.onPlay(props.selectedEpisode, selected)}>
                <HStack spacing={8} alignment="center"
                  frame={{ width: portraitWidth() - 32, height: 52, alignment: "center" }}
                  background={ACCENT}
                  clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                  contentShape="rect"
                  opacity={props.resolving ? 0.6 : 1}>
                  <Image systemName="play.fill" font="headline"
                    foregroundStyle="white" />
                  <Text font="headline" fontWeight="bold"
                    foregroundStyle="white">
                    {props.resolving
                      ? "正在加载视频…"
                      : (props.lastPlayed === props.selectedEpisode
                        ? "继续播放第" : "播放第") + selected.no + "集"}
                  </Text>
                </HStack>
              </Pressable>
            })()}
            {props.playError
              ? <Text font="footnote" foregroundStyle="systemRed">
                  {props.playError}
                </Text>
              : null}
            {props.loading && !detail
              ? <HStack spacing={8}>
                  <ProgressView />
                  <Text font="footnote" foregroundStyle="secondaryLabel">
                    正在加载详情…
                  </Text>
                </HStack>
              : props.error && !detail
                ? <Button buttonStyle="plain" action={props.onRetry}>
                    <Text font="footnote" foregroundStyle="systemRed">
                      详情加载失败，点按重试
                    </Text>
                  </Button>
                : null}
          </VStack>

        <VStack alignment="leading" spacing={12}
          padding={{ horizontal: 16 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <HStack spacing={8}
            frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font="headline" foregroundStyle="white">选集</Text>
            <Spacer />
            <Text font="footnote" foregroundStyle="secondaryLabel">
              {"全" + episodes.length + "集"}
            </Text>
          </HStack>
          <LazyVGrid
            columns={[
              { size: { type: "flexible" }, spacing: 10 },
              { size: { type: "flexible" }, spacing: 10 },
              { size: { type: "flexible" }, spacing: 10 },
              { size: { type: "flexible" }, spacing: 10 },
            ]}
            spacing={10}>
            {episodes.map(episode => {
              const id = initial.id + ":" + episode.no
              const activeEpisode = props.selectedEpisode === id
              return <Pressable key={id}
                action={() => props.onPlay(id, episode)}>
                <HStack spacing={4} alignment="center"
                  frame={{ width: Math.floor((portraitWidth() - 32 - 30) / 4),
                    height: 48, alignment: "center" }}
                  background={activeEpisode ? ACCENT : "#1A1A21"}
                  clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
                  opacity={episode.locked ? 0.5 : 1}>
                  <Text font="headline" fontWeight="semibold" lineLimit={1}
                    foregroundStyle={activeEpisode ? "white" : "#E8E8EE"}>
                    {props.resolving === id ? "加载中…" : String(episode.no)}
                  </Text>
                  {episode.locked
                    ? <Image systemName="lock.fill" font="caption2"
                        foregroundStyle="secondaryLabel" />
                    : null}
                </HStack>
              </Pressable>
            })}
          </LazyVGrid>
        </VStack>

        {detail?.topics.length
          ? <VStack alignment="leading" spacing={10}
              padding={{ horizontal: 16 }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font="headline" foregroundStyle="white">推荐专题</Text>
              <ScrollView axes="horizontal" scrollIndicator="hidden"
                frame={{ height: 38 }}>
                <LazyHStack spacing={8}>
                  {detail.topics.map(topic =>
                    <Button key={topic.path} buttonStyle="plain"
                      action={() => props.onPush({
                        type: "topic", title: topic.name, path: topic.path,
                      })}>
                      <Pill title={topic.name} />
                    </Button>)}
                </LazyHStack>
              </ScrollView>
            </VStack>
          : null}

        {detail?.related.length
          ? <VStack alignment="leading" spacing={12}
              frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font="headline" padding={{ horizontal: PAGE_PADDING }}>
                猜你喜欢
              </Text>
              <CardGrid items={detail.related} loader={loader}
                onOpen={item => props.onPush({ type: "detail", item })} />
            </VStack>
          : null}
      </VStack>
      </ZStack>
    </ScrollView>
    <DetailTopBar onBack={props.onBack} onExit={props.onExit} />
    </ZStack>
  </VStack>
}
