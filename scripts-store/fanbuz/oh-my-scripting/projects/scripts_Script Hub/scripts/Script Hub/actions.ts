import { Script } from "scripting"
import { isChinese, t } from "./i18n"
import { HUB_NAME } from "./installed"
import { OFFICIAL_ID, githubTreeUrl } from "./registry"
import { cleanUrl, githubInstallUrl, isSafeExternalUrl, sameOriginUrl, sanitizeDisplayText } from "./safe"
import type { Entry, LocalScript } from "./types"

export function installUrl(entry: Entry): string | undefined {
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

async function openAddress(address: string, copyAddress = address) {
  try {
    if (await Safari.openURL(address)) return true
  } catch {
    // The platform may reject a URL scheme instead of returning false.
  }
  await showOpenFailure(copyAddress)
  return false
}

export function openExternal(address: string) {
  if (isSafeExternalUrl(address)) return openAddress(address)
}

type ImportOptions = {
  update?: boolean
  strong?: boolean
  fromCustomSource?: boolean
  beforeOpen?: () => void
}

export async function importEntry(entry: Entry, { update, strong, fromCustomSource, beforeOpen }: ImportOptions = {}): Promise<boolean> {
  const address = installUrl(entry)
  const url = cleanUrl(address)
  if (!address || !url) {
    await Dialog.alert({ title: t.couldNotOpen, message: t.noInstallAddress, buttonLabel: t.ok })
    return false
  }
  if (entry.sourceId !== OFFICIAL_ID || entry.trust !== "official" || strong || fromCustomSource) {
    let path: string
    try { path = decodeURIComponent(url.pathname) } catch { path = url.pathname }
    const message = [
      sanitizeDisplayText(entry.name),
      `${t.author} · ${sanitizeDisplayText(authorName(entry))}`,
      `${t.installHost} · ${sanitizeDisplayText(url.host, 253)}`,
      `${t.installPath} · ${sanitizeDisplayText(path, 300)}`,
      `${t.permissions} · ${sanitizeDisplayText(permissionsText(entry), 240)}`,
      entry.permissionsAdded.length ? `${t.permissionsAdded} · ${sanitizeDisplayText(entry.permissionsAdded.map(permissionLabel).join(isChinese ? "、" : ", "), 240)}` : "",
      strong ? t.confirmStrongUpdate : "",
      update ? t.confirmOverwrite : "",
    ].filter(Boolean).join("\n\n")
    if (!(await Dialog.confirm({ title: update ? t.update : t.install, message, cancelLabel: t.cancel, confirmLabel: t.continue }))) return false
  }
  const scheme = Script.createImportScriptsURLScheme([address])
  beforeOpen?.()
  return openAddress(scheme, address)
}

export async function runLocal(local: LocalScript) {
  if (local.name === HUB_NAME) return
  try {
    await Script.run({ name: local.name })
  } catch {
    await openAddress(Script.createRunURLScheme(local.name))
  }
}

export async function editLocal(local: LocalScript) {
  if (local.name !== HUB_NAME) await openAddress(Script.createOpenURLScheme(local.name))
}
