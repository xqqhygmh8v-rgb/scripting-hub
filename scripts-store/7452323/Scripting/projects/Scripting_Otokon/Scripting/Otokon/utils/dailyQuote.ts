// ============================================================
// 每日一言 — 复用 One 每日一言（新）的 Worker 接口
// ============================================================

import { fetch, useEffect, useState } from "scripting"

const QUOTE_API = "https://one.1314k.eu.org/daily"
const CACHE_KEY = "aidoku_daily_quote_v1"

export interface DailyQuote {
  desc: string
  author: string
  date: string
}

interface DailyQuoteCache {
  quote: DailyQuote
  fetchedAt: number
}

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function readCache(): DailyQuoteCache | null {
  try {
    const raw = Storage.get<string>(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.quote?.desc) return null
    return parsed as DailyQuoteCache
  } catch {
    return null
  }
}

async function fetchDailyQuote(date: string): Promise<DailyQuote> {
  const response = await fetch(`${QUOTE_API}?date=${encodeURIComponent(date)}`, { timeout: 15 })
  if (!response.ok) throw new Error(`请求失败（${response.status}）`)
  const data = await response.json()
  if (data?.error) throw new Error(String(data.error))
  const desc = String(data?.desc ?? "").trim()
  if (!desc) throw new Error("返回内容为空")
  return {
    desc,
    author: String(data?.author ?? "").trim(),
    date: String(data?.date ?? date).slice(0, 10),
  }
}

export function useDailyQuote(): {
  quote: DailyQuote | null
  loading: boolean
  error: string
} {
  const [cached] = useState<DailyQuoteCache | null>(() => readCache())
  const [quote, setQuote] = useState<DailyQuote | null>(cached?.quote || null)
  const [loading, setLoading] = useState<boolean>(() => !cached || cached.quote.date !== localDate())
  const [error, setError] = useState("")

  useEffect(() => {
    let alive = true
    const today = localDate()
    const cache = readCache()
    if (cache?.quote) {
      setQuote(cache.quote)
      if (cache.quote.date === today) {
        setLoading(false)
        return () => {
          alive = false
        }
      }
    }
    setLoading(true)
    setError("")
    ;(async () => {
      try {
        const fresh = await fetchDailyQuote(today)
        if (!alive) return
        setQuote(fresh)
        setLoading(false)
        Storage.set(CACHE_KEY, JSON.stringify({ quote: fresh, fetchedAt: Date.now() }))
      } catch (e: any) {
        if (!alive) return
        setError(String(e?.message || e || "加载失败"))
        setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  return { quote, loading, error }
}
