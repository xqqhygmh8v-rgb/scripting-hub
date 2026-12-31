// Service: native side of the WebView reader. The reader page
// (legacy reader.ts HTML) asks for chapter content, reports
// progress, and asks to close through this bridge.

import { errorText } from "../domain/format"
import type { Chapter, Item } from "../domain/types"
import { runtime, type WebController } from "../platform/runtime"
import { readerHtml } from "../reader"
import { saveProgress } from "./progress"
import { fetchChapter, getBase } from "./site-api"

export function createReaderController(): WebController {
  return new runtime.WebViewController!()
}

/**
 * Register the reader message handler and load the reader page.
 * Returns the detach function (stops replies, disposes controller).
 */
export function attachReader(controller: WebController, options: {
  item: Item
  chapters: Chapter[]
  chapter: Chapter
  onBack: () => void
}): () => void {
  const { item, chapters, chapter, onBack } = options
  let alive = true
  void (async () => {
    await controller.addScriptMessageHandler("reader", async (raw: unknown) => {
      const msg = raw as { id?: string; op?: string; n?: number }
      let result: unknown = { ok: true }
      try {
        if (msg.op === "chapter") {
          const target = chapters.find(entry => entry.n === msg.n)
          if (!target) throw new Error("章节不存在")
          result = await fetchChapter(item, target)
        } else if (msg.op === "progress") {
          const target = chapters.find(entry => entry.n === msg.n)
          if (target) saveProgress(item, target)
        } else if (msg.op === "close") {
          onBack()
        }
      } catch (caught) {
        result = { error: errorText(caught) }
      }
      if (alive && msg.id) {
        try {
          await controller.evaluateJavaScript(
            `window.__reply(${JSON.stringify(msg.id)}, ${JSON.stringify(result)}); return true`)
        } catch { /* page gone */ }
      }
      return true
    })
    const current = Math.max(0, chapters.findIndex(entry => entry.n === chapter.n))
    await controller.loadHTML(readerHtml({
      title: item.title,
      kind: item.kind,
      chapters: chapters.map(entry => ({ n: entry.n, label: entry.label })),
      current,
    }), getBase())
  })()
  return () => {
    alive = false
    try { controller.dispose() } catch { /* ignore */ }
  }
}

