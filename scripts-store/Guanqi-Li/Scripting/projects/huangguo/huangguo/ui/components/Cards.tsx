// UI only: video/topic cards and grids. Covers go through the
// injected ImageLoader contract; queueing/caching stay in services.

import {
  Button, HStack, Image, LazyVStack, Spacer, Text, VStack, ZStack,
} from "scripting"
import { ACCENT, GOLD, PAGE_PADDING } from "../../design"
import type {
  ImageLoader, RankItem, TopicItem, VideoItem,
} from "../../domain/types"
import { RemoteImage } from "../../images"
import { cardWidth, topicWidth } from "../layout"
import { Pressable } from "./Pressable"

export function VideoCard({ item, onOpen, loader }: {
  item: VideoItem
  onOpen: (item: VideoItem) => void
  loader: ImageLoader
}) {
  const width = cardWidth()
  const height = Math.round(width * 4 / 3)
  return <Pressable action={() => onOpen(item)}>
    <VStack alignment="leading" spacing={5} frame={{ width }}>
      <ZStack frame={{ width, height }}>
        <RemoteImage url={item.cover} width={width} height={height} loader={loader} />
        {item.score
          ? <Text font={10} fontWeight="bold" foregroundStyle={GOLD}
              padding={{ horizontal: 5, vertical: 2 }}
              background="rgba(0,0,0,0.6)" clipShape="capsule"
              frame={{ maxWidth: "infinity", maxHeight: "infinity",
                alignment: "topLeading" }}
              offset={{ x: 5, y: 5 }}>{item.score}</Text>
          : null}
        {item.episode
          ? <Text font={10} foregroundStyle="white"
              padding={{ horizontal: 5, vertical: 2 }}
              background="rgba(0,0,0,0.55)" clipShape="capsule"
              frame={{ maxWidth: "infinity", maxHeight: "infinity",
                alignment: "bottomLeading" }}
              offset={{ x: 5, y: -5 }}>{item.episode}</Text>
          : null}
      </ZStack>
      <Text font="caption" fontWeight="semibold" lineLimit={2}
        frame={{ width, minHeight: 32, alignment: "topLeading" }}
        multilineTextAlignment="leading">{item.title}</Text>
      {item.tags.length
        ? <Text font={10} foregroundStyle={ACCENT} lineLimit={1}
            frame={{ width, alignment: "leading" }}>
            {item.tags.slice(0, 3).join(" · ")}
          </Text>
        : null}
    </VStack>
  </Pressable>
}

export function CardGrid({ items, onOpen, loader }: {
  items: VideoItem[]
  onOpen: (item: VideoItem) => void
  loader: ImageLoader
}) {
  const rows: VideoItem[][] = []
  for (let i = 0; i < items.length; i += 3) rows.push(items.slice(i, i + 3))
  return <LazyVStack alignment="leading" spacing={18}
    padding={{ horizontal: PAGE_PADDING }}>
    {rows.map((row, rowIndex) =>
      <HStack key={rowIndex} spacing={10} alignment="top">
        {row.map(item =>
          <VideoCard key={item.id} item={item} onOpen={onOpen} loader={loader} />)}
      </HStack>)}
  </LazyVStack>
}

export function TopicCard({ item, onOpen, loader }: {
  item: TopicItem
  onOpen: (item: TopicItem) => void
  loader: ImageLoader
}) {
  const width = topicWidth()
  const height = Math.round(width * 0.6)
  return <Pressable action={() => onOpen(item)}>
    <VStack alignment="leading" spacing={5} frame={{ width }}>
      <RemoteImage url={item.cover} width={width} height={height} loader={loader} />
      <Text font="subheadline" fontWeight="semibold" lineLimit={2}
        frame={{ width, minHeight: 40, alignment: "topLeading" }}
        multilineTextAlignment="leading">{item.title}</Text>
      {item.meta
        ? <Text font="caption2" foregroundStyle={ACCENT} lineLimit={1}
            frame={{ width, alignment: "leading" }}>{item.meta}</Text>
        : null}
      {item.desc
        ? <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={2}
            frame={{ width, alignment: "leading" }}
            multilineTextAlignment="leading">{item.desc}</Text>
        : null}
    </VStack>
  </Pressable>
}

export function TopicGrid({ items, onOpen, loader }: {
  items: TopicItem[]
  onOpen: (item: TopicItem) => void
  loader: ImageLoader
}) {
  const rows: TopicItem[][] = []
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2))
  return <LazyVStack alignment="leading" spacing={18}
    padding={{ horizontal: PAGE_PADDING }}>
    {rows.map((row, rowIndex) =>
      <HStack key={rowIndex} spacing={10} alignment="top">
        {row.map(item =>
          <TopicCard key={item.path} item={item} onOpen={onOpen} loader={loader} />)}
      </HStack>)}
  </LazyVStack>
}


export function RankRow({ item, onOpen, loader }: {
  item: RankItem
  onOpen: (item: VideoItem) => void
  loader: ImageLoader
}) {
  const meta = [item.episode, item.score, item.views ? "热度 " + item.views : ""]
    .filter(Boolean).join(" · ")
  return <Pressable action={() => onOpen(item)}>
    <HStack spacing={12} alignment="center"
      padding={{ horizontal: PAGE_PADDING, vertical: 8 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font="title3" fontWeight="bold"
        foregroundStyle={item.rank <= 3 ? ACCENT : "secondaryLabel"}
        frame={{ width: 34, alignment: "center" }}>{String(item.rank)}</Text>
      <RemoteImage url={item.cover} width={66} height={88} loader={loader} />
      <VStack alignment="leading" spacing={5}
        frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font="subheadline" fontWeight="semibold" lineLimit={2}
          multilineTextAlignment="leading">{item.title}</Text>
        {meta
          ? <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>
              {meta}
            </Text>
          : null}
        {item.tags.length
          ? <Text font="caption2" foregroundStyle={ACCENT} lineLimit={1}>
              {item.tags.slice(0, 4).join(" · ")}
            </Text>
          : null}
      </VStack>
    </HStack>
  </Pressable>
}


export function HomeSection({ title, items, onMore, onOpen, loader }: {
  title: string
  items: VideoItem[]
  onMore: () => void
  onOpen: (item: VideoItem) => void
  loader: ImageLoader
}) {
  if (!items.length) return null
  return <VStack alignment="leading" spacing={12}
    frame={{ maxWidth: "infinity", alignment: "leading" }}>
    <HStack spacing={8} padding={{ horizontal: PAGE_PADDING }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font="title3" fontWeight="bold">{title}</Text>
      <Spacer />
      <Button buttonStyle="plain" action={onMore}>
        <HStack spacing={2} padding={{ horizontal: 10, vertical: 5 }}
          background="tertiarySystemFill" clipShape="capsule">
          <Text font="caption" foregroundStyle="secondaryLabel">更多</Text>
          <Image systemName="chevron.right" font="caption2"
            foregroundStyle="secondaryLabel" />
        </HStack>
      </Button>
    </HStack>
    <CardGrid items={items} onOpen={onOpen} loader={loader} />
  </VStack>
}

