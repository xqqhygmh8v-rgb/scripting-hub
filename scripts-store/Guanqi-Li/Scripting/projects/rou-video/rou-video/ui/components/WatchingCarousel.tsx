// UI layer: home "大家正在看" paging carousel with indicator dots.

import {
  HStack, LazyHStack, Rectangle, ScrollView, Text, VStack, ZStack,
  useState,
} from "scripting"
import type { Item } from "../../domain/types"
import { screenWidth } from "../../platform/runtime"
import { easeOut } from "../animation"
import { ACCENT } from "../theme"
import { Pressable } from "./Pressable"
import { RemoteImage } from "./RemoteImage"

export function WatchingCarousel({ items, onOpen }: {
  items: Item[]; onOpen: (item: Item) => void
}) {
  const count = items.length
  // 不循环（用户明确不要）：真实卡数左右 paging 滑动，到头停住。
  // 指示点跟踪换文档 demo 的确切形式：useState<string|null> +
  // scrollPosition={{value,onChanged,anchor:"leading"}}，卡 key 用字符串
  // card-${index}（v1.3.0 的 Observable<number>+key={index} 真机仍不跟随）。
  // 再加 onScrollTargetVisibilityChange 第二路跟踪（文档说可共存），
  // 任一路更新当前索引；索引钳制，任何情况指示点不全空白。
  const [visibleId, setVisibleId] = useState<string | null>("card-0")
  const [realIndex, setRealIndex] = useState(0)
  const width = screenWidth() - 24
  const height = Math.round(width * 9 / 16)
  function trackId(id: string | number | null) {
    if (typeof id !== "string") return
    const match = /^card-(\d+)$/.exec(id)
    if (!match || count <= 0) return
    const next = Math.min(Math.max(Number(match[1]), 0), count - 1)
    setRealIndex(next)
  }
  const dotIndex = count > 0
    ? Math.min(Math.max(realIndex, 0), count - 1)
    : 0

  return <VStack alignment="leading" spacing={10}>
    <Text font="headline" padding={{ horizontal: 12 }}>大家正在看</Text>
    <ScrollView axes="horizontal" scrollIndicator="never"
        scrollTargetBehavior="paging"
        scrollPosition={{
          value: visibleId,
          onChanged: (id: string | number | null) => {
            setVisibleId(typeof id === "string" ? id : null)
            trackId(id)
          },
          anchor: "leading",
        }}
        onScrollTargetVisibilityChange={{
          idType: "string",
          threshold: 0.5,
          onChanged: (ids: string[] | number[]) => {
            if (ids.length) trackId(ids[0])
          },
        }}>
      <LazyHStack spacing={0} scrollTargetLayout>
        {items.map((item, index) =>
          <VStack key={`card-${index}`} alignment="center" spacing={0}
              frame={{ width: screenWidth() }}>
            <Pressable action={() => onOpen(item)}>
              <VStack alignment="leading" spacing={6} frame={{ width }}>
                <ZStack alignment="topLeading" frame={{ width, height }}>
                  <RemoteImage url={item.cover} width={width} height={height} />
                  <Text font="title3" foregroundStyle="white"
                    padding={{ horizontal: 8, vertical: 2 }}
                    background={ACCENT}
                    clipShape={{ type: "rect", cornerRadius: 6 }}
                    offset={{ x: 8, y: 8 }}>{String(index + 1)}</Text>
                </ZStack>
                <Text font="subheadline" lineLimit={1}
                  frame={{ width, alignment: "leading" }}>{item.title}</Text>
                <Text font={11} foregroundStyle="secondaryLabel"
                  frame={{ width, alignment: "leading" }}>{item.meta}</Text>
              </VStack>
            </Pressable>
          </VStack>)}
      </LazyHStack>
    </ScrollView>
    <HStack spacing={6} frame={{ maxWidth: "infinity", alignment: "center" }}>
      {items.map((item, index) =>
        <Rectangle key={item.id}
          fill={index === dotIndex ? ACCENT : "rgba(120,120,128,0.35)"}
          frame={{ width: index === dotIndex ? 16 : 6, height: 6 }}
          clipShape="capsule"
          animation={{ animation: easeOut(0.2), value: dotIndex }} />)}
    </HStack>
  </VStack>
}
