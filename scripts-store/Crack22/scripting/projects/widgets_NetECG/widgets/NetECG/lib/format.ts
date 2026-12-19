// NetECG · 格式化工具

import type { LinkKind } from "./types"

const KB = 1024
const MB = 1024 * 1024
const GB = 1024 * 1024 * 1024

function trimNum(v: number, digits: number): string {
  if (!isFinite(v) || v < 0) return "0"
  const s = v.toFixed(digits)
  if (s.indexOf(".") >= 0) return s.replace(/\.?0+$/, "")
  return s
}

/** 速度：字节/秒 → "2.4 MB/s" */
export function fmtSpeed(v: number): string {
  const n = Number.isFinite(v) && v > 0 ? v : 0
  if (n < KB) return `${Math.round(n)} B/s`
  if (n < MB) {
    const x = n / KB
    return `${trimNum(x, x < 10 ? 1 : 0)} KB/s`
  }
  if (n < GB) {
    const x = n / MB
    return `${trimNum(x, x < 10 ? 2 : 1)} MB/s`
  }
  const x = n / GB
  return `${trimNum(x, 2)} GB/s`
}

/** 速度紧凑写法（实时活动小区域）："2.4M/s" */
export function fmtSpeedTiny(v: number): string {
  const n = Number.isFinite(v) && v > 0 ? v : 0
  if (n < KB) return `${Math.round(n)}B`
  if (n < MB) return `${trimNum(n / KB, n / KB < 10 ? 1 : 0)}K`
  if (n < GB) return `${trimNum(n / MB, n / MB < 10 ? 1 : 0)}M`
  return `${trimNum(n / GB, 1)}G`
}

/** 累计字节：→ "12.3 MB" */
export function fmtBytes(v: number): string {
  const n = Number.isFinite(v) && v > 0 ? v : 0
  if (n < KB) return `${Math.round(n)} B`
  if (n < MB) return `${trimNum(n / KB, n / KB < 10 ? 1 : 0)} KB`
  if (n < GB) return `${trimNum(n / MB, n / MB < 10 ? 2 : 1)} MB`
  return `${trimNum(n / GB, 2)} GB`
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

export function fmtClock(t: number): string {
  const d = new Date(t)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

export function fmtHM(t: number): string {
  const d = new Date(t)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function fmtAgo(t: number, now = Date.now()): string {
  if (!t) return "从未"
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 5) return "刚刚"
  if (s < 60) return `${s} 秒前`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} 分钟前`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} 小时前`
  return `${Math.floor(h / 24)} 天前`
}

export function fmtLink(link: LinkKind): string {
  switch (link) {
    case "wifi": return "Wi‑Fi"
    case "cellular": return "蜂窝"
    case "other": return "其他"
    default: return "无网络"
  }
}

export function linkSymbol(link: LinkKind): string {
  switch (link) {
    case "wifi": return "wifi"
    case "cellular": return "antenna.radiowaves.left.and.right"
    default: return "wifi.slash"
  }
}

/** 根据字符串长度选一个能塞进给定宽度的字号 */
export function fitFont(text: string, maxWidth: number, sizes: number[], weight = 0.62): number {
  for (const s of sizes) {
    if (text.length * s * weight <= maxWidth) return s
  }
  return sizes[sizes.length - 1]
}

export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s} 秒`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} 分 ${s % 60} 秒`
  const h = Math.floor(m / 60)
  return `${h} 小时 ${m % 60} 分`
}

/** Loon 运行模式 → 文案 */
export function loonModeText(m?: number): string {
  if (m === 0) return "全局直连"
  if (m === 1) return "分流"
  if (m === 2) return "全局代理"
  return ""
}
