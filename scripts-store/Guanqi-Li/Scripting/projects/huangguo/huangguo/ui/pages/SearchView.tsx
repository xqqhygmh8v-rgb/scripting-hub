// UI only: search header, hot tags, and results slot rendering.

import {
  Button, HStack, Image, LazyVGrid, LazyVStack, ScrollView, Text,
  TextField, VStack,
} from "scripting"
import { PAGE_PADDING } from "../../design"
import { SEARCH_SORT_OPTIONS } from "../../domain/catalog"
import { ChipsRow } from "../components/ChipsRow"
import { StateView } from "../components/StateView"

export type SearchHeaderProps = {
  query: string
  submitted: string
  sort: string
  onQueryChange: (value: string) => void
  onSubmit: () => void
  onClear: () => void
  onPickSort: (value: string) => void
}

export function SearchHeader(props: SearchHeaderProps) {
  return <VStack alignment="leading" spacing={10}
    padding={{ horizontal: PAGE_PADDING }}
    frame={{ maxWidth: "infinity", alignment: "leading" }}>
    <HStack spacing={8} padding={{ horizontal: 14, vertical: 4 }}
      frame={{ maxWidth: "infinity" }}
      background="#1E1E26" clipShape="capsule">
      <Image systemName="magnifyingglass" font="subheadline"
        foregroundStyle="secondaryLabel" />
      <TextField
        title="搜索"
        value={props.query}
        onChanged={props.onQueryChange}
        prompt="搜索短剧名称"
        submitLabel="search"
        onSubmit={props.onSubmit}
      />
      {props.query
        ? <Button buttonStyle="plain" action={props.onClear}>
            <Image systemName="xmark.circle.fill" font="subheadline"
              foregroundStyle="secondaryLabel" />
          </Button>
        : null}
    </HStack>
    {props.submitted
      ? <ChipsRow capsule
          options={SEARCH_SORT_OPTIONS}
          value={props.sort}
          onPick={props.onPickSort}
        />
      : null}
  </VStack>

}

export type SearchViewProps = {
  submitted: string
  hotTags: string[]
  header: unknown
  results: unknown
  onPickHotTag: (name: string) => void
}

export function SearchView(props: SearchViewProps) {
  if (props.submitted) return props.results as never
    return <ScrollView>
      <LazyVStack alignment="leading" spacing={14}
        padding={{ top: 58, bottom: 36 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}>
        {props.header as never}
        {props.hotTags.length
          ? <VStack alignment="leading" spacing={12}
              padding={{ horizontal: PAGE_PADDING }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font="headline" foregroundStyle="white">热门搜索</Text>
              <LazyVGrid columns={[
                { size: { type: "flexible" }, spacing: 10 },
                { size: { type: "flexible" }, spacing: 10 },
                { size: { type: "flexible" }, spacing: 10 },
                { size: { type: "flexible" }, spacing: 10 },
              ]} spacing={10}>
                {props.hotTags.slice(0, 16).map(name =>
                  <Button key={name} buttonStyle="plain"
                    action={() => props.onPickHotTag(name)}>
                    <Text font="subheadline" foregroundStyle="#D8D8E0"
                      lineLimit={1}
                      padding={{ horizontal: 8, vertical: 9 }}
                      frame={{ maxWidth: "infinity", alignment: "center" }}
                      background="#1E1E26"
                      clipShape={{ type: "rect", cornerRadius: 9,
                        style: "continuous" }}
                      contentShape="rect">{name}</Text>
                  </Button>)}
              </LazyVGrid>
            </VStack>
          : <StateView empty="输入关键词开始搜索" />}
      </LazyVStack>
    </ScrollView>
}
