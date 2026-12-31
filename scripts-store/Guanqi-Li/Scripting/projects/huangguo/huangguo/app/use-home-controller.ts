// App layer (调度): home sections load-once + refresh.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../domain/format"
import type { HomeData } from "../domain/types"
import { dramaApi } from "../services/drama-api"

export function useHomeController(active: boolean) {
  const data = useObservable<HomeData | null>(null)
  const loading = useObservable(false)
  const error = useObservable("")
  const started = useRef(false)

  async function load() {
    loading.setValue(true)
    error.setValue("")
    try {
      data.setValue(await dramaApi.fetchHome())
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => {
    if (active && !started.current) {
      started.current = true
      void load()
    }
  }, [active])

  return {
    data: data.value,
    loading: loading.value,
    error: error.value,
    onRefresh: () => load(),
    onRetry: () => void load(),
  }
}
