// UI layer: category page rendering （照原站 /cat 一页到底）.
// Search/expand state is owned by the container; name matching is a
// pure domain rule.

import {
  Button, FlowLayout, HStack, Image, LazyVStack, Rectangle, ScrollView,
  Spacer, Text, TextField, VStack, ZStack,
} from "scripting"
import { matchesName, toSimplified } from "../../domain/text"
import type { CategoryData } from "../../domain/types"
import { screenWidth } from "../../platform/runtime"
import { expandTransition, smoothAnim } from "../animation"
import { CatPill } from "../components/CatPill"
import { Pressable } from "../components/Pressable"
import { RemoteImage } from "../components/RemoteImage"
import { StateView } from "../components/StateView"

export function CategoryView({ cat, loading, error, query, expanded,
  onRetry, onQueryChange, onSubmitQuery, onToggleGroup, onOpenTag,
  pushPresented, onPushPresentedChange, pushContent }: {
  cat: CategoryData | null
  loading: boolean
  error: string
  query: string
  expanded: Record<string, boolean>
  onRetry: () => void
  onQueryChange: (value: string) => void
  onSubmitQuery: () => void
  onToggleGroup: (parent: string) => void
  onOpenTag: (tag: string, order?: string) => void
  pushPresented: boolean
  onPushPresentedChange: (presented: boolean) => void
  pushContent: unknown
}) {
  const tileW = Math.floor((screenWidth() - 24 - 12) / 2)
  const searching = query.trim().length > 0
  const openTag = onOpenTag
  return <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      navigationDestination={{
        isPresented: pushPresented,
        onChanged: onPushPresentedChange,
        content: pushContent,
      }}>
    <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        scrollDismissesKeyboard="interactively">
      <LazyVStack alignment="leading" spacing={16}
        padding={{ top: 12, leading: 12, trailing: 12, bottom: 40 }}>
        <VStack alignment="leading" spacing={4}>
          <Text font="title2">探索分类</Text>
          <Text font="footnote" foregroundStyle="secondaryLabel">
            按主分类、题材或片商，找到想看的内容。
          </Text>
        </VStack>
        <StateView loading={loading} error={error} empty={!cat}
          onRetry={onRetry} />
        {cat
          ? <>
              <VStack alignment="leading" spacing={10}>
                <HStack>
                  <Text font="headline">主分类</Text>
                  <Spacer />
                  <Text font="footnote" foregroundStyle="secondaryLabel">
                    {`${cat.main.length} 个分类`}
                  </Text>
                </HStack>
                {[0, 2, 4].map(rowStart =>
                  <HStack key={rowStart} spacing={12} alignment="top">
                    {cat.main.slice(rowStart, rowStart + 2).map((entry, i) =>
                      <Pressable key={entry.id} action={() => openTag(entry.id)}>
                        <ZStack alignment="bottomLeading"
                            frame={{ width: tileW, height: 144 }}
                            clipShape={{ type: "rect", cornerRadius: 12 }}>
                          <RemoteImage url={entry.cover} width={tileW} height={144} />
                          <Rectangle fill="rgba(7,19,25,0.55)"
                            frame={{ width: tileW, height: 144 }} />
                          <VStack alignment="leading" spacing={4} padding={14}
                              frame={{ width: tileW, height: 144, alignment: "bottomLeading" }}>
                            <Text font={11} foregroundStyle="#ffc3a5">
                              {`${String(rowStart + i + 1).padStart(2, "0")} / COLLECTION`}
                            </Text>
                            <Spacer />
                            <Text font="title3" foregroundStyle="white">
                              {toSimplified(entry.id)}
                            </Text>
                            <Text font="footnote" foregroundStyle="rgba(255,255,255,0.85)">
                              {`${entry.count.toLocaleString()} 部影片` +
                                (entry.kids > 0 ? ` · ${entry.kids} 个片商／子标签` : "")}
                            </Text>
                          </VStack>
                        </ZStack>
                      </Pressable>)}
                  </HStack>)}
              </VStack>
              <VStack alignment="leading" spacing={10}>
                <Text font="headline">分类精选</Text>
                <FlowLayout spacing={8}>
                  {cat.main.map(entry =>
                    <CatPill key={entry.id}
                      label={`${toSimplified(entry.id)}精选`}
                      onPick={() => openTag(entry.id, "likeCount")} />)}
                </FlowLayout>
              </VStack>
              <VStack alignment="leading" spacing={10}>
                <Text font="headline">题材 / 属性</Text>
                <FlowLayout spacing={8}>
                  {cat.genre.slice(0, 24).map(tag =>
                    <CatPill key={tag.id} label={toSimplified(tag.id)}
                      count={tag.count} onPick={() => openTag(tag.id)} />)}
                </FlowLayout>
              </VStack>
              <VStack alignment="leading" spacing={8}>
                <Text font="headline">按主分类找片商</Text>
                <HStack spacing={8} padding={{ horizontal: 12, vertical: 8 }}
                  background="rgba(120,120,128,0.12)" clipShape="capsule">
                  <Image systemName="magnifyingglass" foregroundStyle="secondaryLabel" />
                  <TextField title="查找" prompt="快速查找分类或片商，例如：糖心Vlog"
                    value={query}
                    onChanged={onQueryChange}
                    onSubmit={onSubmitQuery} />
                  {query
                    ? <Button buttonStyle="plain" accessibilityLabel="清除"
                        action={() => onQueryChange("")}>
                        <Image systemName="xmark.circle.fill"
                          foregroundStyle="tertiaryLabel" />
                      </Button>
                    : null}
                </HStack>
                {cat.groups.map(group => {
                  const matched = searching
                    ? group.tags.filter(tag => matchesName(tag.id, query))
                    : group.tags
                  if (searching && !matched.length) return null
                  const open = searching || expanded[group.parent]
                  return <VStack key={group.parent} alignment="leading" spacing={4}>
                    <Button buttonStyle="plain"
                        action={() => onToggleGroup(group.parent)}>
                      <HStack spacing={8}
                          padding={{ vertical: 8, horizontal: 4 }}
                          frame={{ maxWidth: "infinity", alignment: "leading" }}
                          contentShape={{ kind: "interaction", shape: { type: "rect", cornerRadius: 8 } }}>
                        <Text font="subheadline">{toSimplified(group.parent)}</Text>
                        <Spacer />
                        <Text font="footnote" foregroundStyle="secondaryLabel">
                          {`${group.tags.length} 个片商／子标签`}
                        </Text>
                        <Image
                          systemName="chevron.right"
                          font={12} foregroundStyle="secondaryLabel"
                          rotationEffect={open ? 90 : 0}
                          animation={{ animation: smoothAnim(), value: open }} />
                      </HStack>
                    </Button>
                    {open
                      ? <FlowLayout spacing={8} transition={expandTransition()}>
                          {matched.map(tag =>
                            <CatPill key={tag.id} label={toSimplified(tag.id)}
                              count={tag.count} onPick={() => openTag(tag.id)} />)}
                        </FlowLayout>
                      : null}
                  </VStack>
                })}
                {searching && cat.groups.every(group =>
                    !group.tags.some(tag => matchesName(tag.id, query)))
                  ? <Text font="footnote" foregroundStyle="secondaryLabel">
                      没有符合的片商。
                    </Text>
                  : null}
              </VStack>
            </>
          : null}
      </LazyVStack>
    </ScrollView>
  </VStack>
}
