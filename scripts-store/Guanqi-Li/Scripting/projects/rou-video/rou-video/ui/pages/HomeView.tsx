// UI layer: home page rendering （板块 + 大家正在看轮播）.

import {
  Button, HStack, LazyVStack, ScrollView, Spacer, Text, VStack,
} from "scripting"
import { fullRows } from "../../domain/format"
import type { HomeData, HomeSection, Item } from "../../domain/types"
import { GridRows } from "../components/Cards"
import { StateView } from "../components/StateView"
import { WatchingCarousel } from "../components/WatchingCarousel"

export function HomeView({ home, loading, error, onRetry, onOpen, onMore,
  pushPresented, onPushPresentedChange, pushContent }: {
  home: HomeData | null
  loading: boolean
  error: string
  onRetry: () => void
  onOpen: (item: Item) => void
  onMore: (section: HomeSection) => void
  pushPresented: boolean
  onPushPresentedChange: (presented: boolean) => void
  pushContent: unknown
}) {
  return <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      navigationDestination={{
        isPresented: pushPresented,
        onChanged: onPushPresentedChange,
        content: pushContent,
      }}>
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <LazyVStack alignment="leading" spacing={18}
        padding={{ top: 12, bottom: 40 }}>
        <StateView loading={loading} error={error} empty={!home}
          onRetry={onRetry} />
        {home?.watching.length
          ? <WatchingCarousel items={home.watching}
              onOpen={onOpen} />
          : null}
        {home?.sections.map(section =>
          <VStack key={section.title} alignment="leading" spacing={10}
              padding={{ horizontal: 12 }}>
            <HStack>
              <Text font="headline">{section.title}</Text>
              <Spacer />
              {section.morePath
                ? <Button buttonStyle="plain" action={() => onMore(section)}>
                    <Text font="footnote" foregroundStyle="secondaryLabel">更多 →</Text>
                  </Button>
                : null}
            </HStack>
            <GridRows
              items={fullRows(section.items,
                section.items[0]?.kind === "series" ? 3 : 2)}
              cols={section.items[0]?.kind === "series" ? 3 : 2}
              onOpen={onOpen} />
          </VStack>)}
      </LazyVStack>
    </ScrollView>
  </VStack>
}
