// App layer (调度): home sections loading flow.
// First load happens when the tab first becomes active; an epoch
// bump (domain change / cache clear) reloads it.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../domain/format"
import type { Item, Kind } from "../domain/types"
import { imageLoader } from "../services/image-loader"
import { fetchHome } from "../services/site-api"
import type { HomeViewProps } from "../ui/pages/HomeView"
import { homeCache } from "./cache"

export function useHomeController(
  active: boolean,
  epoch: number,
  onOpenItem: (item: Item) => void,
): HomeViewProps {
  const sections = useObservable<{ kind: Kind; items: Item[] }[]>(homeCache.sections)
  const loading = useObservable(false)
  const settledY = useObservable(0)
  const error = useObservable("")
  const started = useRef(homeCache.sections.length > 0)
  const lastEpoch = useRef(epoch)

  async function load() {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      sections.setValue(await fetchHome())
      homeCache.sections = sections.value
      if (!sections.value.length) error.setValue("没有解析到内容，站点可能改版了")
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

  useEffect(() => {
    if (epoch !== lastEpoch.current) {
      lastEpoch.current = epoch
      if (started.current) void load()
    }
  }, [epoch])

  return {
    sections: sections.value,
    loading: loading.value,
    error: error.value,
    settledY: settledY.value,
    loader: imageLoader,
    onOpenItem,
    onRetry: () => void load(),
    onScrollY: y => settledY.setValue(y),
  }
}
