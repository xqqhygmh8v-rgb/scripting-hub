// App layer (调度): detail loading and episode switching flow.

import { useEffect, useObservable } from "scripting"
import { errorText } from "../domain/format"
import type { DetailData, Episode, Item } from "../domain/types"
import { fetchDetail } from "../services/drama-api"
import { imageLoader } from "../services/image-loader"
import { playerFactory } from "../services/player"
import type { DetailViewProps } from "../ui/pages/DetailView"

export function useDetailController(initial: Item): DetailViewProps {
  const detail = useObservable<DetailData | null>(null)
  const loading = useObservable(false)
  const error = useObservable("")
  const episodeNo = useObservable(1)
  const stream = useObservable("")

  async function load() {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    try {
      const data = await fetchDetail(initial)
      detail.setValue(data)
      stream.setValue(data.stream)
      if (data.episodes.length) episodeNo.setValue(data.episodes[0].no)
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => { void load() }, [])

  return {
    initial,
    detail: detail.value,
    loading: loading.value,
    error: error.value,
    episodeNo: episodeNo.value,
    stream: stream.value,
    loader: imageLoader,
    playerFactory,
    onRetry: () => void load(),
    onSelectEpisode: (episode: Episode) => {
      episodeNo.setValue(episode.no)
      stream.setValue(episode.stream)
    },
  }
}
