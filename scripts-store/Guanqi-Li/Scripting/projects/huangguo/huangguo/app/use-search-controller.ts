// App layer (调度): search query/submitted/sort state and
// hot-tag loading. The paged results reuse usePagedCards.

import { useEffect, useObservable } from "scripting"
import { hideKeyboard } from "../platform/runtime"
import { dramaApi } from "../services/drama-api"

export function useSearchController(active: boolean) {
  const query = useObservable("")
  const submitted = useObservable("")
  const sort = useObservable("")
  const hotTags = useObservable<string[]>([])

  useEffect(() => {
    if (!active || hotTags.value.length) return
    dramaApi.fetchHome().then(home =>
      hotTags.setValue(home.tags.map(tag => tag.name))).catch(() => {})
  }, [active])

  return {
    query: query.value,
    submitted: submitted.value,
    sort: sort.value,
    hotTags: hotTags.value,
    onQueryChange: (value: string) => query.setValue(value),
    onSubmit: () => {
      hideKeyboard()
      submitted.setValue(query.value.trim())
    },
    onClear: () => {
      query.setValue("")
      submitted.setValue("")
    },
    onPickSort: (value: string) => sort.setValue(value),
    onPickHotTag: (name: string) => {
      query.setValue(name)
      submitted.setValue(name)
    },
  }
}
