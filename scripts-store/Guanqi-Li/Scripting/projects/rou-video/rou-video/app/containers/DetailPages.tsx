// App containers （调度）: video / series detail pages. Loading,
// episode selection and session wiring live here; rendering is in
// ui/pages/*DetailView.tsx. Opening a detail page never fetches the
// stream — the session only loads on play (see player-session.ts).

import { useEffect, useObservable } from "scripting"
import { errorText } from "../../domain/format"
import { pushForItem } from "../../domain/navigation"
import type { Item, SeriesDetail, VideoDetail } from "../../domain/types"
import { cachedVideoId } from "../../services/player-cache"
import { siteApi } from "../../services/site-api"
import { SeriesDetailView } from "../../ui/pages/SeriesDetailView"
import { VideoDetailView } from "../../ui/pages/VideoDetailView"
import { usePushState } from "../navigation"
import { presentFullscreen } from "../player-actions"
import { usePlayerSession } from "../use-player-session"
import { PushContent } from "./PushContent"

export function VideoDetailPage({ initial }: { initial: Item }) {
  const detail = useObservable<VideoDetail | null>(null)
  const loading = useObservable(false)
  const error = useObservable("")
  const pushState = usePushState()
  const session = usePlayerSession()

  async function load() {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      detail.setValue(await siteApi.videoDetail(initial.id))
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }
  useEffect(() => { void load() }, [])

  const data = detail.value
  session.title = data?.title || initial.title
  session.episodes = []
  session.onEpisodeChange = null
  return <VideoDetailView
    initial={initial}
    data={data}
    loading={loading.value}
    error={error.value}
    session={session}
    onRetry={() => void load()}
    onTag={tag => pushState.onPush({ type: "category", tag })}
    onOpen={item => pushState.onPush(pushForItem(item))}
    onFullscreen={() => void presentFullscreen(session)}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} />} />
}

export function SeriesDetailPage({ initial }: { initial: Item }) {
  const detail = useObservable<SeriesDetail | null>(null)
  const loading = useObservable(false)
  const error = useObservable("")
  const episodeId = useObservable("")
  const pushState = usePushState()
  const session = usePlayerSession()

  async function load() {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      const data = await siteApi.seriesDetail(initial.id)
      detail.setValue(data)
      if (data.episodes.length && !episodeId.value) {
        // 再进同一部剧：缓存播放器停在哪集就恢复哪集，进度保留不重拉。
        const resume = data.episodes.find(ep => ep.id === cachedVideoId())
        episodeId.setValue(resume ? resume.id : data.episodes[0].id)
      }
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }
  useEffect(() => { void load() }, [])

  const data = detail.value
  session.title = data?.title || initial.title
  session.episodes = data?.episodes ?? []
  session.onEpisodeChange = id => episodeId.setValue(id)
  return <SeriesDetailView
    initial={initial}
    data={data}
    loading={loading.value}
    error={error.value}
    episodeId={episodeId.value}
    session={session}
    onRetry={() => void load()}
    onTag={tag => pushState.onPush({ type: "category", tag })}
    onOpen={item => pushState.onPush(pushForItem(item))}
    onPlayEpisode={id => session.playEpisode(id)}
    onFullscreen={() => void presentFullscreen(session)}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} />} />
}
