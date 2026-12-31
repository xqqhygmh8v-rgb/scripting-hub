// App container: detail controller (调度) + detail view (UI), with the
// directory container handed to the view as an element.

import type {
  ChapterDirectoryCache, Comic, CoverLoader, ReadingRecord,
} from "../domain/types"
import { ComicDetailView } from "../ComicDetailView"
import type { ReaderCache } from "../services/reader-image-cache"
import { ChapterDirectory } from "./ChapterDirectory"
import { useComicDetailController } from "./use-comic-detail-controller"

export function ComicDetail({ book, covers, cache, directories, readerCache, progress, refreshHistory }: {
  book: Comic
  covers: CoverLoader
  cache: Map<number, Comic>
  directories: ChapterDirectoryCache
  readerCache: ReaderCache
  progress?: ReadingRecord
  refreshHistory: () => void
}) {
  const detail = useComicDetailController({
    book, cache, directories, readerCache, progress, refreshHistory,
  })
  return <ComicDetailView
    display={detail.display}
    covers={covers}
    error={detail.error}
    progress={progress}
    firstChapter={detail.firstChapter}
    latestChapter={detail.latestChapter}
    openingChapterID={detail.openingChapterID}
    openingError={detail.openingError}
    onRetryDetail={detail.retryDetail}
    onOpenReader={detail.openReader}
    directory={<ChapterDirectory key={book.bookID} bookID={book.bookID} cache={directories}
      openChapter={chapter => detail.openReader(chapter)}
      onFirstChapter={detail.onFirstChapter}
      onLatestChapter={detail.onLatestChapter}
      selectedChapterID={progress?.chapter.id}
      openingChapterID={detail.openingChapterID}
      directoryRevision={detail.directoryRevision} />}
  />
}
