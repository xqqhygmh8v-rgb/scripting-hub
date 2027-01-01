// App container: detail page wiring (controller + push state).
// 右上角退出 = 关闭整个脚本：用根层 TabShell 的 dismiss 关掉
// 整个呈现界面，入口 finally 再 Script.exit。详情页自己
// useDismiss 只会 pop 回主界面（那是左上角返回的事）；界面还
// 呈现着时直接 Script.exit 则点了没反应（真机反馈）。

import { Navigation } from "scripting"
import type { VideoItem } from "../../domain/types"
import { imageLoader } from "../../services/image-loader"
import { DetailView } from "../../ui/pages/DetailView"
import { useDetailController } from "../use-detail-controller"
import { usePushState } from "../navigation"
import { PushContent } from "./PushContent"

export function DetailPage({ initial, onExit }: {
  initial: VideoItem; onExit: () => void
}) {
  const dismiss = Navigation.useDismiss()
  const pushState = usePushState()
  const state = useDetailController(initial)
  return <DetailView
    {...state}
    initial={initial}
    loader={imageLoader}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} onExit={onExit} />}
    onPush={pushState.onPush}
    onExit={onExit}
    onBack={() => dismiss()}
  />
}
