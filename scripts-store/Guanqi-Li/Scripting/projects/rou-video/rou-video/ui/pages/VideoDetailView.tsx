// UI layer: video detail page rendering. Data, session and push
// state are provided by app/containers/DetailPages.tsx.

import {
  HStack, LazyVStack, ScrollView, Spacer, Text, VStack, ZStack,
} from "scripting"
import type { PlayerSessionContract } from "../../domain/player"
import type { Item, VideoDetail } from "../../domain/types"
import { GridRows } from "../components/Cards"
import { Pressable } from "../components/Pressable"
import { RemoteImage } from "../components/RemoteImage"
import { StateView } from "../components/StateView"
import { TagChips } from "../components/TagChips"
import { DetailPlayer } from "../components/player/DetailPlayer"
import { RefetchCapsule } from "../components/player/RefetchCapsule"
import { ACCENT, BG } from "../theme"

export function VideoDetailView({ initial, data, loading, error, session,
  onRetry, onTag, onOpen, onFullscreen,
  pushPresented, onPushPresentedChange, pushContent }: {
  initial: Item
  data: VideoDetail | null
  loading: boolean
  error: string
  session: PlayerSessionContract
  onRetry: () => void
  onTag: (tag: string) => void
  onOpen: (item: Item) => void
  onFullscreen: () => void
  pushPresented: boolean
  onPushPresentedChange: (presented: boolean) => void
  pushContent: unknown
}) {
  return <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={BG} navigationContainerBackground={BG}
      tabBarVisibility="hidden"
      navigationTitle="视频"
      navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: pushPresented,
        onChanged: onPushPresentedChange,
        content: pushContent,
      }}>
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <LazyVStack alignment="leading" spacing={14}
        padding={{ top: 12, leading: 12, trailing: 12, bottom: 40 }}>
        <DetailPlayer session={session} videoId={initial.id}
          cover={initial.cover} coverHint onFullscreen={onFullscreen} />
        <HStack spacing={10} alignment="center"
            frame={{ maxWidth: "infinity" }}>
          <Text font="headline"
            frame={{ maxWidth: "infinity", alignment: "leading" }}>
            {data?.title || initial.title}
          </Text>
          <RefetchCapsule session={session} />
        </HStack>
        {data?.meta
          ? <Text font="caption" foregroundStyle="secondaryLabel">{data.meta}</Text>
          : null}
        {data
          ? <TagChips tags={data.tags}
              onTag={onTag} />
          : null}
        {data?.description
          ? <VStack alignment="leading" spacing={6} padding={12}
              background="rgba(120,120,128,0.08)"
              clipShape={{ type: "rect", cornerRadius: 10 }}>
              <Text font="subheadline" foregroundStyle={ACCENT}>影片简介</Text>
              <Text font="footnote" foregroundStyle="secondaryLabel">
                {data.description}
              </Text>
            </VStack>
          : null}
        <StateView loading={loading} error={error} empty={!data}
          onRetry={onRetry} />
        {data?.related.length
          ? <VStack alignment="leading" spacing={10}>
              <Text font="headline">相关视频</Text>
              {data.related.map(item =>
                <Pressable key={item.id}
                  action={() => onOpen(item)}>
                  <HStack spacing={12} alignment="center"
                    frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <ZStack alignment="bottomTrailing"
                      frame={{ width: 132, height: 74 }}>
                      <RemoteImage url={item.cover} width={132} height={74} />
                    </ZStack>
                    <VStack alignment="leading" spacing={4}>
                      <Text font="footnote" lineLimit={2}>{item.title}</Text>
                      <Text font={11} foregroundStyle="secondaryLabel">
                        {[item.duration, item.meta].filter(Boolean).join(" · ")}
                      </Text>
                    </VStack>
                    <Spacer />
                  </HStack>
                </Pressable>)}
            </VStack>
          : null}
        {data?.watching.length
          ? <VStack alignment="leading" spacing={10}>
              <Text font="headline">大家正在看</Text>
              <GridRows items={data.watching} cols={2}
                onOpen={onOpen} />
            </VStack>
          : null}
        {data?.chase.length
          ? <VStack alignment="leading" spacing={10}>
              <Text font="headline">猜你想追</Text>
              <GridRows items={data.chase} cols={3}
                onOpen={onOpen} />
            </VStack>
          : null}
      </LazyVStack>
    </ScrollView>
  </VStack>
}
