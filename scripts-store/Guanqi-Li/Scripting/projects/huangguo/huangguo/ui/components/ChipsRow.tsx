// UI only: tab labels and the chip/tab row with its indicator.

import {
  Button, LazyHStack, Rectangle, ScrollView, Text, VStack, ZStack,
} from "scripting"
import { ACCENT, PAGE_PADDING, Pill } from "../../design"
import { portraitWidth } from "../../platform/runtime"
import { Animation, animate } from "../animation"
import { tabIndicatorX, tabLabelWidth } from "../layout"

export function TabLabel({ title, active }: { title: string; active?: boolean }) {
  return <VStack spacing={5} alignment="center"
    padding={{ horizontal: 4, vertical: 6 }}>
    <Text font="subheadline" fontWeight={active ? "bold" : "regular"}
      foregroundStyle="white" lineLimit={1}>{title}</Text>
    <Rectangle fill="rgba(0,0,0,0)"
      frame={{ width: 24, height: 3 }} />
  </VStack>
}


export function ChipsRow({ options, value, onPick, capsule }: {
  options: { value: string; label: string }[]
  value: string
  onPick: (value: string) => void
  capsule?: boolean
}) {
  const centered = !capsule && options.length <= 3
  const labels = options.map(option => option.label)
  const totalWidth = labels.reduce(
    (sum, label) => sum + tabLabelWidth(label), 0) + 26 * (labels.length - 1)
  const startX = centered
    ? (portraitWidth() - totalWidth) / 2
    : PAGE_PADDING
  const activeIndex = Math.max(0,
    options.findIndex(option => option.value === value))
  return <ScrollView axes="horizontal" scrollIndicator="hidden"
    frame={{ height: capsule ? 38 : 44 }}>
    <ZStack alignment="topLeading">
      <LazyHStack spacing={capsule ? 8 : 26}
        padding={{ horizontal: PAGE_PADDING }}
        frame={centered
          ? { width: portraitWidth(), alignment: "center" }
          : undefined}>
        {options.map(option =>
          <Button key={option.value} buttonStyle="plain"
            action={() => animate(() => onPick(option.value))}>
            {capsule
              ? <Pill title={option.label} active={value === option.value} />
              : <TabLabel title={option.label}
                  active={value === option.value} />}
          </Button>)}
      </LazyHStack>
      {capsule ? null
        : <Rectangle fill={ACCENT}
            frame={{ width: 24, height: 3 }}
            clipShape={{ type: "rect", cornerRadius: 2, style: "continuous" }}
            offset={{
              x: tabIndicatorX(labels, activeIndex, 26, startX),
              y: 33,
            }}
            animation={Animation ? {
              animation: Animation.spring({ duration: 0.35 }),
              value: activeIndex,
            } : undefined} />}
    </ZStack>
  </ScrollView>
}

