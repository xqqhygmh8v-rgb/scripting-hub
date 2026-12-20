// ============================================================
// 订阅 hooks — 只在数据写入时刷新，读取走 StorageManager 内存缓存
// ============================================================

import { useEffect, useState } from "scripting"
import { StorageManager } from "../storage/StorageManager"
import { MangaInfo, CommunitySourceItem, GeneralSettings } from "../types/index"

export function useLibrary(): MangaInfo[] {
  const [library, setLibrary] = useState<MangaInfo[]>(() => StorageManager.getLibrary())
  useEffect(() => {
    const update = () => setLibrary(StorageManager.getLibrary())
    update()
    return StorageManager.subscribe(update)
  }, [])
  return library
}

export function useGeneralSettings(): GeneralSettings {
  const [settings, setSettings] = useState<GeneralSettings>(() => StorageManager.getGeneralSettings())
  useEffect(() => {
    const update = () => setSettings(StorageManager.getGeneralSettings())
    update()
    return StorageManager.subscribe(update)
  }, [])
  return settings
}

export function useExternalSources(): CommunitySourceItem[] {
  const [sources, setSources] = useState<CommunitySourceItem[]>(() => StorageManager.getExternalSources())
  useEffect(() => {
    const update = () => setSources(StorageManager.getExternalSources())
    update()
    return StorageManager.subscribe(update)
  }, [])
  return sources
}
