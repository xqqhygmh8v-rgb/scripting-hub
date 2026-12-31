import { Script } from "scripting"
import { isChinese, t } from "./i18n"
import { currentHubName } from "./installed"
import { OFFICIAL_ID, githubTreeUrl } from "./registry"
import { cleanUrl, githubInstallUrl, isSafeExternalUrl, sameOriginUrl, sanitizeDisplayText } from "./safe"
import type { Entry, LocalScript } from "./types"

const installUrlCache = new WeakMap<Entry, string | undefined>()

export function installUrl(entry: Entry): string | undefined {
  if (installUrlCache.has(entry)) return installUrlCache.get(entry)
  const result = computeInstallUrl(entry)
  installUrlCache.set(entry, result)
  return result
}

function computeInstallUrl(entry: Entry): string | undefined {
  const urls = entry.sourceId === OFFICIAL_ID ? [entry.packageUrl, entry.downloadUrl] : [entry.downloadUrl, entry.packageUrl]
  for (const value of urls) {
    const url = githubInstallUrl(value, entry.repo, "asset")
    if (url) return url.href
  }
  if (entry.repo) {
    const source = githubInstallUrl(entry.sourceUrl, entry.repo, "source")
    if (source) return source.href
    if (entry.path) return githubInstallUrl(githubTreeUrl(entry.repo, entry.ref ?? "HEAD", entry.path), entry.repo, "source")?.href
  }
  return entry.sourceId !== OFFICIAL_ID && !entry.repo ? sameOriginUrl(entry.sourceUrl, entry.registryOrigin)?.href : undefined
}

const permissionNames: Record<string, { en: string; zh: string }> = {
  fileSystem: { en: "File System", zh: "文件系统" },
  clipboard: { en: "Clipboard", zh: "剪贴板" },
  location: { en: "Location", zh: "定位" },
  photos: { en: "Photos", zh: "相册" },
  calendar: { en: "Calendar", zh: "日历" },
  reminders: { en: "Reminders", zh: "提醒事项" },
  health: { en: "Health", zh: "健康" },
  cloudSharedData: { en: "iCloud Shared Data", zh: "iCloud 共享数据" },
  vpn: { en: "VPN", zh: "VPN" },
  localDevVPN: { en: "Local Dev VPN", zh: "本地开发 VPN" },
  shellExecution: { en: "Shell Execution", zh: "Shell 执行" },
  pythonExecution: { en: "Python Execution", zh: "Python 执行" },
  objcRuntime: { en: "ObjC Runtime", zh: "ObjC 运行时" },
  cRuntime: { en: "C Runtime", zh: "C 运行时" },
}

export const permissionLabel = (key: string) =>
  Object.hasOwn(permissionNames, key) ? (isChinese ? permissionNames[key].zh : permissionNames[key].en) : key

export const authorName = (entry: Entry) => entry.author.name ?? entry.author.github ?? t.unknownAuthor
export const permissionsText = (entry: Entry) =>
  entry.permissions.length ? entry.permissions.map(permissionLabel).join(isChinese ? "、" : ", ") : t.noPermissionsDeclared

async function showOpenFailure(address: string) {
  const copy = await Dialog.confirm({
    title: t.couldNotOpen,
    message: `${t.copyInstead}\n\n${sanitizeDisplayText(address, 300)}`,
    cancelLabel: t.cancel,
    confirmLabel: t.copyLink,
  })
  if (copy) await Pasteboard.setString(address)
}

async function openAddress(address: string, copyAddress = address, timeout?: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const opening = Safari.openURL(address)
    const result = timeout === undefined ? await opening : await Promise.race([
      opening,
      new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(true), timeout) }),
    ])
    if (result) return true
  } catch {
    // The platform may reject a URL scheme instead of returning false.
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
  if (timeout === undefined) await showOpenFailure(copyAddress)
  else void showOpenFailure(copyAddress).catch(() => {})
  return false
}

export function openExternal(address: string) {
  if (isSafeExternalUrl(address)) return openAddress(address)
}

type Confirmation = {
  update: boolean
  strong: boolean
  edited?: string[]
  local?: LocalScript
  untracked?: boolean
  native?: boolean
  importReason?: string
}

export function confirmInstall(entry: Entry, url: URL, { update, strong, edited = [], local, untracked, native, importReason }: Confirmation) {
  let path: string
  try { path = decodeURIComponent(url.pathname) } catch { path = url.pathname }
  const details = [
    local ? [t.localVersion, sanitizeDisplayText(local.name), local.version, local.author.github ?? local.author.name].filter(Boolean).join(" · ") : "",
    !native && local?.remoteUrl ? t.keptSource(sanitizeDisplayText(local.remoteUrl.split(/[?#]/)[0], 200)) : "",
    `${t.author} · ${sanitizeDisplayText(authorName(entry))}`,
    `${t.installSource} · ${sanitizeDisplayText(url.host, 253)}${sanitizeDisplayText(path, 300)}`,
    `${t.permissions} · ${sanitizeDisplayText(permissionsText(entry), 240)}`,
    entry.permissionsAdded.length ? `${t.permissionsAdded} · ${entry.permissionsAdded.map(permissionLabel).join(isChinese ? "、" : ", ")}` : "",
  ].filter(Boolean).join("\n")
  const message = [
    sanitizeDisplayText(entry.name),
    importReason ? t.unchanged : "",
    native && local ? t.nativeOverride : untracked ? t.firstUpdate : "",
    edited.length ? t.confirmEdited(edited.length, edited.slice(0, 5).map((path) => sanitizeDisplayText(path, 80)).join("\n")) : "",
    strong ? t.confirmStrongUpdate : "",
    details,
  ].filter(Boolean).join("\n\n")
  const title = importReason ?? (update ? t.update : t.install)
  return Dialog.confirm({ title, message, cancelLabel: t.cancel, confirmLabel: native ? t.nativeImport : title })
}

type ImportOptions = { local?: LocalScript; update?: boolean; strong?: boolean; importReason?: string; beforeOpen?: () => void; openTimeout?: number }

export async function importEntry(entry: Entry, { local, update = false, strong = false, importReason, beforeOpen, openTimeout }: ImportOptions = {}): Promise<boolean> {
  const address = installUrl(entry)
  const url = cleanUrl(address)
  if (!address || !url) {
    await Dialog.alert({ title: t.couldNotOpen, message: t.noInstallAddress, buttonLabel: t.ok })
    return false
  }
  if (importReason || entry.trust !== "official" || strong || local) {
    if (!await confirmInstall(entry, url, { update, strong, local, native: true, importReason })) return false
  }
  const scheme = Script.createImportScriptsURLScheme([address])
  beforeOpen?.()
  return openAddress(scheme, address, openTimeout)
}

export async function runLocal(local: LocalScript) {
  if (local.name === currentHubName()) return
  try {
    await Script.run({ name: local.name })
  } catch (error) {
    const details = error as { code?: unknown; message?: unknown } | null
    if ([error, details?.code, details?.message].some((value) => String(value).includes("SCRIPT_INVOCATION_BLOCKED"))) return
    await openAddress(Script.createRunURLScheme(local.name))
  }
}
