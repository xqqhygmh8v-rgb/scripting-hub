// App layer (调度): rank list selection + loading.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../domain/format"
import type { RankItem } from "../domain/types"
import { dramaApi } from "../services/drama-api"

export function useRankController(active: boolean) {
  const selected = useObservable("hot")
  const items = useObservable<RankItem[]>([])
  const loading = useObservable(false)
  const error = useObservable("")
  const startedKey = useRef("")
  const generation = useRef(0)

  async function load(kind: string) {
    const gen = ++generation.current
    loading.setValue(true)
    error.setValue("")
    try {
      const result = await dramaApi.fetchRanks(kind)
      if (gen === generation.current) items.setValue(result)
    } catch (caught) {
      if (gen === generation.current) error.setValue(errorText(caught))
    } finally {
      if (gen === generation.current) loading.setValue(false)
    }
  }

  useEffect(() => {
    if (active && startedKey.current !== selected.value) {
      startedKey.current = selected.value
      void load(selected.value)
    }
  }, [active, selected.value])

  return {
    selected: selected.value,
    items: items.value,
    loading: loading.value,
    error: error.value,
    showEmpty: !items.value.length && startedKey.current === selected.value,
    onPick: (value: string) => selected.setValue(value),
    onRefresh: () => load(selected.value),
    onRetry: () => void load(selected.value),
  }
}
