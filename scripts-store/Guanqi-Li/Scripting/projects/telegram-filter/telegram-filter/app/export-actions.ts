// App layer: channel loading, history export, pause/erase/save
// flows. Checkpoint and paging semantics live in archive.ts /
// exporter.ts (legacy service modules) and are not changed here.

import { Archive } from "../archive"
import {
  PAGE_ROOT, readHistory, saveJsonToDocuments, waitRemaining,
} from "../exporter"
import { saveAvatar } from "../services/local-cache"
import {
  latestExportFor, rememberLatestExport,
} from "../services/latest-export"
import { explain } from "../telegram"
import type { Channel } from "../telegram"
import type { ExporterContext } from "./controller-context"
import { OPERATION_LABEL, closeClient } from "./runtime"

export function createExportActions(ctx: ExporterContext) {
  const { runtime, login, selected, checkpoint } = ctx

  function loadChannels() {
    if (!login) return
    ctx.perform("channels", "无法读取频道，请检查网络后重试。", async () => {
      const wait = waitRemaining(login.account)
      if (wait) {
        ctx.show("info", `Telegram 限速，请等待 ${wait} 秒再刷新。`)
        return
      }
      const controller = new AbortController()
      runtime.channelsWork = controller
      try {
        ctx.statusState.setValue("正在获取频道列表…")
        const client = await ctx.connection(login, controller.signal)
        const found = new Map<string, Channel>()
        let lastPaint = 0
        await client.channels(batch => {
          if (runtime.closing) return
          for (const channel of batch) found.set(channel.id, channel)
          const now = Date.now()
          if (now - lastPaint >= 800) {
            lastPaint = now
            ctx.updateChannels([...found.values()])
          }
        }, controller.signal)
        if (runtime.closing) return
        const latest = [...found.values()]
        ctx.updateChannels(latest)
        if (selected) {
          const updated = latest.find(channel => channel.id === selected.id)
          ctx.selectedState.setValue(updated ?? null)
          if (!updated) ctx.checkpointState.setValue(null)
        }
        try {
          const photo = await client.avatar()
          if (photo) {
            const path = saveAvatar(photo)
            ctx.avatarState.setValue(null)
            ctx.avatarState.setValue(path)
          }
        } catch { /* avatar is optional */ }
        await closeClient(runtime)
        if (controller.signal.aborted) {
          ctx.statusState.setValue(`已取消获取，已找到 ${latest.length} 个频道`)
        } else if (!latest.length) {
          ctx.statusState.setValue("当前账号没有已加入的频道")
        } else {
          ctx.toastPresented.setValue(false)
          ctx.setStatus(`已获取 ${latest.length} 个频道`, true)
        }
      } finally {
        delete runtime.channelsWork
      }
    })
  }

  function select(channel: Channel) {
    if (!login) return
    if (runtime.operation && runtime.operation !== "channels") {
      ctx.show("info", `正在${OPERATION_LABEL[runtime.operation]}，请先完成或取消。`)
      return
    }
    ctx.selectedState.setValue(channel)
    ctx.toastPresented.setValue(false)
    try {
      ctx.checkpointState.setValue(
        new Archive(PAGE_ROOT(), login.account, channel.id).read())
    } catch (error) {
      ctx.checkpointState.setValue(null)
      ctx.show("error", explain(error, "无法读取此频道的本地断点。"))
    }
  }

  function start() {
    if (!login || !selected || runtime.operation) return
    const refetch = !!checkpoint?.complete
    if (refetch) {
      ctx.checkpointState.setValue(
        { version: 1, pages: 0, cursor: 0, count: 0, complete: false })
    }
    ctx.setStatus(refetch ? "正在重新获取聊天记录…" : "正在获取聊天记录…")
    setTimeout(() => ctx.perform("export", "获取中断，已保存的分页可在下次继续。", async () => {
      const controller = new AbortController()
      runtime.work = controller
      try {
        const client = await ctx.connection(login, controller.signal)
        if (controller.signal.aborted) return
        const archive = new Archive(PAGE_ROOT(), login.account, selected.id)
        if (archive.read().complete) {
          // Full re-fetch, not incremental: edited history must be fresh.
          archive.remove()
          ctx.checkpointState.setValue(archive.read())
        }
        await readHistory(client, selected, login.account, archive, controller.signal, (state, wait) => {
          if (runtime.closing) return
          ctx.checkpointState.setValue(state)
          ctx.statusState.setValue(wait
            ? `Telegram 限速，${wait} 秒后自动继续`
            : `正在获取聊天记录…已获取 ${state.count} 条`)
        })
        // Disconnect before announcing: while connected, update traffic
        // starves UI repaint, so progress/completion would be invisible.
        await closeClient(runtime)
        const done = archive.read()
        if (!controller.signal.aborted && done.complete) {
          ctx.checkpointState.setValue(done)
          ctx.setStatus(`获取完成，共 ${done.count} 条`, true)
          ctx.toast(`历史读取完成，共 ${done.count} 条，可以保存了`)
        }
      } catch (error) {
        ctx.setStatus("获取聊天记录失败", true)
        if (!controller.signal.aborted) throw error
      } finally {
        await closeClient(runtime)
        if (controller.signal.aborted && !runtime.closing) {
          ctx.setStatus("已暂停获取", true)
          ctx.show("info", "已暂停，断点已保留，下次可继续。")
        }
        delete runtime.work
      }
    }), 80)
  }

  function pause() {
    runtime.work?.abort()
  }

  function erase() {
    if (!login || !selected) return
    void ctx.performConfirmed("erase", "无法清除本地进度。", {
      title: "清除此频道的导出进度？",
      message: "将删除本机的历史分页和断点。已经保存的导出文件会保留。",
      confirmLabel: "清除",
    }, async () => {
      // Stop a running export first, but never wait forever for it.
      if (runtime.work) {
        runtime.work.abort()
        ctx.show("info", "正在停止导出…")
        const deadline = Date.now() + 10000
        while (runtime.work && Date.now() < deadline && !runtime.closing) {
          await new Promise(resolve => setTimeout(resolve, 100))
        }
        if (runtime.work) throw new Error("导出仍在停止中，请稍后再清除进度。")
      }
      const archive = new Archive(PAGE_ROOT(), login.account, selected.id)
      archive.remove()
      ctx.checkpointState.setValue(archive.read())
      ctx.show("success", "已清除此频道的本地进度。")
    })
  }

  function save() {
    if (!login || !selected) return
    ctx.perform("save", "文件保存失败，请检查剩余空间。", async () => {
      const archive = new Archive(PAGE_ROOT(), login.account, selected.id)
      const file = await saveJsonToDocuments(archive, selected)
      const latest = latestExportFor(file)
      rememberLatestExport(latest)
      ctx.latestState.setValue(latest)
      ctx.toast(`已保存：${file}，已载入筛选`)
      ctx.pageState.setValue("filter")
    })
  }

  return { loadChannels, select, start, pause, erase, save }
}
