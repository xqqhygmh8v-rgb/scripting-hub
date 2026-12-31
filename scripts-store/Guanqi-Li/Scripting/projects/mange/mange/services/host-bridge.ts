// Service: executes bridge operations requested by the WebView page
// (storage, network fetch, document and image download).
// It returns the reply envelope; it does not own screen state —
// the app layer passes an onScreen callback for 'screen' messages.

import { fetch } from 'scripting'
import type { BridgeMessage, BridgeReply, Screen } from '../domain/types'
import type { StorageLike } from '../platform/runtime'

declare const Storage: StorageLike

const STORAGE_KEY = 'mange.v1'

export async function handleBridgeMessage(
  p: BridgeMessage,
  onScreen: (screen: Screen) => void,
): Promise<BridgeReply> {
  try {
    if (p.op === 'screen') {
      if (p.value !== 'home' && p.value !== 'reader') throw new Error('未知界面状态')
      onScreen(p.value)
      return { value: true }
    }
    if (p.op === 'load') return { value: Storage.get(STORAGE_KEY) ?? null }
    if (p.op === 'save') {
      if (!Storage.set(STORAGE_KEY, p.value)) throw new Error('本地保存失败')
      return { value: true }
    }
    if (p.op === 'fetch' || p.op === 'document' || p.op === 'image') {
      if (!p.url || !/^https:\/\//i.test(p.url)) throw new Error('仅支持 HTTPS 地址')
      const response = await fetch(p.url, {
        timeout: 20,
        headers: { 'User-Agent': 'Mange/1.0 (Android comic reader)', ...(p.referer ? { Referer: p.referer } : {}) }
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      if (p.op === 'image') {
        const data = await response.data()
        if (data.size > 25 * 1024 * 1024) throw new Error('图片超过 25 MB')
        const mime = (response.headers.get('content-type') || 'image/jpeg').split(';')[0]
        if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(mime)) throw new Error('不支持的图片类型')
        return { value: `data:${mime};base64,${data.toBase64String()}` }
      }
      if (p.op === 'document') {
        const data = await response.data()
        if (data.size > 4 * 1024 * 1024) throw new Error('网页超过 4 MB')
        const text = data.toRawString('utf-8') ?? data.toDecodedString('utf8')
        if (typeof text !== 'string') throw new Error(`网页解码失败，HTTP ${response.status}，字节数 ${data.size}`)
        if (!text.trim()) throw new Error(`网站实际返回空内容，HTTP ${response.status}，字节数 ${data.size}`)
        return { value: { html: text, url: response.url || p.url, status: response.status } }
      }
      return { value: await response.text() }
    }
    throw new Error('未知操作')
  } catch (error) { return { error: error instanceof Error ? error.message : String(error) } }
}
