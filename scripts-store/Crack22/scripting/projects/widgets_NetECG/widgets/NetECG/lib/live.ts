// NetECG · 锁屏实时活动（Live Activity）状态构造（纯函数）

import type { Snapshot } from "./types"
import { autoRef, levelFor } from "./ecg"
import { fmtBytes, fmtClock, fmtLink, fmtSpeed, fmtSpeedTiny, loonModeText } from "./format"

const BLOCKS = "▁▂▃▄▅▆▇█"

export interface LiveState {
  /** 字节/秒 */
  d: number
  u: number
  downTiny: string
  upTiny: string
  downText: string
  upText: string
  /** 下行 / 上行迷你柱线（10 个方块字符） */
  dSpark: string
  uSpark: string
  sub: string
  running: boolean
  ts: number
}

/** 迷你柱线：取最近 n 个采样，按对数等级映射到 8 档方块 */
export function sparkLine(values: number[], ref: number, n = 10, padChar = "▁"): string {
  const arr = (values || []).slice(-n)
  const pad = Math.max(0, n - arr.length)
  let out = padChar.repeat(pad)
  for (const v of arr) {
    const lv = levelFor(v, ref)
    if (lv <= 0.0001) {
      out += "▁"
    } else {
      const idx = Math.max(0, Math.min(7, Math.floor(lv * 7.999)))
      out += BLOCKS.charAt(idx)
    }
  }
  return out
}

export function idleLiveState(): LiveState {
  return {
    d: 0, u: 0,
    downTiny: "0B", upTiny: "0B",
    downText: "0 B/s", upText: "0 B/s",
    dSpark: "▁▁▁▁▁▁▁▁▁▁", uSpark: "▁▁▁▁▁▁▁▁▁▁",
    sub: "待机", running: false, ts: Date.now(),
  }
}

/** 由快照生成实时活动内容（只保留可 JSON 序列化的字段） */
export function buildLiveState(snap: Snapshot | null, now = Date.now()): LiveState {
  if (!snap) return idleLiveState()
  const samples = Array.isArray(snap.samples) ? snap.samples : []
  const ds = samples.map((s) => s.d)
  const us = samples.map((s) => s.u)
  const refD = Math.max(autoRef(snap.downPeak || 0), autoRef(Math.max(0, ...ds.slice(-10))))
  const refU = Math.max(autoRef(snap.upPeak || 0), autoRef(Math.max(0, ...us.slice(-10))))
  const parts: string[] = []
  const loon = snap.loon
  if (loon && typeof loon.at === "number" && now - loon.at < 45_000) {
    const mode = loonModeText(loon.runningModel)
    parts.push("Loon" + (mode ? " " + mode : ""))
  }
  if (snap.source === "demo") parts.push("DEMO")
  parts.push(fmtLink(snap.link))
  parts.push(`累计 ${fmtBytes((snap.totalDown || 0) + (snap.totalUp || 0))}`)
  parts.push(fmtClock(snap.updatedAt || now))
  return {
    d: Math.round(snap.down || 0),
    u: Math.round(snap.up || 0),
    downTiny: fmtSpeedTiny(snap.down || 0),
    upTiny: fmtSpeedTiny(snap.up || 0),
    downText: fmtSpeed(snap.down || 0),
    upText: fmtSpeed(snap.up || 0),
    dSpark: sparkLine(ds, refD, 10),
    uSpark: sparkLine(us, refU, 10),
    sub: parts.join(" · "),
    running: !!snap.running,
    ts: snap.updatedAt || now,
  }
}
