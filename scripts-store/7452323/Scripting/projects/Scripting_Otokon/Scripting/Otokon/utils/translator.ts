// ============================================================
// translator — 系统翻译 + 网络回退 + 内存/本地缓存
// 目标语言：关闭 / 简体中文 / 繁體中文
// ============================================================

import { useEffect, useState } from "scripting"
import { fetch } from "scripting"
import type { TranslationTarget } from "../types/index"

const CACHE_STORAGE_KEY = "aidoku_translation_cache_v3"
const MAX_CACHE_ENTRIES = 1800
const MAX_MEMORY_ENTRIES = 800
const CHUNK_SIZE = 16
const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

/** 挂到根视图的 translationHost，用于系统下载语言包/选择源语言弹窗 */
export const translationHostInstance = new Translation()

const memoryCache = new Map<string, string>()
let persistentCache: Record<string, string> | null = null
let lastErrorMessage = ""
const errorListeners = new Set<() => void>()

function setLastError(message: string): void {
  if (lastErrorMessage === message) return
  lastErrorMessage = message
  errorListeners.forEach((fn) => {
    try {
      fn()
    } catch {
      // 忽略监听者异常
    }
  })
}

export function subscribeTranslationStatus(listener: () => void): () => void {
  errorListeners.add(listener)
  return () => {
    errorListeners.delete(listener)
  }
}

function cacheKey(target: string, text: string): string {
  return target + "\u0001" + text
}

function loadPersistentCache(): Record<string, string> {
  if (persistentCache) return persistentCache
  try {
    const raw = Storage.get<string>(CACHE_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === "object") {
        persistentCache = parsed as Record<string, string>
        return persistentCache
      }
    }
  } catch {
    // 忽略损坏缓存
  }
  persistentCache = {}
  return persistentCache
}

function persistCache(cache: Record<string, string>): void {
  try {
    const keys = Object.keys(cache)
    if (keys.length > MAX_CACHE_ENTRIES) {
      for (let i = 0; i < keys.length - MAX_CACHE_ENTRIES; i++) {
        delete cache[keys[i]]
      }
    }
    Storage.set(CACHE_STORAGE_KEY, JSON.stringify(cache))
  } catch {
    // 缓存写入失败不影响翻译结果显示
  }
}

function isValidCachedTranslation(text: string, value: string | undefined): value is string {
  if (!value || !value.trim()) return false
  // 旧缓存可能把“翻译失败后的原文”写进了缓存，非中文原文与译文相同视为无效
  if (!hasCJK(text) && value.trim() === text.trim()) return false
  return true
}

export function getCachedTranslation(text: string, target: TranslationTarget): string | null {
  if (target === "off" || !text) return null
  const key = cacheKey(target, text)
  const mem = memoryCache.get(key)
  if (mem != null) {
    if (isValidCachedTranslation(text, mem)) return mem
    memoryCache.delete(key)
  }
  const cache = loadPersistentCache()
  const disk = cache[key]
  if (disk != null) {
    if (isValidCachedTranslation(text, disk)) {
      memoryCache.set(key, disk)
      return disk
    }
    delete cache[key]
  }
  return null
}

export function getTranslationLastError(): string {
  return lastErrorMessage
}

const TRADITIONAL_MARKERS = /[體國學說時會發裡點臺萬與為這個來對開關門書畫語錄難樣進還現實純機翻簡變氣韓愛們嗎無關係統網路頁連結圖書閱讀載話選擇確認閉開啟顯示隱藏設置選項檔案資料夾龍戀處與給讓從處]/

function hasJapaneseKana(text: string): boolean {
  return /[\u3040-\u30ff]/.test(text)
}

function hasKoreanHangul(text: string): boolean {
  return /[\uac00-\ud7af]/.test(text)
}

function hasCJK(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text)
}

function detectSourceLang(text: string, target?: "zh-Hans" | "zh-Hant"): string | undefined {
  if (hasJapaneseKana(text)) return "ja"
  if (hasKoreanHangul(text)) return "ko"
  if (hasCJK(text)) {
    // 目标为中文时强制走异体转换，避免把繁体误判成简体导致同语言直通
    if (target === "zh-Hans") return "zh-Hant"
    if (target === "zh-Hant") return "zh-Hans"
    return TRADITIONAL_MARKERS.test(text) ? "zh-Hant" : "zh-Hans"
  }
  if (/[A-Za-z]/.test(text)) return "en"
  return undefined
}

function needsTranslation(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 2) return false
  if (!/[\p{L}]/u.test(trimmed)) return false
  return true
}

async function nativeTranslate(
  texts: string[],
  target: "zh-Hans" | "zh-Hant",
): Promise<string[]> {
  if (typeof Translation === "undefined") throw new Error("当前系统不支持翻译")
  const engine: any =
    (Translation as any).shared && (Translation as any).shared.translateBatch
      ? Translation.shared
      : translationHostInstance
  const first = texts[0] || ""
  const source = detectSourceLang(first, target)
  try {
    const out = await engine.translateBatch({ texts, target, source })
    if (Array.isArray(out) && out.length === texts.length) return out.map(String)
  } catch {
    // 批量失败时尝试逐条
  }
  const results: string[] = []
  for (const text of texts) {
    const src = detectSourceLang(text, target)
    results.push(await engine.translate({ text, target, source: src }))
  }
  return results
}

async function webTranslateOne(text: string, target: "zh-Hans" | "zh-Hant"): Promise<string> {
  const googleTl = target === "zh-Hant" ? "zh-TW" : "zh-CN"
  const cjkOnly = hasCJK(text) && !hasJapaneseKana(text) && !hasKoreanHangul(text)
  const googleSl = cjkOnly ? (target === "zh-Hant" ? "zh-CN" : "zh-TW") : "auto"
  try {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" +
      googleSl +
      "&tl=" +
      googleTl +
      "&dt=t&q=" +
      encodeURIComponent(text)
    const resp = await fetch(url, {
      timeout: 12,
      headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
    })
    if (resp.ok) {
      const data: any = await resp.json()
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = data[0]
          .map((seg: any) => (Array.isArray(seg) ? String(seg[0] ?? "") : ""))
          .join("")
        if (joined && joined.trim()) {
          if (target === "zh-Hant") return await toTraditionalIfNeeded(joined)
          return joined
        }
      }
    }
  } catch {
    // Google 不可用时尝试有道
  }

  try {
    const url =
      "https://fanyi.youdao.com/translate?&doctype=json&type=AUTO&i=" +
      encodeURIComponent(text)
    const resp = await fetch(url, {
      timeout: 12,
      headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
    })
    if (resp.ok) {
      const data: any = await resp.json()
      const tgt = data?.translateResult?.[0]?.[0]?.tgt
      if (tgt && String(tgt).trim()) {
        const result = String(tgt)
        if (target === "zh-Hant") return await toTraditionalIfNeeded(result)
        return result
      }
    }
  } catch {
    // 有道也不可用时交给上层报错
  }
  throw new Error("翻译服务不可用")
}

async function toTraditionalIfNeeded(text: string): Promise<string> {
  if (!hasCJK(text) || TRADITIONAL_MARKERS.test(text)) return text
  try {
    const url =
      "https://fanyi.youdao.com/translate?&doctype=json&type=ZH_CN2ZH_TW&i=" +
      encodeURIComponent(text)
    const resp = await fetch(url, {
      timeout: 12,
      headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
    })
    if (resp.ok) {
      const data: any = await resp.json()
      const tgt = data?.translateResult?.[0]?.[0]?.tgt
      if (tgt && String(tgt).trim()) return String(tgt)
    }
  } catch {
    // 转换失败保留原样
  }
  return text
}

async function translateChunk(
  texts: string[],
  target: "zh-Hans" | "zh-Hant",
): Promise<string[]> {
  // 先尝试系统翻译
  try {
    const native = await nativeTranslate(texts, target)
    const meaningful = native.every((out, i) => {
      if (!out || !out.trim()) return false
      const original = texts[i]
      // 非中文原文翻译后不能还是原文（系统语言包缺失时可能原样返回）
      if (!hasCJK(original) && out.trim() === original.trim()) return false
      // 繁体转简体不能原样返回
      if (target === "zh-Hans" && TRADITIONAL_MARKERS.test(original) && out.trim() === original.trim()) {
        return false
      }
      return true
    })
    if (meaningful) return native
  } catch {
    // 系统翻译不可用时走网络翻译
  }

  // 网络回退：逐条翻译，失败时保留原文
  const out: string[] = []
  let success = 0
  let lastErr = ""
  for (const text of texts) {
    try {
      const translated = await webTranslateOne(text, target)
      out.push(translated)
      success++
    } catch (e: any) {
      lastErr = String(e?.message || e || "翻译失败")
      out.push(text)
    }
  }
  if (success === 0) throw new Error(lastErr || "翻译服务不可用")
  return out
}

export async function translateTexts(
  texts: string[],
  target: TranslationTarget,
): Promise<string[]> {
  if (target === "off" || texts.length === 0) return texts.slice()
  const result = texts.slice()
  const cache = loadPersistentCache()
  const pending: { index: number; text: string }[] = []

  for (let i = 0; i < texts.length; i++) {
    const text = texts[i]
    if (!text || !needsTranslation(text)) continue
    const hit = getCachedTranslation(text, target)
    if (hit != null) {
      result[i] = hit
      continue
    }
    pending.push({ index: i, text })
  }

  if (pending.length === 0) return result

  for (let start = 0; start < pending.length; start += CHUNK_SIZE) {
    const chunk = pending.slice(start, start + CHUNK_SIZE)
    const inputs = chunk.map((c) => c.text)
    try {
      const outputs = await translateChunk(inputs, target)
      let changed = false
      for (let j = 0; j < chunk.length; j++) {
        const translated = outputs[j]
        if (!translated || !translated.trim()) continue
        const original = inputs[j]
        if (!hasCJK(original) && translated.trim() === original.trim()) continue
        result[chunk[j].index] = translated
        const key = cacheKey(target, original)
        memoryCache.set(key, translated)
        cache[key] = translated
        changed = true
      }
      if (changed) {
        while (memoryCache.size > MAX_MEMORY_ENTRIES) {
          const oldest = memoryCache.keys().next().value
          if (oldest === undefined) break
          memoryCache.delete(oldest)
        }
        persistCache(cache)
        setLastError("")
      }
    } catch (e: any) {
      setLastError(String(e?.message || e || "翻译失败"))
    }
  }

  return result
}

export async function translateText(text: string, target: TranslationTarget): Promise<string> {
  if (!text || target === "off") return text
  const cached = getCachedTranslation(text, target)
  if (cached != null) return cached
  const out = await translateTexts([text], target)
  return out[0] || text
}

export function useTranslatedText(
  text: string | undefined,
  target: TranslationTarget,
): string | undefined {
  const [translated, setTranslated] = useState<string | undefined>(() => text)

  useEffect(() => {
    let alive = true
    if (!text || target === "off" || !needsTranslation(text)) {
      setTranslated(text)
      return () => {
        alive = false
      }
    }
    const cached = getCachedTranslation(text, target)
    if (cached != null) {
      setTranslated(cached)
      return () => {
        alive = false
      }
    }
    setTranslated(text)
    translateTexts([text], target)
      .then((out) => {
        if (alive) setTranslated(out[0] || text)
      })
      .catch(() => {
        // 翻译失败保留原文
      })
    return () => {
      alive = false
    }
  }, [text, target])

  return translated ?? text
}

export function useTranslatedTexts(
  texts: string[],
  target: TranslationTarget,
): string[] {
  const [translated, setTranslated] = useState<string[]>(() => texts.slice())
  const joined = texts.join("\u0001")

  useEffect(() => {
    let alive = true
    if (target === "off" || texts.length === 0) {
      setTranslated(texts.slice())
      return () => {
        alive = false
      }
    }
    setTranslated(texts.slice())
    translateTexts(texts, target)
      .then((out) => {
        if (alive) setTranslated(out)
      })
      .catch(() => {
        // 翻译失败保留原文
      })
    return () => {
      alive = false
    }
  }, [joined, target])

  if (translated.length !== texts.length) return texts
  return translated
}
