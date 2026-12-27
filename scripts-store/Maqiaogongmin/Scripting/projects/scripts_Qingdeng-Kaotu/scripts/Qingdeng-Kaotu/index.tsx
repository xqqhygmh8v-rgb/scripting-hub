import { Script } from "scripting"
import { GAME_ASSETS } from "./assets"
import { GAME_VOICES } from "./voices"
import { GAME_BGM } from "./bgm"
import { GAME_SFX } from "./sfx"
import { GAME_HURT_PORTRAITS } from "./portraits-hurt"
import { GAME_CLASS_ASSETS } from "./class-assets"
import { GAME_CHAPTER2_ASSETS } from "./chapter2-assets"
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

async function main() {
  const initialSave = loadSavedPayload()
  const html = buildGameHtml({
    assets: { ...GAME_ASSETS, ...GAME_VOICES, ...GAME_BGM, ...GAME_SFX, ...GAME_HURT_PORTRAITS, ...GAME_CLASS_ASSETS, ...GAME_CHAPTER2_ASSETS },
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
