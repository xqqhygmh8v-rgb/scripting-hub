// UI layer: video/series cards and the grid rows that lay them out.
// Renders items and reports taps via onOpen; no data access.

import { HStack, Text, VStack, ZStack } from "scripting"
import type { Item } from "../../domain/types"
import { screenWidth } from "../../platform/runtime"
import { Pressable } from "./Pressable"
import { RemoteImage } from "./RemoteImage"

export function VideoCard({ item, width, onOpen }: {
  item: Item; width: number; onOpen: (item: Item) => void
}) {
  const coverH = Math.round(width * 10 / 16)
  return <Pressable action={() => onOpen(item)}>
    <VStack alignment="leading" spacing={4} frame={{ width }}>
      <ZStack alignment="topLeading" frame={{ width, height: coverH }}>
        <RemoteImage url={item.cover} width={width} height={coverH} />
        {item.badge
          ? <Text font={10} foregroundStyle="#111111"
              padding={{ horizontal: 5, vertical: 2 }}
              background="#facc15" clipShape={{ type: "rect", cornerRadius: 4 }}
              offset={{ x: 6, y: 6 }}>{item.badge}</Text>
          : null}
      </ZStack>
      <ZStack alignment="bottomTrailing" frame={{ width, height: 0 }}>
        {item.duration
          ? <Text font={10} foregroundStyle="white"
              padding={{ horizontal: 5, vertical: 2 }}
              background="rgba(7,16,21,0.74)"
              clipShape={{ type: "rect", cornerRadius: 4 }}
              offset={{ x: -6, y: -24 }}>{item.duration}</Text>
          : null}
      </ZStack>
      <Text font="footnote" lineLimit={2} foregroundStyle="primary"
        frame={{ width, alignment: "leading" }}>{item.title}</Text>
      {item.meta
        ? <Text font={11} lineLimit={1} foregroundStyle="secondaryLabel"
            frame={{ width, alignment: "leading" }}>{item.meta}</Text>
        : null}
    </VStack>
  </Pressable>
}

export function SeriesCard({ item, width, onOpen }: {
  item: Item; width: number; onOpen: (item: Item) => void
}) {
  const coverH = Math.round(width * 4 / 3)
  return <Pressable action={() => onOpen(item)}>
    <VStack alignment="leading" spacing={4} frame={{ width }}>
      <ZStack alignment="topLeading" frame={{ width, height: coverH }}>
        <RemoteImage url={item.cover} width={width} height={coverH} />
        {item.badge
          ? <Text font={10} foregroundStyle="#111111"
              padding={{ horizontal: 5, vertical: 2 }}
              background="#facc15" clipShape={{ type: "rect", cornerRadius: 4 }}
              offset={{ x: 6, y: 6 }}>{item.badge}</Text>
          : null}
      </ZStack>
      <ZStack alignment="bottomTrailing" frame={{ width, height: 0 }}>
        {item.duration
          ? <Text font={10} foregroundStyle="white"
              padding={{ horizontal: 5, vertical: 2 }}
              background="rgba(7,16,21,0.74)"
              clipShape={{ type: "rect", cornerRadius: 4 }}
              offset={{ x: -6, y: -24 }}>{item.duration}</Text>
          : null}
      </ZStack>
      <Text font="footnote" lineLimit={2} foregroundStyle="primary"
        frame={{ width, alignment: "leading" }}>{item.title}</Text>
      {item.meta
        ? <Text font={11} lineLimit={1} foregroundStyle="secondaryLabel"
            frame={{ width, alignment: "leading" }}>{item.meta}</Text>
        : null}
    </VStack>
  </Pressable>
}

export function GridRows({ items, cols, onOpen }: {
  items: Item[]; cols: number; onOpen: (item: Item) => void
}) {
  const cardW = Math.floor((screenWidth() - 24 - (cols - 1) * 12) / cols)
  const rows: Item[][] = []
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols))
  return <>
    {rows.map((row, index) =>
      <HStack key={`row-${index}-${row[0].id}`} spacing={12} alignment="top"
        frame={{ maxWidth: "infinity", alignment: "leading" }}>
        {row.map(item => item.kind === "series"
          ? <SeriesCard key={item.id} item={item} width={cardW} onOpen={onOpen} />
          : <VideoCard key={item.id} item={item} width={cardW} onOpen={onOpen} />)}
      </HStack>)}
  </>
}
