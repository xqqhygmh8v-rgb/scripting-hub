import { Path } from "scripting"
import { open } from "node:fs/promises"
import { LIBRARY_SORTS, type LibrarySort } from "./library"

export interface RomEntry {
  fileName: string
  displayName: string
  importedAt: number
  gameId: string
  previewId?: string
  resume?: { id: string; savedAt: number }
}

export interface EmulatorPrefs {
  skin: "purple" | "silver" | "midnight" | "atomic"
  soundEnabled: boolean
  hapticsEnabled: boolean
  showFps: boolean
  lcdGrid: boolean
  gbaColor: boolean
  doubleTapHold: boolean
  librarySort: LibrarySort
  pinnedRoms: string[]
  recentRoms: string[]
}

export const DEFAULT_PREFS: EmulatorPrefs = {
  skin: "purple",
  soundEnabled: true,
  hapticsEnabled: true,
  showFps: false,
  lcdGrid: false,
  gbaColor: false,
  doubleTapHold: false,
  librarySort: LIBRARY_SORTS[0].id,
  pinnedRoms: [],
  recentRoms: [],
}

const PREFS_KEY = "delta_gba_prefs_v1"
const CHEATS_PREFIX = "delta_gba_cheats_v1_"
const MAX_ROM_BYTES = 32 * 1024 * 1024
const CHUNK_BYTES = 1024 * 1024 // 1 MB per IPC chunk
export const BATTERY_BYTES = 0x20000 + 0x2000
const STATE_FORMAT = "vba1"
const STATE_FILE = new RegExp(`^(auto-)?(\\d{13})-${STATE_FORMAT}-([0-9a-f]{64})\\.state$`)
const STATE_MAX_BYTES = 2 * 1024 * 1024

let cachedRomName: string | null = null
let cachedRomData: Data | null = null
const romHeaders = new Map<string, { modifiedAt: number; size: number; gameId: string }>()

function getRootDir(): string {
  return Path.join(FileManager.documentsDirectory, "DeltaGBA")
}

function getRomsDir(): string {
  return Path.join(getRootDir(), "roms")
}

function getSavesDir(): string {
  return Path.join(getRootDir(), "saves")
}

function getStatesDir(fileName: string): string {
  return Path.join(getRootDir(), "states", sanitizeFileName(fileName))
}

export async function ensureDirectories(): Promise<void> {
  const dirs = [getRootDir(), getRomsDir(), getSavesDir()]
  for (const dir of dirs) {
    if (!(await FileManager.exists(dir))) {
      await FileManager.createDirectory(dir, true)
    }
  }
}

export function sanitizeFileName(raw: string): string {
  const base = Path.basename(raw || "").trim()
  const cleaned = base.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
  return cleaned || "game.gba"
}

export function sanitizeGameId(raw: string): string {
  const cleaned = (raw || "unknown")
    .trim()
    .replace(/[^a-zA-Z0-9._\-\u4e00-\u9fff]/g, "_")
    .slice(0, 80)
  return cleaned || "unknown"
}

function stripGbaExtension(fileName: string): string {
  return fileName.replace(/\.gba$/i, "")
}

// The six header bytes are the original battery save key, including maker code.
export function readRomGameId(header: Uint8Array, fileName: string): string {
  const id = String.fromCharCode(...header.subarray(0xac, 0xb2))
  return !id || header[0xac] === 0 || id.startsWith("0000") ? fileName.replace(/\.gba$/i, "") : id
}

async function readRomHeader(path: string): Promise<Uint8Array> {
  const handle = await open(path, "r")
  try {
    const { bytesRead, buffer } = await handle.read(new Uint8Array(0xc0), 0, 0xc0, 0)
    return buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
}

function readRomNames(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((name) => typeof name === "string"))] : []
}

export function loadPrefs(): EmulatorPrefs {
  try {
    const raw = Storage.get<string>(PREFS_KEY)
    if (typeof raw === "string" && raw.trim().startsWith("{")) {
      const parsed = JSON.parse(raw)
      const prefs: EmulatorPrefs = {
        ...DEFAULT_PREFS,
        skin: ["purple", "silver", "midnight", "atomic"].includes(parsed.skin)
          ? parsed.skin
          : DEFAULT_PREFS.skin,
        librarySort: LIBRARY_SORTS.find(({ id }) => id === parsed.librarySort)?.id ?? DEFAULT_PREFS.librarySort,
        pinnedRoms: readRomNames(parsed.pinnedRoms),
        recentRoms: readRomNames(parsed.recentRoms ?? [parsed.lastRom]),
      }
      for (const key of ["soundEnabled", "hapticsEnabled", "showFps", "lcdGrid", "gbaColor", "doubleTapHold"] as const) {
        if (typeof parsed[key] === "boolean") prefs[key] = parsed[key]
      }
      return prefs
    }
  } catch {
    // Fall back to defaults.
  }
  return { ...DEFAULT_PREFS }
}

export function savePrefs(patch: Partial<EmulatorPrefs>): EmulatorPrefs {
  const next: EmulatorPrefs = { ...loadPrefs(), ...patch }
  Storage.set(PREFS_KEY, JSON.stringify(next))
  return next
}

export function loadCheats(gameId: string): string {
  try {
    const val = Storage.get<string>(CHEATS_PREFIX + sanitizeGameId(gameId))
    return typeof val === "string" ? val : ""
  } catch {
    return ""
  }
}

export function saveCheats(gameId: string, code: string): void {
  Storage.set(CHEATS_PREFIX + sanitizeGameId(gameId), String(code || ""))
}

export async function listRoms(): Promise<RomEntry[]> {
  await ensureDirectories()
  const romsDir = getRomsDir()
  const rawNames = await FileManager.readDirectory(romsDir)

  const entries: RomEntry[] = []
  for (const rawEntry of rawNames) {
    const fullPath = Path.isAbsolute(rawEntry) ? rawEntry : Path.join(romsDir, rawEntry)
    const name = Path.basename(fullPath)
    if (!name.toLowerCase().endsWith(".gba")) continue
    try {
      if (!(await FileManager.isFile(fullPath))) continue
      const st = await FileManager.stat(fullPath)
      let header = romHeaders.get(fullPath)
      if (!header || header.modifiedAt !== st.modificationDate || header.size !== st.size) {
        header = { modifiedAt: st.modificationDate, size: st.size, gameId: readRomGameId(await readRomHeader(fullPath), name) }
        romHeaders.set(fullPath, header)
      }
      const { states, resume } = await listSaveStates(name)
      entries.push({
        fileName: name,
        displayName: stripGbaExtension(name),
        importedAt: st.creationDate || st.modificationDate || 0,
        gameId: header.gameId,
        previewId: states[0]?.id ?? resume?.id,
        resume,
      })
    } catch {
      // Skip unreadable entries.
    }
  }

  const listedPaths = new Set(rawNames.map((entry) => Path.isAbsolute(entry) ? entry : Path.join(romsDir, entry)))
  for (const path of romHeaders.keys()) {
    if (!listedPaths.has(path)) romHeaders.delete(path)
  }
  return entries
}

export async function importRomFromPicker(): Promise<{
  cancelled?: boolean
  error?: string
  imported?: boolean
}> {
  await ensureDirectories()
  try {
    const picked = await DocumentPicker.pickFiles({
      allowsMultipleSelection: false,
      shouldShowFileExtensions: true,
    })
    if (!picked || picked.length === 0) {
      return { cancelled: true }
    }
    const srcPath = picked[0]
    const safeName = sanitizeFileName(Path.basename(srcPath))
    if (!safeName.toLowerCase().endsWith(".gba")) {
      return { error: "请选择 .gba 格式的游戏 ROM 文件。" }
    }
    const st = await FileManager.stat(srcPath)
    if (st.size < 0xc0 || st.size > MAX_ROM_BYTES || (await readRomHeader(srcPath))[0xb2] !== 0x96) {
      return { error: "请选择有效的 GBA ROM 文件，最大支持 32 MB。" }
    }

    const dstPath = Path.join(getRomsDir(), safeName)
    // The picker may return a path already in the library.
    if (srcPath !== dstPath) {
      if (await FileManager.exists(dstPath)) {
        return { error: "游戏库已有同名 ROM。请重命名要导入的文件。" }
      }
      // Copying the file would also copy its original creation date.
      await FileManager.writeAsData(dstPath, await FileManager.readAsData(srcPath))
    }

    return { imported: true }
  } catch (err) {
    return { error: `导入失败：${String(err)}` }
  } finally {
    try {
      DocumentPicker.stopAcessingSecurityScopedResources()
    } catch {
      // Ignore cleanup errors.
    }
  }
}

export async function deleteRom(fileName: string): Promise<{ ok: boolean; error?: string }> {
  await ensureDirectories()
  const safeName = sanitizeFileName(fileName)
  const target = Path.join(getRomsDir(), safeName)
  try {
    if (!/\.gba$/i.test(safeName) || !(await FileManager.isFile(target))) {
      return { ok: false, error: "未找到该 ROM 文件。" }
    }
    if (cachedRomName === safeName) {
      releaseRomCache()
    }
    await FileManager.remove(target)
    romHeaders.delete(target)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function getRomMeta(fileName: string): Promise<{
  ok: boolean
  error?: string
  fileName?: string
  size?: number
  chunkSize?: number
  gameId?: string
  romDigest?: string
}> {
  await ensureDirectories()
  const safeName = sanitizeFileName(fileName)
  const target = Path.join(getRomsDir(), safeName)
  if (!/\.gba$/i.test(safeName) || !(await FileManager.isFile(target))) {
    return { ok: false, error: "未找到该 ROM 文件。" }
  }
  const data = await FileManager.readAsData(target)
  const header = data?.slice(0, 0xc0).toUint8Array()
  if (!data || !header || header.length < 0xc0 || header[0xb2] !== 0x96 || data.size > MAX_ROM_BYTES) {
    return { ok: false, error: "ROM 文件无效或超过 32 MB。" }
  }
  const romDigest = Crypto.sha256(data).toHexString()
  cachedRomName = safeName
  cachedRomData = data
  return {
    ok: true,
    fileName: safeName,
    size: data.size,
    chunkSize: CHUNK_BYTES,
    gameId: readRomGameId(header, safeName),
    romDigest,
  }
}

export async function readRomChunk(
  fileName: string,
  offset: number,
  length: number
): Promise<{ ok: boolean; base64?: string; error?: string }> {
  const safeName = sanitizeFileName(fileName)
  if (cachedRomName !== safeName || !cachedRomData) {
    const meta = await getRomMeta(safeName)
    if (!meta.ok || !cachedRomData) {
      return { ok: false, error: meta.error || "ROM 缓存未就绪。" }
    }
  }
  const start = Math.max(0, Math.min(offset, cachedRomData.size))
  const end = Math.max(start, Math.min(start + length, cachedRomData.size))
  const slice = cachedRomData.slice(start, end)
  return { ok: true, base64: slice.toBase64String() }
}

export function releaseRomCache(): void {
  cachedRomName = null
  cachedRomData = null
}

function getSavePath(gameId: string): string {
  return Path.join(getSavesDir(), `${sanitizeGameId(gameId)}.sav`)
}

export async function getBatteryInfo(gameId: string, backup = false): Promise<{ modifiedAt: number; size: number } | null> {
  const path = getSavePath(gameId) + (backup ? ".bak" : "")
  if (!(await FileManager.isFile(path))) return null
  const { size, modificationDate } = await FileManager.stat(path)
  return size > 0 ? { size, modifiedAt: modificationDate } : null
}

export async function backupBattery(gameId: string): Promise<void> {
  const path = getSavePath(gameId)
  if (!(await FileManager.isFile(path))) return
  const data = await FileManager.readAsData(path)
  await FileManager.writeAsData(path + ".bak", data)
}

async function listStateFiles(fileName: string): Promise<string[]> {
  const dir = getStatesDir(fileName)
  if (!(await FileManager.exists(dir))) return []
  return (await FileManager.readDirectory(dir))
    .map((entry) => Path.basename(entry))
    .filter((entry) => STATE_FILE.test(entry))
    .sort((a, b) => b.localeCompare(a))
}

export async function readStatePreview(fileName: string, id: string): Promise<string | undefined> {
  if (!STATE_FILE.test(id)) return
  const path = Path.join(getStatesDir(fileName), id + ".jpg")
  if (!(await FileManager.isFile(path))) return
  const thumbnail = await FileManager.readAsData(path).catch(() => null)
  return thumbnail?.toBase64String()
}

export async function listSaveStates(fileName: string) {
  const files = await listStateFiles(fileName)
  const states: { id: string; savedAt: number }[] = []
  let resume: { id: string; savedAt: number } | undefined
  for (const id of files) {
    const [, automatic, time] = STATE_FILE.exec(id)!
    if (automatic) {
      if (!resume) resume = { id, savedAt: Number(time) }
    } else {
      states.push({ id, savedAt: Number(time) })
    }
  }
  return { states, resume }
}

export async function writeSaveState(fileName: string, romDigest: string, base64: string, preview: string, automatic = false) {
  if (!/^[0-9a-f]{64}$/.test(romDigest)) throw new Error("无法识别当前游戏。")
  const data = Data.fromBase64String(base64)
  if (!data || data.size === 0 || data.size > STATE_MAX_BYTES) throw new Error("即时存档数据无效。")
  const dir = getStatesDir(fileName)
  await FileManager.createDirectory(dir, true)
  const id = `${automatic ? "auto-" : ""}${Date.now()}-${STATE_FORMAT}-${romDigest}.state`
  const path = Path.join(dir, id)
  if (automatic) {
    // Scripting's rename cannot replace a file. Publish a new generation before removing the old one.
    await FileManager.writeAsData(path + ".tmp", data)
    await FileManager.rename(path + ".tmp", path)
    const previous = (await listStateFiles(fileName)).filter((entry) => {
      const [, automatic, , digest] = STATE_FILE.exec(entry)!
      return automatic && digest === romDigest && entry < id
    })
    await Promise.all(previous.map((entry) => removeSaveState(fileName, entry)))
  } else {
    await FileManager.writeAsData(path, data)
  }
  if (preview) {
    const thumbnail = Data.fromBase64String(preview)
    if (thumbnail) {
      await FileManager.writeAsData(Path.join(dir, id + ".jpg"), thumbnail).catch(() => {})
    }
  }
  return id
}

export async function readSaveState(fileName: string, id: string, romDigest: string) {
  if (!romDigest || STATE_FILE.exec(id)?.[3] !== romDigest) {
    throw new Error("此即时存档与当前 ROM 不匹配。")
  }
  const path = Path.join(getStatesDir(fileName), id)
  if (!(await FileManager.isFile(path))) throw new Error("未找到该即时存档。")
  const data = await FileManager.readAsData(path)
  if (!data || data.size === 0 || data.size > STATE_MAX_BYTES) throw new Error("即时存档数据无效。")
  return data.toBase64String()
}

export async function removeSaveState(fileName: string, id: string) {
  if (!STATE_FILE.test(id)) throw new Error("无效的即时存档。")
  const path = Path.join(getStatesDir(fileName), id)
  if (await FileManager.isFile(path)) await FileManager.remove(path)
  if (await FileManager.isFile(path + ".jpg")) await FileManager.remove(path + ".jpg")
}

export async function loadSaveBase64(gameId: string): Promise<{ exists: boolean; base64?: string }> {
  await ensureDirectories()
  const path = getSavePath(gameId)
  if (!(await FileManager.exists(path))) {
    return { exists: false }
  }
  const data = await FileManager.readAsData(path)
  if (!data || data.size === 0) {
    return { exists: false }
  }
  return { exists: true, base64: data.toBase64String() }
}

export async function saveBatteryBase64(
  gameId: string,
  base64: string
): Promise<{ ok: boolean; error?: string }> {
  await ensureDirectories()
  try {
    const data = Data.fromBase64String(base64)
    if (!data || data.size === 0 || data.size > BATTERY_BYTES) {
      return { ok: false, error: "存档数据解码失败。" }
    }
    await FileManager.writeAsData(getSavePath(gameId), data)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function exportSave(
  gameId: string,
  displayName?: string,
  backup = false
): Promise<{ ok: boolean; cancelled?: boolean; error?: string }> {
  await ensureDirectories()
  const path = getSavePath(gameId) + (backup ? ".bak" : "")
  if (!(await FileManager.exists(path))) {
    return { ok: false, error: "当前游戏还没有可导出的存档。" }
  }
  try {
    const data = await FileManager.readAsData(path)
    if (!data) {
      return { ok: false, error: "无法读取存档文件。" }
    }
    const exportName = `${sanitizeGameId(displayName || gameId)}${backup ? "-backup" : ""}.sav`
    const exported = await DocumentPicker.exportFiles({
      files: [{ data, name: exportName }],
    })
    if (!exported || exported.length === 0) {
      return { ok: false, cancelled: true }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}

export async function importSave(
  gameId: string
): Promise<{ ok: boolean; cancelled?: boolean; base64?: string; error?: string }> {
  await ensureDirectories()
  try {
    const picked = await DocumentPicker.pickFiles({
      allowsMultipleSelection: false,
      shouldShowFileExtensions: true,
    })
    if (!picked || picked.length === 0) {
      return { ok: false, cancelled: true }
    }
    const srcPath = picked[0]
    if (!/\.sav$/i.test(srcPath)) {
      return { ok: false, error: "请选择 .sav 格式的存档文件。" }
    }
    const stat = await FileManager.stat(srcPath)
    if (stat.size <= 0 || stat.size > BATTERY_BYTES) {
      return { ok: false, error: "该存档的大小不适用于 GBA 电池存档。" }
    }
    const data = await FileManager.readAsData(srcPath)
    if (!data || data.size === 0 || data.size > BATTERY_BYTES) {
      return { ok: false, error: "无法读取该电池存档。" }
    }
    const destination = getSavePath(gameId)
    if (await FileManager.isFile(destination) && !(await Dialog.confirm({
      title: "替换现有的游戏内存档？",
      message: "导入的 .sav 会成为游戏下次启动时读取的进度。",
      confirmLabel: "替换",
      cancelLabel: "取消",
    }))) return { ok: false, cancelled: true }
    await FileManager.writeAsData(destination, data)
    return { ok: true, base64: data.toBase64String() }
  } catch (err) {
    return { ok: false, error: String(err) }
  } finally {
    try {
      DocumentPicker.stopAcessingSecurityScopedResources()
    } catch {
      // Ignore cleanup errors.
    }
  }
}

export function triggerHaptic(style?: string): void {
  try {
    switch (style) {
      case "medium":
        HapticFeedback.mediumImpact()
        break
      case "selection":
        HapticFeedback.selection()
        break
      case "success":
        HapticFeedback.notificationSuccess()
        break
      default:
        HapticFeedback.lightImpact()
        break
    }
  } catch {
    // Ignore on unsupported devices.
  }
}
