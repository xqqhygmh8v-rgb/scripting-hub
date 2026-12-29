import { Intent, Script } from "scripting"
import { analyze, hasConfiguredAI } from "./lib/ai"
import { parseLocalText } from "./lib/local-parse"
import { mayManageRecords } from "./lib/natural"
import { loadDB } from "./lib/store"
import { prepareRecordedItemsWithImageData, recordPreparedItems } from "./lib/recording-service"
import { UserError, userMessage } from "./lib/ui-message"
import type { Item } from "./lib/types"

function resultLine(item: Item): string {
  if (item.dueAt == null) return item.title
  const date = new Date(item.dueAt)
  if (!Number.isFinite(date.getTime())) return item.title
  const label = item.allDay || item.dateOnly
    ? date.toLocaleDateString() + (item.allDay ? " 全天" : "")
    : date.toLocaleString()
  return `${item.title}  ${label}`
}

async function run() {
  let db: ReturnType<typeof loadDB>
  try { db = loadDB() } catch(e) { Script.exit(Intent.text(userMessage(e, "暂时无法读取记录，请打开「记得」查看"))); return }
  try {
    const texts = Intent.textsParameter ?? []
    const sharedText = texts.join("\n").trim()
    const shortcut = Intent.shortcutParameter
    const text = sharedText || (shortcut?.type === "text" ? shortcut.value.trim() : "")
    const imagePaths = Intent.imagePathsParameter ?? []
    if (imagePaths.length > 1) {
      Script.exit(Intent.text("一次请分享一张图片"))
      return
    }
    let data: Data | undefined
    let b64: string | undefined
    if (imagePaths.length) {
      try {
        data = UIImage.fromFile(imagePaths[0])?.toJPEGData(0.8) ?? undefined
        b64 = data?.size ? data.toBase64String() : undefined
      } catch { /* All image access failures use one actionable message. */ }
      if (!b64) throw new UserError("暂时无法读取图片，请重新选择")
    }

    if (!text && !b64) {
      Script.exit(Intent.text("没有收到文字或图片"))
      return
    }

    // 未配置 AI 时支持纯文字本地记录；配置 AI 后统一走智能识别。
    let parsed
    if (!hasConfiguredAI(db.settings)) {
      if (b64) {
        Script.exit(Intent.text("识别图片需要先在设置中配置 AI 服务"))
        return
      }
      if (mayManageRecords(text)) {
        Script.exit(Intent.text("请打开「记得」，在列表或详情中操作这条记录。"))
        return
      }
      parsed = parseLocalText(text, db.settings)
    } else {
      parsed = await analyze({ text, imageBase64: b64 }, db.settings)
    }
    if (parsed.length === 0) {
      Script.exit(Intent.text("没识别出可记录的内容"))
      return
    }
    const result = await recordPreparedItems(prepareRecordedItemsWithImageData(parsed, text || "（截图）", data))
    const sections = ["已记录", ...result.items.map(resultLine)]
    if (result.warnings.length) sections.push("", ...result.warnings)
    Script.exit(Intent.text(sections.join("\n")))
  } catch (e) {
    Script.exit(Intent.text(userMessage(e, "这次没能记录，请重试")))
  }
}

run()
