// UI only: drama cards in a grid. Reports taps via onOpen.

import {
  Button, HStack, Text, VStack, ZStack, useObservable,
} from "scripting"
import { screenWidth } from "../../platform/runtime"
import type { ImageLoader, Item } from "../../domain/types"
import { easeOut } from "../animation"
import { ACCENT } from "../theme"
import { RemoteImage } from "./RemoteImage"

function Card({ item, width, loader, onOpen }: {
  item: Item; width: number; loader: ImageLoader
  onOpen: (item: Item) => void
}) {
  const pressed = useObservable(false)
  const coverH = Math.round(width * 4 / 3)
  return <Button buttonStyle="plain" action={() => {
    pressed.setValue(true)
    setTimeout(() => { pressed.setValue(false); onOpen(item) }, 130)
  }}>
    <VStack alignment="leading" spacing={4} frame={{ width }}
      background={pressed.value ? "rgba(120,120,128,0.18)" : "rgba(0,0,0,0)"}
      clipShape={{ type: "rect", cornerRadius: 10 }}
      scaleEffect={pressed.value ? 0.96 : 1}
      opacity={pressed.value ? 0.8 : 1}
      animation={{ animation: easeOut(0.15), value: pressed.value }}>
      <ZStack alignment="topTrailing" frame={{ width, height: coverH }}>
        <RemoteImage url={item.cover} height={coverH} fill loader={loader} />
        {item.badge
          ? <Text font={10} foregroundStyle="#7a5a12"
              padding={{ horizontal: 6, vertical: 2 }}
              background="#f3d98b" clipShape="capsule">{item.badge}</Text>
          : null}
      </ZStack>
      <ZStack alignment="bottomLeading" frame={{ width, height: 0 }}>
        {item.category
          ? <Text font={10} foregroundStyle="white"
              padding={{ horizontal: 6, vertical: 2 }}
              background="rgba(244,63,110,0.75)" clipShape="capsule"
              offset={{ x: 4, y: -22 }}>{item.category}</Text>
          : null}
      </ZStack>
      <Text font="footnote" lineLimit={1} foregroundStyle="primary"
        frame={{ width, alignment: "leading" }}>{item.title}</Text>
      {item.status
        ? <Text font={11} lineLimit={1}
            foregroundStyle={item.statusPink ? ACCENT : "secondaryLabel"}
            frame={{ width, alignment: "leading" }}>
            {item.status}
          </Text>
        : null}
    </VStack>
  </Button>
}

export function GridRows({ items, cols, loader, onOpen }: {
  items: Item[]; cols: number; loader: ImageLoader
  onOpen: (item: Item) => void
}) {
  const cardW = Math.floor((screenWidth() - 24 - (cols - 1) * 10) / cols)
  const rows: Item[][] = []
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols))
  return <>
    {rows.map((row, index) =>
      <HStack key={`row-${index}-${row[0].id}`} spacing={10} alignment="top"
        frame={{ maxWidth: "infinity", alignment: "leading" }}>
        {row.map(item =>
          <Card key={item.id} item={item} width={cardW} loader={loader}
            onOpen={onOpen} />)}
      </HStack>)}
  </>
}
