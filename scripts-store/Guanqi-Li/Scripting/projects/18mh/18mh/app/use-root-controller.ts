// App layer (调度): tab selection, detail presentation, tag jumps,
// notice banner, and the settings flow (domain edit / cache clear).
// An epoch bump tells pages to reload after domain or cache changes.

import { useObservable } from "scripting"
import { TABS } from "../domain/tabs"
import type { Item, TabKey } from "../domain/types"
import { runtime } from "../platform/runtime"
import { clearImageCache } from "../services/image-loader"
import { getBase, setBase } from "../services/site-api"
import { pageCache, pendingTagRef } from "./cache"

export function useRootController() {
  const selection = useObservable<TabKey>("home")
  const dragIndex = useObservable<number | null>(null)
  const epoch = useObservable(0)
  const resetSignal = useObservable(0)
  const notice = useObservable("")
  const detailItem = useObservable<Item | null>(null)

  async function openSettings() {
    const choice = await runtime.Dialog?.actionSheet({
      title: "设置 · 版本 2.0.3",
      actions: [
        { label: "修改站点域名" },
        { label: "清理图片缓存", destructive: true },
      ],
    })
    if (choice === 0) await editBase()
    else if (choice === 1) {
      await clearImageCache()
      epoch.setValue(epoch.value + 1)
      notice.setValue("图片缓存已清理，正在重新加载")
    }
  }

  async function editBase() {
    const value = await runtime.Dialog?.prompt({
      title: "站点域名",
      message: "站点换域名时改这里，例如 https://18mh.net",
      defaultValue: getBase(),
      confirmLabel: "保存",
      cancelLabel: "取消",
    })
    if (value == null) return
    const clean = value.trim().replace(/\/$/, "")
    if (!/^https?:\/\/[^\s/]+/.test(clean)) {
      notice.setValue("域名格式不对，没有保存")
      return
    }
    setBase(clean)
    epoch.setValue(epoch.value + 1)
    notice.setValue("域名已保存，正在重新加载")
  }

  const activeIndex = Math.max(
    0, TABS.findIndex(tab => tab.key === selection.value))

  return {
    activeTab: TABS[activeIndex],
    activeIndex,
    shownIndex: dragIndex.value ?? activeIndex,
    epoch: epoch.value,
    resetSignal: resetSignal.value,
    notice: notice.value,
    detailItem: detailItem.value,
    openDetail: (item: Item) => detailItem.setValue(item),
    setDetailItem: (item: Item | null) => detailItem.setValue(item),
    onTagJump: (kind: string, tag: string) => {
      detailItem.setValue(null)
      setTimeout(() => {
        pendingTagRef.current = { kind, label: tag }
        pageCache.delete(kind)
        selection.setValue(kind as TabKey)
        epoch.setValue(epoch.value + 1)
      }, 350)
    },
    onPickBar: (index: number) => selection.setValue(TABS[index].key),
    onDragBar: (index: number) => dragIndex.setValue(index),
    onDragBarEnd: (index: number) => {
      dragIndex.setValue(null)
      selection.setValue(TABS[index].key)
    },
    onResetFilters: () => resetSignal.setValue(resetSignal.value + 1),
    openSettings: () => void openSettings(),
  }
}
