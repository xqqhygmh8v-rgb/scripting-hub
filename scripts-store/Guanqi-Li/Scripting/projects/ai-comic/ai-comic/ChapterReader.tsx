// App container (legacy path): reader controller (调度) + ReaderView
// (UI). Split hooks live in app/use-reader-*.ts; rendering in ui/.

import { useReaderController, type ReaderControllerProps } from "./app/use-reader-controller"
import { ReaderView } from "./ui/ReaderView"

export type { ReaderOpening } from "./domain/types"

export function ChapterReader(props: ReaderControllerProps) {
  const reader = useReaderController(props)
  return <ReaderView {...reader} />
}
