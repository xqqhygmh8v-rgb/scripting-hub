// App container: detail page wiring (controller + push state).

import { Script } from "scripting"
import type { VideoItem } from "../../domain/types"
import { imageLoader } from "../../services/image-loader"
import { DetailView } from "../../ui/pages/DetailView"
import { useDetailController } from "../use-detail-controller"
import { usePushState } from "../navigation"
import { PushContent } from "./PushContent"

export function DetailPage({ initial }: { initial: VideoItem }) {
  const pushState = usePushState()
  const state = useDetailController(initial)
  return <DetailView
    {...state}
    initial={initial}
    loader={imageLoader}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} />}
    onPush={pushState.onPush}
    onExit={() => Script.exit()}
  />
}
