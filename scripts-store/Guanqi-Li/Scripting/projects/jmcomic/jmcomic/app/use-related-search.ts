import { useEffect, useObservable } from "scripting"
import type { ComicSourceAdapter, OnlineAuth, OnlineComic } from "../types"

// Scheduling for a related/tag search page: one keyword load with a
// stale-write guard. Rendering is ui/RelatedListView.
export function useRelatedSearch(adapter: ComicSourceAdapter, auth: OnlineAuth, keyword: string) {
  const comics = useObservable<OnlineComic[]>([]), busy = useObservable(true), error = useObservable("")
  useEffect(() => {
    let active = true
    busy.setValue(true); error.setValue(""); comics.setValue([])
    adapter.getMangaList(auth, { keyword, page: 1, sort: "dd" })
      .then(result => { if (active) comics.setValue(result.docs) })
      .catch(e => { if (active) error.setValue(e instanceof Error ? e.message : "加载失败") })
      .finally(() => { if (active) busy.setValue(false) })
    return () => { active = false }
  }, [keyword])
  return { comics, busy, error }
}
