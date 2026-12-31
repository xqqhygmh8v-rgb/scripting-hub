// Service: hidden WebView decryptor pool. Cover decryption runs in
// web JS (JIT) instead of blocking the native main thread; pure-JS
// AES is the fallback, serialized to one at a time. Pool state is
// module-level and shared by every tab. Registration timing is
// driven by the app layer mounting DecryptorHost components.

import { decodeSiteImageAsync } from "../aes"
import { decryptorHtml } from "../reader"
import { runtime, type WebController } from "../platform/runtime"

const decryptors = new Set<WebController>()
const decryptorReadySet = new Set<WebController>()
let decryptorRound = 0
let decryptSeq = 0
const decryptPending = new Map<string, (plain: Uint8Array | null) => void>()

export function createDecryptorController(): WebController | null {
  try {
    return runtime.WebViewController ? new runtime.WebViewController() : null
  } catch { return null }
}

/** Attach the message handler and load the decryptor page. */
export async function registerDecryptor(controller: WebController): Promise<void> {
  decryptors.add(controller)
  await controller.addScriptMessageHandler("decryptor", (raw: unknown) => {
    const msg = raw as { id?: string; data?: string; error?: string; ready?: boolean }
    if (msg.ready) { decryptorReadySet.add(controller); return true }
    if (msg.id) {
      const resolve = decryptPending.get(msg.id)
      decryptPending.delete(msg.id)
      if (resolve) {
        let plain: Uint8Array | null = null
        if (msg.data && runtime.Data?.fromBase64String) {
          try { plain = runtime.Data.fromBase64String(msg.data)?.toUint8Array() ?? null }
          catch { plain = null }
        }
        resolve(plain)
      }
    }
    return true
  })
  await controller.loadHTML(decryptorHtml())
}

export function unregisterDecryptor(controller: WebController): void {
  decryptorReadySet.delete(controller)
  decryptors.delete(controller)
  try { controller.dispose() } catch { /* ignore */ }
}

function decryptViaWeb(url: string, bytes: Uint8Array): Promise<Uint8Array | null> {
  const pool = [...decryptorReadySet]
  if (!pool.length || !runtime.Data) return Promise.resolve(null)
  const decryptor = pool[decryptorRound++ % pool.length]
  const id = `d${++decryptSeq}`
  return new Promise(resolve => {
    const timer = setTimeout(() => { decryptPending.delete(id); resolve(null) }, 8000)
    decryptPending.set(id, plain => { clearTimeout(timer); resolve(plain) })
    try {
      const b64 = runtime.Data!.fromUint8Array(bytes).toBase64String()
      void decryptor.evaluateJavaScript(
        `window.__decrypt(${JSON.stringify(id)}, ${JSON.stringify(url)}, ${JSON.stringify(b64)}); return true`)
        .catch(() => { decryptPending.delete(id); clearTimeout(timer); resolve(null) })
    } catch {
      decryptPending.delete(id); clearTimeout(timer); resolve(null)
    }
  })
}

let decryptActive = 0
const decryptWaiters: (() => void)[] = []

export async function decryptImage(
  url: string, bytes: Uint8Array,
): Promise<Uint8Array> {
  const viaWeb = await decryptViaWeb(url, bytes)
  if (viaWeb) return viaWeb
  if (decryptActive >= 1) await new Promise<void>(resolve => decryptWaiters.push(resolve))
  decryptActive++
  try {
    return decodeSiteImageAsync(url, bytes)
  } finally {
    decryptActive--
    decryptWaiters.shift()?.()
  }
}
