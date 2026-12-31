// UI layer: full-screen reader rendering only. Chapter switching,
// prefetch, progress saving and scroll policy live in the app layer;
// this view reports scroll/tap intent through callbacks.

import {
  Button, GeometryReader, HStack, LazyVStack, Rectangle, ScrollView,
  ScrollViewReader, Spacer, Text, VStack, ZStack,
} from "scripting"
import { chapterLabel } from "../domain/format"
import type { Chapter, ReaderPage } from "../domain/types"
import { ReaderImageRow, type ReaderImageRowProps } from "./ReaderImageRow"

export type ReaderViewProps = {
  items: ReaderPage[]
  scrollKey: number
  selected: Chapter
  controls: boolean
  busy: boolean
  error: string
  directoryGap: number | null
  directoryError: string
  warning: string
  imageTimings: string | null
  previous: Chapter | undefined
  next: Chapter | undefined
  getImageState: ReaderImageRowProps["getImageState"]
  observeImage: ReaderImageRowProps["observeImage"]
  retryImage: ReaderImageRowProps["retryImage"]
  updateRow: ReaderImageRowProps["updateRow"]
  showControls: () => void
  close: () => void
  retryChapter: () => void
  dismissError: () => void
  retryDirectory: () => void
  toggleImageTimings: () => void
  choosePrevious: () => void
  chooseNext: () => void
  showDirectory: () => void
  onAppear: (proxy: any, chapterScrollKey: number, firstID: string | undefined) => void
  onVisibilityChange: (ids: unknown[], tail: ReaderPage, endMarker: string) => void
  onScrollPhaseChange: (previous: string, nextPhase: string, geometry: any, tail: ReaderPage) => void
}

export function ReaderView(props: ReaderViewProps) {
  const items = props.items
  const chapterScrollKey = props.scrollKey
  const tail = items[items.length - 1]
  const endMarker = tail ? `chapter-end:${tail.id}` : null
  const previous = props.previous
  const next = props.next

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="black"
      statusBarHidden persistentSystemOverlays="hidden">
      <Rectangle fill="black" ignoresSafeArea={{ regions: "container", edges: "all" }} />
      {items.length ? (
        <GeometryReader ignoresSafeArea={{ regions: "container", edges: "all" }}>
          {(geometry: any) => (
            <ScrollViewReader>
              {(proxy: any) => (
                <ScrollView
                  key={chapterScrollKey}
                  background="black"
                  scrollBounceBehavior="always"
                  onAppear={() => props.onAppear(proxy, chapterScrollKey, items[0]?.id)}
                  ignoresSafeArea={{ regions: "container", edges: "all" }}
                  onScrollTargetVisibilityChange={{
                    idType: "string", threshold: 0,
                    onChanged: (ids: any[]) => {
                      if (tail && endMarker !== null) props.onVisibilityChange(ids, tail, endMarker)
                    },
                  }}
                  onScrollPhaseChange={(previousPhase: any, nextPhase: any, { geometry }: any) => {
                    if (tail) props.onScrollPhaseChange(previousPhase, nextPhase, geometry, tail)
                  }}
                >
                  <LazyVStack spacing={0} scrollTargetLayout>
                    {items.map((page, index) => (
                      <VStack key={page.id} spacing={0}>
                        <ReaderImageRow page={page} width={geometry.size.width}
                          placeholderHeight={geometry.size.height} previousURL={items[index - 1]?.url}
                          nextURL={items[index + 1]?.url} showControls={props.showControls}
                          updateRow={props.updateRow} getImageState={props.getImageState}
                          observeImage={props.observeImage} retryImage={props.retryImage} />
                      </VStack>
                    ))}
                    {endMarker !== null ? <Rectangle key={endMarker} fill="black" frame={{ height: 1 }} accessibilityHidden /> : null}
                  </LazyVStack>
                </ScrollView>
              )}
            </ScrollViewReader>
          )}
        </GeometryReader>
      ) : !props.error ? (
        <VStack alignment="leading" padding={16}
          frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
          <Button title="返回" systemImage="chevron.left" tint="white" action={props.close} />
          <Spacer />
        </VStack>
      ) : null}
      {props.error ? (
        <VStack spacing={8} padding={14} background="secondarySystemBackground">
          <Text>{props.error}</Text>
          <Button title="重试章节" action={props.retryChapter} />
          {!items.length ? <Button title="返回" action={props.close} /> :
            <Button title="关闭提示" action={props.dismissError} />}
        </VStack>
      ) : props.directoryGap !== null ? (
        <VStack spacing={8} padding={14} background="secondarySystemBackground">
          <Text>{props.directoryError || "下一话目录尚未加载。"}</Text>
          <Button title="加载下一话目录" action={props.retryDirectory} />
        </VStack>
      ) : null}
      {props.controls ? (
        <VStack spacing={0} padding={16} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <HStack spacing={12} padding={{ horizontal: 12, vertical: 4 }}
            background={{ style: "rgba(25,25,25,0.94)", shape: { type: "rect", cornerRadius: 18 } }}>
            <Button title="返回" systemImage="chevron.left" font="subheadline" action={props.close} />
            <Text font="subheadline" foregroundStyle="white" lineLimit={2}>{props.selected.title || chapterLabel(props.selected)}</Text>
            <Spacer />
            <Button title={props.imageTimings === null ? "测速" : "关闭"} systemImage="timer"
              accessibilityLabel={props.imageTimings === null ? "图片加载诊断" : "关闭图片加载诊断"}
              font="subheadline" tint="white" frame={{ minHeight: 36 }} contentShape="rect"
              action={props.toggleImageTimings} />
          </HStack>
          {props.imageTimings !== null ? (
            <Text font="footnote" foregroundStyle="white" multilineTextAlignment="leading"
              frame={{ maxWidth: "infinity", alignment: "leading" }} padding={12}
              background={{ style: "rgba(25,25,25,0.94)", shape: { type: "rect", cornerRadius: 18 } }}
            >{props.imageTimings}</Text>
          ) : null}
          <Spacer />
          <HStack spacing={16} padding={12} background={{ style: "rgba(25,25,25,0.94)", shape: { type: "rect", cornerRadius: 18 } }}>
            <Button title="上一章" disabled={!previous || props.busy} action={props.choosePrevious} />
            <Spacer />
            <Button title="目录" disabled={props.busy} action={props.showDirectory} />
            <Spacer />
            <Button title="下一章" disabled={!next || props.busy} action={props.chooseNext} />
          </HStack>
          {props.warning ? <Text font="caption" foregroundStyle="white">{props.warning}</Text> : null}
        </VStack>
      ) : null}
    </ZStack>
  )
}
