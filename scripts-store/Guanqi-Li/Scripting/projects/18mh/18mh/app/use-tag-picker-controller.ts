// App layer (调度): tag groups loading with a shared cache.

import { useEffect, useObservable } from "scripting"
import type { TagGroup } from "../domain/types"
import { fetchTagGroups } from "../services/site-api"
import { tagCache } from "./cache"

export function useTagPickerController(kind: string) {
  const groups = useObservable<TagGroup[]>(tagCache.get(kind) ?? [])
  const loading = useObservable(false)
  useEffect(() => {
    if (groups.value.length) return
    loading.setValue(true)
    void fetchTagGroups(kind).then(parsed => {
      tagCache.set(kind, parsed)
      groups.setValue(parsed)
    }).catch(() => {}).finally(() => loading.setValue(false))
  }, [])
  return { groups: groups.value, loading: loading.value }
}
