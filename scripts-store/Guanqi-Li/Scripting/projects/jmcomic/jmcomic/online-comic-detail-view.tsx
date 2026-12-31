import { useComicDetailController } from "./app/use-comic-detail-controller"
import { ComicDetailView } from "./ui/ComicDetailView"
import type { ComicDetailProps } from "./domain/contracts"

// Legacy path kept for compatibility (app container): scheduling lives in
// app/use-comic-detail-controller, rendering in ui/ComicDetailView, and the
// props agreement in domain/contracts.
export function OnlineComicDetailView(props: ComicDetailProps) {
  return ComicDetailView(props, useComicDetailController(props))
}
