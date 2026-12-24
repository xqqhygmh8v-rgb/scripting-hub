import { AppEvents, Script, type ScenePhase } from "scripting"
import { buildEmulatorHtml } from "./emulator-html"
import {
  deleteRom,
  backupBattery,
  ensureDirectories,
  exportSave,
  getBatteryInfo,
  getRomMeta,
  importRomFromPicker,
  importSave,
  listRoms,
  listSaveStates,
  loadCheats,
  loadPrefs,
  loadSaveBase64,
  readRomChunk,
  readSaveState,
  readStatePreview,
  releaseRomCache,
  removeSaveState,
  saveBatteryBase64,
  saveCheats,
  savePrefs,
  triggerHaptic,
  writeSaveState,
} from "./storage-bridge"

async function main() {
  let controller: WebViewController | null = null
  const onScenePhase = (phase: ScenePhase) => {
    if (phase === "inactive") return
    void controller?.evaluateJavaScript(
      `window.__DELTA_SCENE__?.(${phase === "background"}); return true`
    ).catch(() => {})
  }

  try {
    await ensureDirectories()

    controller = new WebViewController({
      allowsInlineMediaPlayback: true,
      mediaTypesRequiringUserActionForPlayback: "none",
      dataDetectorTypes: ["none"],
      settings: {
        isScrollEnabled: false,
        bounces: false,
        showsHorizontalScrollIndicator: false,
        showsVerticalScrollIndicator: false,
        allowsBackForwardNavigationGestures: false,
        allowsLinkPreview: false,
        backgroundColor: "#000000",
        underPageBackgroundColor: "#000000",
      },
    })

    await controller.addScriptMessageHandler("listRoms", async () => {
      return await listRoms()
    })

    await controller.addScriptMessageHandler("importRom", async () => {
      return await importRomFromPicker()
    })

    await controller.addScriptMessageHandler("deleteRom", async (params: { fileName: string }) => {
      if (!(await Dialog.confirm({
        title: "删除游戏？",
        message: "将删除游戏文件，保留游戏内存档和即时存档。",
        confirmLabel: "删除",
        cancelLabel: "取消",
      }))) return { cancelled: true }
      return await deleteRom(params?.fileName || "")
    })

    await controller.addScriptMessageHandler("getRomMeta", async (params: { fileName: string }) => {
      return await getRomMeta(params?.fileName || "")
    })

    await controller.addScriptMessageHandler(
      "readRomChunk",
      async (params: { fileName: string; offset: number; length: number }) => {
        return await readRomChunk(params?.fileName || "", params?.offset || 0, params?.length || 0)
      }
    )

    await controller.addScriptMessageHandler("releaseRomCache", () => {
      releaseRomCache()
      return { ok: true }
    })

    await controller.addScriptMessageHandler("loadSave", async (params: { gameId: string }) => {
      return await loadSaveBase64(params?.gameId || "")
    })

    await controller.addScriptMessageHandler("getSaves", async ({ fileName, gameId }: {
      fileName: string
      gameId: string
    }) => ({
      battery: await getBatteryInfo(gameId),
      backup: await getBatteryInfo(gameId, true),
      ...await listSaveStates(fileName),
    }))

    await controller.addScriptMessageHandler("writeState", async (params: {
      fileName: string
      romDigest: string
      base64: string
      preview: string
      automatic?: boolean
    }) => ({
      id: await writeSaveState(params.fileName, params.romDigest, params.base64, params.preview, params.automatic),
    }))

    await controller.addScriptMessageHandler("readState", async ({ fileName, id, romDigest, gameId }: {
      fileName: string
      id: string
      romDigest: string
      gameId: string
    }) => {
      const base64 = await readSaveState(fileName, id, romDigest)
      await backupBattery(gameId)
      return { base64 }
    })

    await controller.addScriptMessageHandler("statePreview", async ({ fileName, id }: {
      fileName: string
      id: string
    }) => ({ base64: await readStatePreview(fileName, id) }))

    await controller.addScriptMessageHandler("removeState", async ({ fileName, id }: {
      fileName: string
      id: string
    }) => {
      if (!(await Dialog.confirm({
        title: "删除即时存档？",
        message: "删除后将无法回到这次保存的画面。",
        confirmLabel: "删除",
        cancelLabel: "取消",
      }))) return { cancelled: true }
      await removeSaveState(fileName, id)
      return { ok: true }
    })

    await controller.addScriptMessageHandler(
      "saveBattery",
      async (params: { gameId: string; base64: string }) => {
        return await saveBatteryBase64(params?.gameId || "", params?.base64 || "")
      }
    )

    await controller.addScriptMessageHandler(
      "exportSave",
      async (params: { gameId: string; displayName?: string; backup?: boolean }) => {
        return await exportSave(params?.gameId || "", params?.displayName, params?.backup)
      }
    )

    await controller.addScriptMessageHandler("importSave", async (params: { gameId: string }) => {
      return await importSave(params?.gameId || "")
    })

    await controller.addScriptMessageHandler("loadCheats", (params: { gameId: string }) => {
      return { code: loadCheats(params?.gameId || "") }
    })

    await controller.addScriptMessageHandler(
      "saveCheats",
      (params: { gameId: string; code: string }) => {
        saveCheats(params?.gameId || "", params?.code || "")
        return { ok: true }
      }
    )

    await controller.addScriptMessageHandler("getPrefs", () => {
      return loadPrefs()
    })

    await controller.addScriptMessageHandler("setPrefs", (patch: Record<string, unknown>) => {
      return savePrefs(patch || {})
    })

    await controller.addScriptMessageHandler("haptic", (params: { style?: string }) => {
      triggerHaptic(params?.style)
      return { ok: true }
    })

    await controller.addScriptMessageHandler("closeApp", () => {
      controller?.dismiss()
      return { ok: true }
    })

    const html = buildEmulatorHtml(loadPrefs())
    if (!(await controller.loadHTML(html, "https://delta-gba.local/"))) {
      throw new Error("无法打开模拟器页面。")
    }
    AppEvents.scenePhase.addListener(onScenePhase)
    await controller.present({
      fullscreen: true,
      navigationTitle: "Delta GBA",
    })

    try {
      await controller.callAsyncJavaScript("return await window.__DELTA_CHECKPOINT__?.()")
    } catch {
      // Closing the host can remove the document before JavaScript runs.
    }
  } catch (err) {
    console.error("[Delta GBA] Startup error:", err)
    try {
      await Dialog.alert({
        title: "Delta GBA 启动失败",
        message: String(err),
      })
    } catch {
      // Ignore if Dialog is unavailable.
    }
  } finally {
    AppEvents.scenePhase.removeListener(onScenePhase)
    releaseRomCache()
    controller?.dispose()
    Script.exit()
  }
}

main()
