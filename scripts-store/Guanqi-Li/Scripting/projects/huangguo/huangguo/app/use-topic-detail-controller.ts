// App layer (调度): topic detail loading.

import { useEffect, useObservable } from "scripting"
import { errorText } from "../domain/format"
import type { VideoItem } from "../domain/types"
import { dramaApi } from "../services/drama-api"

export function useTopicDetailController(path: string) {
  const data = useObservable<{ title: string; items: VideoItem[] } | null>(null)
  const loading = useObservable(true)
  const error = useObservable("")

  async function load() {
    loading.setValue(true)
    error.setValue("")
    try {
      data.setValue(await dramaApi.fetchTopicDetail(path))
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => { void load() }, [])

  return {
    data: data.value,
    loading: loading.value,
    error: error.value,
    onRefresh: () => load(),
    onRetry: () => void load(),
  }
}
