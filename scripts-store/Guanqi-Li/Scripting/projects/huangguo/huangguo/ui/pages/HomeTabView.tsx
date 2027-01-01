// UI only: home top-tab bar + paging scroll container.
// Page contents arrive as elements from the app container.

import {
  Button, LazyHStack, Rectangle, ScrollView, VStack, ZStack,
} from "scripting"
import { ACCENT, PAGE_BACKGROUND, PAGE_PADDING } from "../../design"
import { TOP_TABS } from "../../domain/catalog"
import { portraitWidth } from "../../platform/runtime"
import { Animation } from "../animation"
import { TabLabel } from "../components/ChipsRow"
import { tabIndicatorX } from "../layout"

export type HomeTabViewProps = {
  selected: number
  visibleId: string | null
  barId: string | null
  pages: unknown[]
  onSelect: (index: number) => void
  onBarScroll: (id: string | number | null) => void
  onPageScroll: (id: string | number | null) => void
  onVisiblePages: (ids: string[] | number[]) => void
}

export function HomeTabView(props: HomeTabViewProps) {
  const width = portraitWidth()
  return <VStack spacing={0}
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    background={PAGE_BACKGROUND}
    padding={{ top: 52 }}>
    <ScrollView axes="horizontal" scrollIndicator="hidden"
      frame={{ height: 52 }}
      scrollPosition={{
        value: props.barId,
        onChanged: props.onBarScroll,
        anchor: "center",
      }}>
      <ZStack alignment="topLeading">
        <LazyHStack spacing={20} scrollTargetLayout
          padding={{ horizontal: PAGE_PADDING, vertical: 4 }}>
          {TOP_TABS.map((title, index) =>
            <Button key={"bar-" + index} buttonStyle="plain"
              action={() => props.onSelect(index)}>
              <TabLabel title={title} active={props.selected === index} />
            </Button>)}
        </LazyHStack>
        <Rectangle fill={ACCENT}
          frame={{ width: 24, height: 3 }}
          clipShape={{ type: "rect", cornerRadius: 2, style: "continuous" }}
          offset={{
            x: tabIndicatorX(TOP_TABS, props.selected, 20, PAGE_PADDING),
            y: 37,
          }}
          animation={Animation ? {
            animation: Animation.spring({ duration: 0.35 }),
            value: props.selected,
          } : undefined} />
      </ZStack>
    </ScrollView>
    <ScrollView axes="horizontal" scrollIndicator="hidden"
      scrollTargetBehavior="paging"
      scrollPosition={{
        value: props.visibleId,
        onChanged: props.onPageScroll,
        anchor: "leading",
      }}
      onScrollTargetVisibilityChange={{
        idType: "string",
        threshold: 0.5,
        onChanged: props.onVisiblePages,
      }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <LazyHStack spacing={0} scrollTargetLayout
        frame={{ maxHeight: "infinity" }}>
        {props.pages.map((page, index) =>
          <VStack key={"top-" + index} spacing={0}
            frame={{ width, maxHeight: "infinity" }}>
            {page as never}
          </VStack>)}
      </LazyHStack>
    </ScrollView>
  </VStack>
}
