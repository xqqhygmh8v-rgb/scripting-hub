// UI only: tag groups. Loading/caching lives in the app controller.

import {
  Button, HStack, LazyVStack, NavigationStack, ProgressView,
  ScrollView, Text, VStack,
} from "scripting"
import type { TagGroup } from "../../domain/types"
import { screenWidth } from "../../platform/runtime"

export type TagPickerViewProps = {
  title: string
  groups: TagGroup[]
  loading: boolean
  onPick: (label: string, href: string) => void
  onClose: () => void
}

export function TagPickerView(props: TagPickerViewProps) {
  return <NavigationStack>
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background="systemBackground" navigationTitle={`${props.title}标签`}
      navigationBarTitleDisplayMode="inline"
      toolbar={{ cancellationAction: <Button title="关闭" action={props.onClose} /> }}>
      <LazyVStack alignment="leading" spacing={14}
        padding={{ top: 12, leading: 12, trailing: 12, bottom: 40 }}>
        {props.loading && !props.groups.length
          ? <HStack spacing={8}><ProgressView /><Text font="footnote">正在加载标签…</Text></HStack>
          : null}
        {props.groups.map(group => <>
          <Text key={`g-${group.title}`} font="headline">{group.title}</Text>
          {Array.from({ length: Math.ceil(group.tags.length / 4) }, (_, r) =>
            <HStack key={`${group.title}-${r}`} spacing={8} alignment="top">
              {group.tags.slice(r * 4, r * 4 + 4).map(tag =>
                <Button key={tag.href} buttonStyle="plain"
                  action={() => props.onPick(tag.label, tag.href)}>
                  <VStack spacing={2} padding={{ horizontal: 8, vertical: 8 }}
                    frame={{ width: Math.floor((screenWidth() - 24 - 24) / 4) }}
                    background="secondarySystemBackground"
                    clipShape={{ type: "rect", cornerRadius: 10 }}>
                    <Text font="footnote" lineLimit={1}>{tag.label}</Text>
                    {tag.count ? <Text font="caption" foregroundStyle="secondaryLabel">{tag.count}</Text> : null}
                  </VStack>
                </Button>)}
            </HStack>)}
        </>)}
      </LazyVStack>
    </ScrollView>
  </NavigationStack>
}
