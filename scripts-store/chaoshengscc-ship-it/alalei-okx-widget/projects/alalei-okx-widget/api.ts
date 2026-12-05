// OKX 公开行情接口（现货，无需 API Key）
// GET https://www.okx.com/api/v5/market/ticker?instId=BTC-USDT
// GET https://www.okx.com/api/v5/market/candles?instId=BTC-USDT&bar=1H&limit=24
import { fetch } from 'scripting'

export type Ticker = {
  instId: string
  last: number
  open24h: number
  high24h: number
  low24h: number
  volCcy24h: number
  ts: number
  changePct: number // (last-open24h)/open24h*100
}

export async function fetchTicker(instId: string): Promise<Ticker | null> {
  try {
    const resp = await fetch(`https://www.okx.com/api/v5/market/ticker?instId=${instId}`)
    if (!resp.ok) return null
    const body = await resp.json()
    const d = body?.data?.[0]
    if (!d?.last) return null
    const last = Number(d.last)
    const open24h = Number(d.open24h)
    return {
      instId,
      last,
      open24h,
      high24h: Number(d.high24h),
      low24h: Number(d.low24h),
      volCcy24h: Number(d.volCcy24h),
      ts: Number(d.ts),
      changePct: open24h > 0 ? ((last - open24h) / open24h) * 100 : 0,
    }
  } catch {
    return null
  }
}

/** 最近 24 根 1H K 线的收盘价，按时间从旧到新排序（OKX 返回从新到旧，这里翻转） */
export async function fetchCloses(instId: string, limit = 24): Promise<number[]> {
  try {
    const resp = await fetch(
      `https://www.okx.com/api/v5/market/candles?instId=${instId}&bar=1H&limit=${limit}`,
    )
    if (!resp.ok) return []
    const body = await resp.json()
    const rows: any[] = Array.isArray(body?.data) ? body.data : []
    // 每行: [ts, open, high, low, close, ...]
    return rows
      .map((r) => Number(r[4]))
      .filter((n) => n > 0)
      .reverse()
  } catch {
    return []
  }
}
