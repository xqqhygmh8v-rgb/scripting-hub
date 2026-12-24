import { Script } from "scripting"
import { DEFAULT_SAVE, SAVE_STORAGE_KEY } from "./game-config"
import { buildGameHtml } from "./game-html"

function loadInitialSave(): string {
  try {
    const saved = Storage.get<string>(SAVE_STORAGE_KEY)
    if (typeof saved === "string" && saved.trim().startsWith("{")) {
      JSON.parse(saved)
      return saved
    }
  } catch {
    // Fallback to default save when storage is empty or corrupted.
  }
  return JSON.stringify(DEFAULT_SAVE)
}

function persistSave(raw: unknown): void {
  if (typeof raw !== "string" || !raw.trim().startsWith("{")) return
  try {
    JSON.parse(raw)
    Storage.set(SAVE_STORAGE_KEY, raw)
  } catch {
    // Ignore malformed payload.
  }
}

async function main() {
  const controller = new WebViewController()
  const html = buildGameHtml(loadInitialSave())

  try {
    await controller.loadHTML(html)
    await controller.present({
      fullscreen: true,
      navigationTitle: "坦克塔防 HD",
    })

    try {
      const latest = await controller.evaluateJavaScript(
        "return typeof window.__EXPORT_SAVE__ === 'function' ? window.__EXPORT_SAVE__() : null"
      )
      persistSave(latest)
    } catch {
      // WebView may already be torn down after dismissal; localStorage fallback remains active.
    }
  } finally {
    Script.exit()
  }
}

main()
