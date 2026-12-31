// UI (legacy path): comic detail rendering only. Detail loading and
// the open-reader flow live in app/use-comic-detail-controller.

import { Button, HStack, ScrollView, Text, VStack } from "scripting"
import { ComicCover } from "./ComicGrid"
import { chapterLabel } from "./domain/format"
import type {
  Chapter, Comic, CoverLoader, ReadingRecord,
} from "./domain/types"

export type ComicDetailViewProps = {
  display: Comic
  covers: CoverLoader
  error: string
  progress?: ReadingRecord
  firstChapter: Chapter | null
  latestChapter: number | null
  openingChapterID: number | null
  openingError: string
  onRetryDetail: () => void
  onOpenReader: (chapter: Chapter, page?: number) => void
  directory: JSX.Element
}

export function ComicDetailView({
  display, covers, error, progress, firstChapter, latestChapter,
  openingChapterID, openingError, onRetryDetail, onOpenReader, directory,
}: ComicDetailViewProps) {
  const startChapter = progress?.chapter ?? firstChapter
  return (
    <ScrollView navigationTitle="漫画详情" navigationBarTitleDisplayMode="inline">
      <VStack alignment="leading" spacing={18} padding={16}>
        <HStack alignment="top" spacing={14}>
          <ComicCover url={display.coverURL} covers={covers} width={112} />
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font="title2" fontWeight="semibold" fixedSize={{ horizontal: false, vertical: true }}>{display.title}</Text>
            {display.author ? <Text font="subheadline">{display.author}</Text> : null}
            <VStack alignment="leading" spacing={6}>
              <Text font="footnote" foregroundStyle="secondaryLabel">
                {display.updatedAt ? `最近更新时间 ${display.updatedAt}` : "最近更新时间 —"}
              </Text>
              <Text font="footnote" foregroundStyle="secondaryLabel">
                {latestChapter !== null ? `最新章节 第 ${latestChapter} 话` : "最新章节 —"}
              </Text>
            </VStack>
            <Button
              title={openingChapterID === startChapter?.id ? "正在打开…" : progress ? `继续阅读 ${chapterLabel(progress.chapter)}` : "开始阅读"}
              buttonStyle="borderedProminent"
              disabled={!startChapter || openingChapterID !== null}
              action={() => { if (startChapter) onOpenReader(startChapter, progress?.page ?? 1) }}
            />
            {openingError ? <Text font="footnote" foregroundStyle="secondaryLabel">{openingError}</Text> : null}
          </VStack>
        </HStack>
        {error ? (
          <VStack alignment="leading" spacing={8}>
            <Text>详情加载失败。{error}</Text>
            <Button title="重试" action={onRetryDetail} />
          </VStack>
        ) : null}
        {directory}
      </VStack>
    </ScrollView>
  )
}
