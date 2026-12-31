// App layer (调度): home top-tab selection and scroll tracking.

import { useObservable } from "scripting"
import { TOP_TABS } from "../domain/catalog"
import { animate } from "../ui/animation"

export function useHomeTabController() {
  const selected = useObservable(0)
  const visibleId = useObservable<string | null>("top-0")
  const barId = useObservable<string | null>("bar-0")

  function select(index: number) {
    animate(() => selected.setValue(index))
    visibleId.setValue("top-" + index)
    barId.setValue("bar-" + index)
  }

  function track(id: string | number | null) {
    if (typeof id !== "string") return
    const match = /^top-(\d+)$/.exec(id)
    if (!match) return
    const index = Math.min(Math.max(Number(match[1]), 0), TOP_TABS.length - 1)
    selected.setValue(index)
    barId.setValue("bar-" + index)
  }

  return {
    selected: selected.value,
    visibleId: visibleId.value,
    barId: barId.value,
    select,
    onBarScroll: (id: string | number | null) => {
      barId.setValue(typeof id === "string" ? id : null)
    },
    onPageScroll: (id: string | number | null) => {
      visibleId.setValue(typeof id === "string" ? id : null)
      track(id)
    },
    onVisiblePages: (ids: string[] | number[]) => {
      if (ids.length) track(ids[0])
    },
  }
}
