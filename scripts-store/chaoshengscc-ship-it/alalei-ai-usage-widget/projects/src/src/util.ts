// 纯函数工具：无任何 scripting 依赖，可独立测试。
// JWT 解码（只读 payload，不验签——token 是用户本人粘贴的，只用来取账号ID与过期时间）

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function base64UrlDecode(input: string): string {
  let s = input.replace(/-/g, '+').replace(/_/g, '/')
  while (s.length % 4 !== 0) s += '='
  let bytes: number[] = []
  let buffer = 0
  let bits = 0
  for (const ch of s) {
    if (ch === '=') break
    const v = B64.indexOf(ch)
    if (v < 0) continue
    buffer = (buffer << 6) | v
    bits += 6
    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 0xff)
    }
  }
  // UTF-8 解码
  let out = ''
  let i = 0
  while (i < bytes.length) {
    const b = bytes[i]
    if (b < 0x80) {
      out += String.fromCharCode(b)
      i += 1
    } else if (b < 0xe0) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f))
      i += 2
    } else if (b < 0xf0) {
      out += String.fromCharCode(
        ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f),
      )
      i += 3
    } else {
      const cp =
        ((b & 0x07) << 18) |
        ((bytes[i + 1] & 0x3f) << 12) |
        ((bytes[i + 2] & 0x3f) << 6) |
        (bytes[i + 3] & 0x3f)
      const adj = cp - 0x10000
      out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff))
      i += 4
    }
  }
  return out
}

/** 从粘贴内容里提取 token：整段 session JSON、带引号的串、纯 token 都能认 */
export function extractToken(input: string): string {
  const s = input.trim()
  if (!s) return ''
  try {
    const j = JSON.parse(s)
    if (j && typeof j.accessToken === 'string') return j.accessToken
  } catch {}
  const matches = s.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)
  if (matches && matches.length > 0)
    return [...matches].sort((a, b) => b.length - a.length)[0]
  return s
}

/** 从粘贴内容里提取 refresh token：整段 antigravity-oauth-token JSON、纯串都能认 */
export function extractRefreshToken(input: string): string {
  const s = input.trim()
  if (!s) return ''
  try {
    const j = JSON.parse(s)
    const t = j?.token?.refresh_token ?? j?.refresh_token ?? j?.refreshToken
    if (typeof t === 'string' && t) return t
  } catch {}
  return s
}

export function decodeJwtPayload(token: string): any | null {
  try {
    const parts = token.trim().split('.')
    if (parts.length < 2) return null
    return JSON.parse(base64UrlDecode(parts[1]))
  } catch {
    return null
  }
}

/** 从 token 里取 ChatGPT 账号 ID（两种已知 claim 形态都兼容） */
export function accountIdFromToken(token: string): string | null {
  const p = decodeJwtPayload(token)
  if (!p) return null
  const auth = p['https://api.openai.com/auth']
  if (auth && typeof auth.chatgpt_account_id === 'string')
    return auth.chatgpt_account_id
  if (typeof p['https://api.openai.com/auth.chatgpt_account_id'] === 'string')
    return p['https://api.openai.com/auth.chatgpt_account_id']
  if (typeof p.chatgpt_account_id === 'string') return p.chatgpt_account_id
  return null
}

/** token 过期时间（epoch 秒），无则 null */
export function tokenExp(token: string): number | null {
  const p = decodeJwtPayload(token)
  return p && typeof p.exp === 'number' ? p.exp : null
}

// ---------- ChatGPT 用量窗分类（沿用已实机验证的逻辑） ----------

export type UsageWindow = {
  usedPercent: number
  windowSeconds: number
  resetAt: number // epoch 秒
  resetAfterSeconds: number
}

export type ClassifiedWindows = {
  fiveHour: UsageWindow | null
  weekly: UsageWindow | null
}

function toWindow(w: any): UsageWindow | null {
  if (!w || typeof w.used_percent !== 'number') return null
  return {
    usedPercent: w.used_percent,
    windowSeconds: Number(w.limit_window_seconds ?? 0),
    resetAt: Number(w.reset_at ?? 0),
    resetAfterSeconds: Number(w.reset_after_seconds ?? 0),
  }
}

/** 按窗口时长分类（18000s=5小时，604800s=每周），不靠字段位置——官方客户端同款逻辑 */
export function classifyWindows(rateLimit: any): ClassifiedWindows {
  const candidates = [toWindow(rateLimit?.primary_window), toWindow(rateLimit?.secondary_window)].filter(
    (w): w is UsageWindow => w !== null,
  )
  let fiveHour: UsageWindow | null = null
  let weekly: UsageWindow | null = null
  for (const w of candidates) {
    if (Math.abs(w.windowSeconds - 18000) <= 60) fiveHour = w
    else if (Math.abs(w.windowSeconds - 604800) <= 3600) weekly = w
  }
  // 兜底：时长缺失时按位置（primary=5h, secondary=weekly）；只有一个且无时长时归每周（官方曾临时关停5h窗）
  if (!fiveHour && !weekly && candidates.length === 1) {
    weekly = candidates[0]
  } else {
    if (!fiveHour && candidates.length > 0 && candidates[0] !== weekly && candidates[0].windowSeconds === 0)
      fiveHour = candidates[0]
    if (!weekly && candidates.length > 1 && candidates[1].windowSeconds === 0)
      weekly = candidates[1]
  }
  return { fiveHour, weekly }
}

export function remainingPercent(w: UsageWindow | null): number | null {
  if (!w) return null
  return Math.max(0, Math.min(100, Math.round(100 - w.usedPercent)))
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** 5h窗文案："3小时后重置" / "42分钟后重置" */
export function resetInLabel(w: UsageWindow, nowMs = Date.now()): string {
  let secs = w.resetAfterSeconds
  if (!secs && w.resetAt) secs = Math.max(0, Math.round(w.resetAt - nowMs / 1000))
  if (!secs) return ''
  if (secs >= 3600) return `${Math.round(secs / 3600)} 小时后重置`
  if (secs >= 60) return `${Math.round(secs / 60)} 分钟后重置`
  return '即将重置'
}

/** 每周窗文案："周日 21:51 重置" */
export function resetAtLabel(w: UsageWindow): string {
  if (!w.resetAt) return ''
  const d = new Date(w.resetAt * 1000)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${WEEKDAYS[d.getDay()]} ${hh}:${mm} 重置`
}

/** epoch（秒或毫秒）/ISO 字符串 -> "12/2" */
export function shortDateLabel(v: any): string {
  let d: Date | null = null
  if (typeof v === 'number') d = new Date(v > 1e12 ? v : v * 1000)
  else if (typeof v === 'string') {
    const n = Number(v)
    if (!isNaN(n) && v.trim() !== '') d = new Date(n > 1e12 ? n : n * 1000)
    else {
      const parsed = new Date(v)
      if (!isNaN(parsed.getTime())) d = parsed
    }
  }
  if (!d || isNaN(d.getTime())) return ''
  return `${d.getMonth() + 1}/${d.getDate()}`
}

// ---------- 通用格式化（多供应商共用） ----------

/** HH:mm */
export function fmtClock(tsMs: number): string {
  const d = new Date(tsMs)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** 时间戳（毫秒）-> "12/12 12:19 重置" */
export function fmtResetAtLabel(tsMs: number): string {
  if (!tsMs || isNaN(tsMs)) return ''
  const d = new Date(tsMs)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm} 重置`
}

/** 距目标时间戳（毫秒）的倒计时文案："3 天后重置" / "5 小时后重置" / "42 分钟后重置" */
export function countdownLabel(targetMs: number, nowMs = Date.now()): string {
  if (!targetMs || isNaN(targetMs)) return ''
  const secs = Math.max(0, Math.round((targetMs - nowMs) / 1000))
  if (secs === 0) return '即将重置'
  if (secs >= 86400) return `${Math.round(secs / 86400)} 天后重置`
  if (secs >= 3600) return `${Math.round(secs / 3600)} 小时后重置`
  if (secs >= 60) return `${Math.round(secs / 60)} 分钟后重置`
  return '即将重置'
}

/** 千分位整数 */
export function fmtInt(n: number): string {
  if (!isFinite(n)) return '--'
  return Math.round(n).toLocaleString('en-US')
}

/** 金额：两位小数 + 千分位 */
export function fmtMoney(n: number): string {
  if (!isFinite(n)) return '--'
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 货币符号：CNY->¥，USD->$，其它回退为 "CODE " */
export function currencySymbol(currency: string | undefined): string {
  if (currency === 'CNY') return '¥'
  if (currency === 'USD') return '$'
  return currency ? `${currency} ` : ''
}

/** 百分比夹紧取整 */
export function clampPct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)))
}
