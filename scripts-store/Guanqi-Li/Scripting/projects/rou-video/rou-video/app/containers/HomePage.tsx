// App container （调度）: home page loading (first activation only)
// and "更多" routing into list pages.

import { useEffect, useObservable, useRef } from "scripting"
import { errorText } from "../../domain/format"
import { pushForItem } from "../../domain/navigation"
import type { HomeData, HomeSection } from "../../domain/types"
import { siteApi } from "../../services/site-api"
import { HomeView } from "../../ui/pages/HomeView"
import { usePushState } from "../navigation"
import { PushContent } from "./PushContent"

export function HomePage({ active }: { active: boolean }) {
  const data = useObservable<HomeData | null>(null)
  const loading = useObservable(false)
  const error = useObservable("")
  const pushState = usePushState()
  const started = useRef(false)

  async function load() {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      data.setValue(await siteApi.home())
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

  function openMore(section: HomeSection) {
    const path = section.morePath
    if (!path) return
    if (path.startsWith("/series")) {
      const tag = path.includes("tag=")
        ? decodeURIComponent(path.split("tag=")[1].split("&")[0]) : ""
      pushState.onPush({
        type: "seriesList", tag,
        fresh: path.includes("f=fresh"), title: section.title,
      })
    } else if (path.startsWith("/t/")) {
      const tag = decodeURIComponent(path.slice(3).split("?")[0])
      pushState.onPush({ type: "category", tag })
    } else {
      pushState.onPush({
        type: "videoList",
        order: path.includes("order=likeCount") ? "likeCount" : "createdAt",
        title: section.title,
      })
    }
  }

  return <HomeView
    home={data.value}
    loading={loading.value}
    error={error.value}
    onRetry={() => void load()}
    onOpen={item => pushState.onPush(pushForItem(item))}
    onMore={openMore}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} />} />
}
