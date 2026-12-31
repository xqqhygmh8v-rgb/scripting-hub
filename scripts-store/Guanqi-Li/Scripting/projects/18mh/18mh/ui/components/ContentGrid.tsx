// UI only: cover cards in manually chunked rows (rows are direct
// LazyVStack children so they are created as they scroll into view).

import {
  Button, HStack, Text, VStack, useObservable,
} from "scripting"
import { KIND_LABEL, type ImageLoader, type Item } from "../../domain/types"
import { screenWidth } from "../../platform/runtime"
import { easeOut } from "../animation"
import { coverHeight } from "../theme"
import { ImagePlaceholder, RemoteImage } from "./RemoteImage"

export function Cover({ item, height, enabled, loader }: {
  item: Item; height: number; enabled?: boolean; loader: ImageLoader
}) {
  if (!item.cover) return <ImagePlaceholder height={height} failed />
  return <RemoteImage url={item.cover} height={height}
    enabled={enabled} loader={loader} />
}

/** 内容卡片：按下整块变暗 + 轻微缩小，松手打开详情。 */
function Card({ item, showKind, width, enabled, loader, onOpen }: {
  item: Item; showKind?: boolean; width?: number; enabled?: boolean
  loader: ImageLoader; onOpen: (item: Item) => void
}) {
  const pressed = useObservable(false)
  const meta = [showKind ? KIND_LABEL[item.kind] : "", item.badge, item.meta]
    .filter(Boolean).join(" · ")
  return <Button buttonStyle="plain" action={() => {
    pressed.setValue(true)
    setTimeout(() => {
      pressed.setValue(false)
      onOpen(item)
    }, 140)
  }}>
    <VStack alignment="center" spacing={5} padding={6}
      frame={{ width, maxWidth: width ? undefined : "infinity", alignment: "center" }}
      background={pressed.value ? "rgba(120,120,128,0.25)" : "systemBackground"}
      clipShape={{ type: "rect", cornerRadius: 10 }}
      scaleEffect={pressed.value ? 0.96 : 1}
      opacity={pressed.value ? 0.75 : 1}
      animation={{ animation: easeOut(0.15), value: pressed.value }}>
      <Cover item={item} height={coverHeight(item.kind)}
        enabled={enabled} loader={loader} />
      <Text font="footnote" lineLimit={1} foregroundStyle="primary"
        frame={{ maxWidth: "infinity", alignment: "center" }}>{item.title}</Text>
      {meta ? <Text font="caption" lineLimit={1} foregroundStyle="secondaryLabel"
        frame={{ maxWidth: "infinity", alignment: "center" }}>{meta}</Text> : null}
    </VStack>
  </Button>
}

export function ContentGrid({ items, cols, showKind, settledY = 0, topOffset = 0, loader, onOpen }: {
  items: Item[]; cols: number; showKind?: boolean
  settledY?: number; topOffset?: number
  loader: ImageLoader; onOpen: (item: Item) => void
}) {
  const cardW = Math.floor((screenWidth() - 24 - (cols - 1) * 10) / cols)
  const rows: Item[][] = []
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols))
  return <>
    {rows.map((row, index) =>
      <HStack key={`row-${index}-${row[0].kind}/${row[0].id}`} spacing={10} alignment="top">
        {row.map(item =>
          <Card key={`${item.kind}/${item.id}`} item={item} showKind={showKind}
            width={cardW} loader={loader}
            enabled={topOffset + index * 210 < settledY + 1000 && topOffset + index * 210 > settledY - 500}
            onOpen={onOpen} />)}
      </HStack>)}
  </>
}
