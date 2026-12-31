// App layer (调度): detail loading, episode selection, and the
// play flow (resolve -> fullscreen -> error dialog). Rendering
// lives in ui/pages/DetailView; playback in services/player-session.

import { useEffect, useObservable } from "scripting"
import { errorText } from "../domain/format"
import type { DetailData, EpisodeItem, VideoItem } from "../domain/types"
import { runtime } from "../platform/runtime"
import { dramaApi } from "../services/drama-api"
import { playInFullscreen, usePlayerSession } from "./player-actions"

export function useDetailController(initial: VideoItem) {
  const data = useObservable<DetailData | null>(null)
  const loading = useObservable(true)
  const error = useObservable("")
  const session = usePlayerSession()
  const selectedEpisode = useObservable(
    session.videoId.startsWith(initial.id + ":")
      ? session.videoId
      : initial.id + ":1",
  )
  const lastPlayed = useObservable<string | null>(null)
  const playError = useObservable("")
  const resolving = useObservable<string | null>(null)
  const introExpanded = useObservable(false)

  session.workId = initial.id
  session.title = data.value?.title || initial.title
  session.episodes = (data.value?.episodes || [{ no: 1, locked: false }])
    .map(episode => ({
      id: initial.id + ":" + episode.no,
      no: episode.no,
      locked: episode.locked,
    }))
  session.onEpisodeChange = id => selectedEpisode.setValue(id)

  async function load() {
    loading.setValue(true)
    error.setValue("")
    try {
      data.setValue(await dramaApi.fetchDetail(initial.id))
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => { void load() }, [])

  async function play(id: string, episode: EpisodeItem) {
    if (resolving.value) return
    if (episode.locked) {
      playError.setValue("第" + episode.no + "集已锁定")
      return
    }
    playError.setValue("")
    selectedEpisode.setValue(id)
    resolving.setValue(id)
    let ok = false
    try {
      ok = await playInFullscreen(session, id)
    } catch (caught) {
      session.error = caught instanceof Error ? caught.message : "视频加载失败"
    }
    resolving.setValue(null)
    if (ok) {
      lastPlayed.setValue(id)
    } else {
      const message = session.error || "视频加载失败，请重试"
      playError.setValue(message)
      try {
        await runtime.Dialog?.alert({
          title: "视频加载失败", message, buttonLabel: "知道了",
        })
      } catch { /* ignore */ }
    }
  }

  return {
    detail: data.value,
    loading: loading.value,
    error: error.value,
    selectedEpisode: selectedEpisode.value,
    lastPlayed: lastPlayed.value,
    playError: playError.value,
    resolving: resolving.value,
    introExpanded: introExpanded.value,
    onRetry: () => void load(),
    onPlay: (id: string, episode: EpisodeItem) => void play(id, episode),
    onToggleIntro: () => introExpanded.setValue(!introExpanded.value),
  }
}
