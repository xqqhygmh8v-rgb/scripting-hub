// App container （调度）: category page loading, studio search query
// and group expand/collapse state.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../../domain/format"
import type { CategoryData } from "../../domain/types"
import { hideKeyboard } from "../../platform/runtime"
import { siteApi } from "../../services/site-api"
import { animateChange } from "../../ui/animation"
import { CategoryView } from "../../ui/pages/CategoryView"
import { usePushState } from "../navigation"
import { PushContent } from "./PushContent"

export function CategoryPage({ active }: { active: boolean }) {
  const pushState = usePushState()
  const data = useObservable<CategoryData | null>(null)
  const loading = useObservable(false)
  const error = useObservable("")
  const query = useObservable("")
  const expanded = useObservable<Record<string, boolean>>({})
  const started = useRef(false)

  async function load() {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      const parsed = await siteApi.category()
      data.setValue(parsed)
      const initial: Record<string, boolean> = {}
      parsed.groups.slice(0, 2).forEach(group => { initial[group.parent] = true })
      expanded.setValue(initial)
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

  const searching = query.value.trim().length > 0
  return <CategoryView
    cat={data.value}
    loading={loading.value}
    error={error.value}
    query={query.value}
    expanded={expanded.value}
    onRetry={() => void load()}
    onQueryChange={value => query.setValue(value)}
    onSubmitQuery={() => hideKeyboard()}
    onToggleGroup={parent => {
      if (!searching) {
        animateChange(() => {
          expanded.setValue({
            ...expanded.value,
            [parent]: !expanded.value[parent],
          })
        })
      }
    }}
    onOpenTag={(tag, order) =>
      pushState.onPush({ type: "category", tag, order })}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} />} />
}
