import { Script } from "scripting"
import { media } from "./media"
import { GAME_DATA } from "./game-data"
import { buildGameHtml } from "./game-html"

const SAVE_STORAGE_KEY = "qingdeng_kaotu_save_v1"

function loadSavedPayload(): string | null {
  try {
    const raw = Storage.get<string>(SAVE_STORAGE_KEY)
    return typeof raw === "string" && raw.trim().length > 0 ? raw : null
  } catch {
    return null
  }
}

function savePayload(raw: string | null) {
  if (!raw || raw.trim().length === 0) return
  try {
    Storage.set(SAVE_STORAGE_KEY, raw)
  } catch {
    // Ignore storage write errors on host
  }
}

async function loadAssets() {
  const bytes = await FileManager.readAsData(Script.directory + "/media.bin")
  const assets: Record<string, string> = {}
  let offset = 0
  for (const [key, prefix, length] of media) {
    assets[key] = prefix + bytes.slice(offset, offset + length).toBase64String()
    offset += length
  }
  return assets
}

async function main() {
  const initialSave = loadSavedPayload()
  const html = buildGameHtml({
    assets: await loadAssets(),
    data: GAME_DATA,
    initialSave,
  })

  const controller = new WebViewController()
  let lastSaved = initialSave

  try {
    await controller.loadHTML(html)
    await controller.present({
      fullscreen: true,
    })
  } finally {
    try {
      const exported = await controller.evaluateJavaScript(
        "return typeof window.__EXPORT_SAVE__ === 'function' ? window.__EXPORT_SAVE__() : null"
      )
      if (typeof exported === "string" && exported.length > 0 && exported !== lastSaved) {
        lastSaved = exported
        savePayload(exported)
      }
    } catch {
      // WebView may already be torn down on dismiss
    }
    Script.exit()
  }
}

main()
