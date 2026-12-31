import { Navigation, useEffect, useObservable, useRef } from "scripting"
import { fetchJMAccountPage } from "../jm-account"
import type { AccountListKind, AccountPage } from "../jm-account-parser"
import type { OnlineComic } from "../types"

// Scheduling for one account list (favourites / watch history): paging state,
// retry target and stale-write guard. Rendering lives in ui/AccountListView.
export function useAccountListController(props: { kind: AccountListKind; initial: AccountPage; onOpen: (comic: OnlineComic) => void }) {
  const result = useObservable(props.initial)
  const busy = useObservable(false)
  const error = useObservable("")
  const paths = useRef<string[]>([""])
  const retryPage = useRef(props.initial.page)
  const active = useRef(true)
  const dismiss = Navigation.useDismiss()
  const load = async (page: number): Promise<void> => {
    if (!active.current || busy.value) return
    retryPage.current = page
    busy.setValue(true); error.setValue("")
    try {
      const path = page === 1 ? undefined : paths.current[page - 1]
      if (page > 1 && !path) throw new Error("没有下一页")
      const next = await fetchJMAccountPage(props.kind, path, page)
      if (!active.current) return
      result.setValue(next)
      paths.current = paths.current.slice(0, page)
      if (next.nextPath) paths.current[page] = next.nextPath
    } catch (e) { if (active.current) error.setValue(e instanceof Error ? e.message : "加载失败") }
    finally { if (active.current) busy.setValue(false) }
  }
  useEffect(() => { active.current = true; if (props.initial.nextPath) paths.current[1] = props.initial.nextPath; return () => { active.current = false } }, [])
  return { kind: props.kind, onOpen: props.onOpen, result, busy, error, dismiss, load, retry: () => load(retryPage.current) }
}
export type AccountListController = ReturnType<typeof useAccountListController>
