// UI (legacy path): chapter directory rows only. Loading, caching and
// publishing live in app/use-chapter-directory + services/chapter-directory.

import { Button, Divider, HStack, LazyVStack, ProgressView, Text, VStack } from "scripting"
import type { Chapter } from "./domain/types"

export type { ChapterDirectoryCache } from "./domain/types"

export function ChapterDirectoryRows({ chapters, openChapter, selectedChapterID, openingChapterID }: {
  chapters: Chapter[]
  openChapter: (chapter: Chapter) => void
  selectedChapterID?: number
  openingChapterID?: number | null
}) {
  return (
    <LazyVStack alignment="leading" spacing={0} scrollTargetLayout>
      {chapters.map((chapter, index) => (
        <VStack key={chapter.id} alignment="leading" spacing={0}>
          <Button buttonStyle="plain" accessibilityAddTraits={chapter.id === selectedChapterID ? "isSelected" : undefined}
            disabled={openingChapterID != null}
            action={() => openChapter(chapter)}>
            <HStack spacing={10} padding={{ vertical: 10 }}
              frame={{ maxWidth: "infinity", minHeight: 52, alignment: "leading" }} contentShape="rect">
              <Text foregroundStyle={chapter.id === selectedChapterID ? "systemBlue" : "label"}>{chapter.title}</Text>
              {chapter.id === openingChapterID ? <ProgressView /> : null}
            </HStack>
          </Button>
          {index < chapters.length - 1 ? <Divider /> : null}
        </VStack>
      ))}
    </LazyVStack>
  )
}

export type ChapterDirectoryViewProps = {
  chapters: Chapter[]
  loading: boolean
  error: string
  openChapter: (chapter: Chapter) => void
  selectedChapterID?: number
  openingChapterID?: number | null
  showHeading?: boolean
  onRetry: () => void
}

export function ChapterDirectoryView({
  chapters, loading, error, openChapter, selectedChapterID,
  openingChapterID, showHeading = true, onRetry,
}: ChapterDirectoryViewProps) {
  return (
    <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      {showHeading ? <Text font="headline">章节目录</Text> : null}
      {loading ? <ProgressView /> : error ? (
        <VStack alignment="leading" spacing={6}>
          <Text>{error}</Text>
          <Button title="重试目录" action={onRetry} />
        </VStack>
      ) : chapters.length > 0 ? (
        <ChapterDirectoryRows chapters={chapters} openChapter={openChapter} selectedChapterID={selectedChapterID} openingChapterID={openingChapterID} />
      ) : <Text>暂无章节</Text>}
    </VStack>
  )
}
