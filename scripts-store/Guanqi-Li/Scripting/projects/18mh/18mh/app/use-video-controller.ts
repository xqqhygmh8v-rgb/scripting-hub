// App layer (调度): stream resolution flow for the detail page.
// The player session itself is created by the UI through the
// PlayerFactory contract once a stream URL exists.

import { useEffect, useObservable } from "scripting"
import { errorText } from "../domain/format"
import type { Detail, Item } from "../domain/types"
import { playerFactory } from "../services/player"
import { resolveStream } from "../services/site-api"
import type { VideoBlockProps } from "../ui/components/VideoBlock"

export function useVideoController(
  item: Item, detail: Detail,
): VideoBlockProps {
  const stream = useObservable(detail.stream)
  const resolving = useObservable(!!detail.playScript && !detail.stream)
  const diag = useObservable(detail.playScript ? "" : "详情页没解析到播放脚本")

  useEffect(() => {
    let alive = true
    if (!detail.stream && detail.playScript) {
      void (async () => {
        try {
          const result = await resolveStream(item, detail)
          if (alive && result.stream) stream.setValue(result.stream)
          else if (alive) diag.setValue(result.diag)
        } catch (caught) {
          if (alive) diag.setValue(`播放脚本请求失败：${errorText(caught)}`)
        }
        if (alive) resolving.setValue(false)
      })()
    }
    return () => { alive = false }
  }, [detail.playScript])

  return {
    stream: stream.value,
    resolving: resolving.value,
    diag: diag.value,
    playerFactory,
  }
}
