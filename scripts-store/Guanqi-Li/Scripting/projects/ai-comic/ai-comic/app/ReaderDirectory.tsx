// App container: reader directory sheet (dismiss + scroll position)
// around the shared chapter-directory container.

import { Navigation, useObservable } from "scripting"
import type { Chapter, ChapterDirectoryCache } from "../domain/types"
import { ReaderDirectoryView } from "../ui/ReaderDirectoryView"
import { ChapterDirectory } from "./ChapterDirectory"

export function ReaderDirectory({ bookID, directoryCache, chapterID, select }: {
  bookID: number
  directoryCache: ChapterDirectoryCache
  chapterID: number
  select: (chapter: Chapter) => void
}) {
  const dismiss = Navigation.useDismiss()
  const position = useObservable<number | null>(chapterID)
  return <ReaderDirectoryView
    position={position}
    onClose={() => { dismiss() }}
    directory={<ChapterDirectory bookID={bookID} cache={directoryCache} showHeading={false}
      selectedChapterID={chapterID}
      openChapter={chapter => { select(chapter); dismiss() }} />}
  />
}
