// App layer （调度）: pushed-page state inside a tab stack.
// Popping pauses the cached player (progress is kept for re-entry):
// 真正 pop 返回（右滑完成/点返回）才触发 onChanged(false)，全屏进出
// 不触发、滑一半取消不触发。组件卸载清理真机没触发暂停（详情内容被
// 导航保留），改在这里暂停缓存播放器，只暂停不释放，保留进度和
// 不重拉。各页共用，pop 任何推入页时暂停都无害；从相关视频返回旧
// 详情时暂停的是相关视频播放器。

import { useObservable } from "scripting"
import type { Push } from "../domain/navigation"
import { pauseCachedPlayer } from "../services/player-cache"

export function usePushState() {
  const push = useObservable<Push | null>(null)
  return {
    push: push.value,
    pushPresented: push.value != null,
    onPushPresentedChange: (presented: boolean) => {
      if (!presented) {
        pauseCachedPlayer()
        push.setValue(null)
      }
    },
    onPush: (next: Push) => push.setValue(next),
  }
}
