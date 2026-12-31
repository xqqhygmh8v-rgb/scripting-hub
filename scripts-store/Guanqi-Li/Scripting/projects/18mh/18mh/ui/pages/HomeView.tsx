// UI only: home sections. Loading flow lives in the app controller.

import {
  HStack, LazyVStack, Rectangle, ScrollView, Spacer, Text,
} from "scripting"
import {
  KIND_LABEL, type ImageLoader, type Item, type Kind,
} from "../../domain/types"
import { ACCENT } from "../theme"
import { ContentGrid } from "../components/ContentGrid"
import { StateView } from "../components/StateView"

export type HomeViewProps = {
  sections: { kind: Kind; items: Item[] }[]
  loading: boolean
  error: string
  settledY: number
  loader: ImageLoader
  onOpenItem: (item: Item) => void
  onRetry: () => void
  onScrollY: (y: number) => void
}

export function HomeView(props: HomeViewProps) {
  return <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    onScrollPhaseChange={(_old: unknown, _next: unknown, ctx: { geometry: { contentOffset: { y: number } } }) => props.onScrollY(ctx.geometry.contentOffset.y)}
    background="systemBackground">
    <LazyVStack alignment="leading" spacing={18} padding={{ top: 130, leading: 12, trailing: 12, bottom: 110 }}>
      <StateView loading={props.loading} error={props.error}
        empty={!props.sections.length} onRetry={props.onRetry} />
      {props.sections.map((section, sectionIndex) => <>
          <HStack key={`head-${section.kind}`} spacing={6}>
            <Rectangle fill={ACCENT} frame={{ width: 4, height: 18 }}
              clipShape={{ type: "rect", cornerRadius: 2 }} />
            <Text font="headline">{KIND_LABEL[section.kind]}</Text>
            <Spacer />
          </HStack>
          <ContentGrid items={section.items} settledY={props.settledY}
            topOffset={sectionIndex * 950}
            cols={section.kind === "comic" || section.kind === "novel" ? 3 : 2}
            loader={props.loader} onOpen={props.onOpenItem} />
        </>)}
    </LazyVStack>
  </ScrollView>
}
