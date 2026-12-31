// UI layer: series detail page rendering （选集切换只换流，
// 由容器里的 session 驱动）.

import {
  Button, HStack, LazyVStack, ProgressView, ScrollView, Text, VStack,
  ZStack,
} from "scripting"
import type { PlayerSessionContract } from "../../domain/player"
import type { Item, SeriesDetail } from "../../domain/types"
import { portraitWidth } from "../../platform/runtime"
import { GridRows } from "../components/Cards"
import { StateView } from "../components/StateView"
import { TagChips } from "../components/TagChips"
import { DetailPlayer } from "../components/player/DetailPlayer"
import { RefetchCapsule } from "../components/player/RefetchCapsule"
import { ACCENT, BG } from "../theme"

export function SeriesDetailView({ initial, data, loading, error, episodeId,
  session, onRetry, onTag, onOpen, onPlayEpisode, onFullscreen,
  pushPresented, onPushPresentedChange, pushContent }: {
  initial: Item
  data: SeriesDetail | null
  loading: boolean
  error: string
  episodeId: string
  session: PlayerSessionContract
  onRetry: () => void
  onTag: (tag: string) => void
  onOpen: (item: Item) => void
  onPlayEpisode: (id: string) => void
  onFullscreen: () => void
  pushPresented: boolean
  onPushPresentedChange: (presented: boolean) => void
  pushContent: unknown
}) {
  const currentNo = data?.episodes.find(ep => ep.id === episodeId)?.no
  return <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={BG} navigationContainerBackground={BG}
      tabBarVisibility="hidden"
      navigationTitle="剧集"
      navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: pushPresented,
        onChanged: onPushPresentedChange,
        content: pushContent,
      }}>
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <LazyVStack alignment="leading" spacing={14}
        padding={{ top: 12, leading: 12, trailing: 12, bottom: 40 }}>
        {episodeId
          ? <DetailPlayer session={session} videoId={episodeId}
              cover={data?.cover || initial.cover}
              onFullscreen={onFullscreen} />
          : <ZStack frame={{ width: portraitWidth() - 24, height: Math.round((portraitWidth() - 24) * 9 / 16) }}
              background={{ style: "black", shape: { type: "rect", cornerRadius: 10 } }}
              clipShape={{ type: "rect", cornerRadius: 10 }}>
              {loading
                ? <ProgressView progressViewStyle="circular" tint="white" />
                : <Text foregroundStyle="white">拉不到播放地址</Text>}
            </ZStack>}
        <HStack spacing={10} alignment="center"
            frame={{ maxWidth: "infinity" }}>
          <Text font="headline"
              frame={{ maxWidth: "infinity", alignment: "leading" }}>
            {(data?.title || initial.title) +
              (currentNo ? ` · 第${currentNo}集` : "")}
          </Text>
          <RefetchCapsule session={session} />
        </HStack>
        {data?.meta
          ? <Text font="caption" foregroundStyle="secondaryLabel">{data.meta}</Text>
          : initial.meta
            ? <Text font="caption" foregroundStyle="secondaryLabel">{initial.meta}</Text>
            : null}
        {data
          ? <TagChips tags={data.tags}
              onTag={onTag} />
          : null}
        {data?.description
          ? <VStack alignment="leading" spacing={6} padding={12}
              background="rgba(120,120,128,0.08)"
              clipShape={{ type: "rect", cornerRadius: 10 }}>
              <Text font="subheadline" foregroundStyle={ACCENT}>简介</Text>
              <Text font="footnote" foregroundStyle="secondaryLabel">
                {data.description}
              </Text>
            </VStack>
          : null}
        <StateView loading={loading} error={error} empty={!data}
          onRetry={onRetry} />
        {data?.episodes.length
          ? <VStack alignment="leading" spacing={10}>
              <Text font="headline">选集</Text>
              {Array.from({ length: Math.ceil(data.episodes.length / 4) }, (_, row) =>
                <HStack key={row} spacing={8}>
                  {data.episodes.slice(row * 4, row * 4 + 4).map(episode =>
                    <Button key={episode.id} buttonStyle="plain"
                      action={() => onPlayEpisode(episode.id)}>
                      <Text font="footnote"
                        foregroundStyle={episode.id === episodeId ? "white" : "primary"}
                        frame={{ width: (portraitWidth() - 24 - 24) / 4, height: 40 }}
                        background={episode.id === episodeId
                          ? ACCENT : "rgba(120,120,128,0.14)"}
                        clipShape={{ type: "rect", cornerRadius: 8 }}>
                        {`第${episode.no}集`}
                      </Text>
                    </Button>)}
                </HStack>)}
            </VStack>
          : null}
        {data?.similar.length
          ? <VStack alignment="leading" spacing={10}>
              <Text font="headline">你可能也喜欢</Text>
              <GridRows items={data.similar} cols={3}
                onOpen={onOpen} />
            </VStack>
          : null}
      </LazyVStack>
    </ScrollView>
  </VStack>
}
