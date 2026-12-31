// App container: directory controller (调度) + directory view (UI).

import type { Chapter, ChapterDirectoryCache } from "../domain/types"
import { ChapterDirectoryView } from "../ChapterDirectoryView"
import { useChapterDirectory } from "./use-chapter-directory"

export function ChapterDirectory({ bookID, cache, openChapter, onFirstChapter, onLatestChapter, selectedChapterID,
  openingChapterID, directoryRevision = 0, showHeading = true }: {
  bookID: number
  cache: ChapterDirectoryCache
  openChapter: (chapter: Chapter) => void
  onFirstChapter?: (chapter: Chapter | null) => void
  onLatestChapter?: (number: number | null) => void
  selectedChapterID?: number
  openingChapterID?: number | null
  directoryRevision?: number
  showHeading?: boolean
}) {
  const directory = useChapterDirectory({
    bookID, cache, onFirstChapter, onLatestChapter, directoryRevision,
  })
  return <ChapterDirectoryView
    chapters={directory.chapters}
    loading={directory.loading}
    error={directory.error}
    openChapter={openChapter}
    selectedChapterID={selectedChapterID}
    openingChapterID={openingChapterID}
    showHeading={showHeading}
    onRetry={directory.retry}
  />
}
