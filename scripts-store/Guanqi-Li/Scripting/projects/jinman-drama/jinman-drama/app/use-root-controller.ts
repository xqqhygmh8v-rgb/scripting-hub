// App layer (调度): tab selection, notice banner, settings flow.

import { useObservable } from "scripting"
import { runtime } from "../platform/runtime"
import { clearImageCache } from "../services/image-loader"

export function useRootController() {
  const selection = useObservable<number>(0)
  const notice = useObservable("")

  async function openSettings() {
    const choice = await runtime.Dialog?.actionSheet({
      title: "设置 · 版本 2.0.2",
      actions: [{ label: "清理图片缓存", destructive: true }],
    })
    if (choice === 0) {
      await clearImageCache()
      notice.setValue("图片缓存已清理")
      setTimeout(() => notice.setValue(""), 2500)
    }
  }

  return {
    selection,
    notice: notice.value,
    openSettings: () => void openSettings(),
  }
}
