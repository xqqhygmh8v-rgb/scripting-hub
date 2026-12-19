// NetECG · 采样引擎
//
// 主 App 里运行：每个采样周期（0.5/1/2s）读一次网卡计数器 → 算上下行速率 → 追加采样点 → 生成快照。
// 全部依赖可注入（采样函数 / 定时器 / now）→ 可以在 Node 测试里精确驱动。

import {
  DEFAULT_PREFS, MAX_SAMPLES, VERSION,
  type LoonInfo, type Prefs, type Sample, type Snapshot, type SourceKind,
} from "./types"
import { computeRates, type RateInputFrame, type RawCounters } from "./traffic"

export interface EngineDeps {
  prefs: () => Prefs
  sample: () => Promise<RawCounters>
  now?: () => number
  /** 没有流量时用 Device.networkInterfaces 的结果兜底显示链路 */
  deviceLink?: () => "wifi" | "cellular" | "none"
  /** 最新 Loon 状态（由桥接服务写入） */
  loon?: () => LoonInfo | null
  onSnapshot: (snap: Snapshot) => void
  onError?: (msg: string) => void
  setTimeout?: (fn: () => void, ms: number) => any
  clearTimeout?: (id: any) => void
}

/** 演示模式的合成「流量」：完全由时间决定（无 Math.random） */
export function demoRates(now: number): { down: number; up: number } {
  const t = now / 1000
  const surge = Math.pow(Math.max(0, Math.sin(t * 1.05 + 0.4)), 6)       // 周期性大流量
  const swell = Math.max(0, Math.sin(t * 0.42 + 0.8))                     // 缓慢起伏
  const wob = 0.5 + 0.5 * Math.sin(t * 4.7)
  let down = 7 * 1024 + 90 * 1024 * swell + 2.1 * 1024 * 1024 * surge * (0.55 + 0.45 * wob)
  let up = 2.5 * 1024 + 26 * 1024 * swell * 0.8 + 360 * 1024 * surge * wob
  const n = (Math.sin(t * 12.3) + Math.sin(t * 27.1)) * 0.5
  down = Math.max(600, down + n * 5200)
  up = Math.max(280, up + n * 1100)
  return { down: Math.round(down), up: Math.round(up) }
}

/** 生成新快照（纯函数，方便测试） */
export function appendSnapshot(
  prev: Snapshot | null,
  sample: Sample,
  meta: {
    prefs: Prefs
    source: SourceKind
    link: Snapshot["link"]
    ifaceLabel: string
    deltaDown: number
    deltaUp: number
    loon?: LoonInfo | null
    now: number
  }
): Snapshot {
  const p = prev
  const base: Snapshot = p
    ? { ...p, samples: (p.samples || []).slice() }
    : {
        v: 1,
        updatedAt: meta.now,
        startedAt: meta.now,
        running: true,
        source: meta.source,
        iface: meta.prefs.iface,
        ifaceLabel: meta.ifaceLabel,
        link: meta.link,
        down: 0,
        up: 0,
        downPeak: 0,
        upPeak: 0,
        totalDown: 0,
        totalUp: 0,
        intervalMs: meta.prefs.intervalMs,
        samples: [],
        loon: null,
      }
  base.v = 1
  base.updatedAt = meta.now
  base.startedAt = p && p.running ? p.startedAt : meta.now
  base.running = true
  base.source = meta.source
  base.iface = meta.prefs.iface
  base.ifaceLabel = meta.ifaceLabel || (p ? p.ifaceLabel : "")
  base.link = meta.link
  base.down = Math.max(0, Math.round(sample.d))
  base.up = Math.max(0, Math.round(sample.u))
  base.downPeak = Math.max(p ? p.downPeak || 0 : 0, base.down)
  base.upPeak = Math.max(p ? p.upPeak || 0 : 0, base.up)
  base.totalDown = Math.max(0, (p ? p.totalDown || 0 : 0) + Math.max(0, meta.deltaDown))
  base.totalUp = Math.max(0, (p ? p.totalUp || 0 : 0) + Math.max(0, meta.deltaUp))
  base.intervalMs = meta.prefs.intervalMs
  const samples = base.samples.concat([{ t: sample.t, d: base.down, u: base.up }])
  if (samples.length > MAX_SAMPLES) samples.splice(0, samples.length - MAX_SAMPLES)
  base.samples = samples
  base.loon = meta.loon !== undefined ? meta.loon : (p ? p.loon : null) || null
  delete base.error
  return base
}

/** 带错误的快照（保留之前的数据与波形） */
export function errorSnapshot(prev: Snapshot | null, prefs: Prefs, now: number, message: string, source: SourceKind): Snapshot {
  const base: Snapshot = prev
    ? { ...prev, samples: (prev.samples || []).slice(0, MAX_SAMPLES) }
    : {
        v: 1,
        updatedAt: now,
        startedAt: now,
        running: true,
        source,
        iface: prefs.iface,
        ifaceLabel: "",
        link: "none",
        down: 0,
        up: 0,
        downPeak: 0,
        upPeak: 0,
        totalDown: 0,
        totalUp: 0,
        intervalMs: prefs.intervalMs,
        samples: [],
        loon: null,
      }
  base.updatedAt = now
  base.running = true
  base.source = source
  base.iface = prefs.iface
  base.intervalMs = prefs.intervalMs
  base.error = message
  return base
}

/** 默认采样间隔（无 prefs 时用于演示/预览） */
export function demoPrefs(patch: Partial<Prefs> = {}): Prefs {
  return { ...DEFAULT_PREFS, demo: true, ...patch }
}

const realSetTimeout = (fn: () => void, ms: number): any => setTimeout(fn, ms)
const realClearTimeout = (id: any): void => clearTimeout(id)

export class TrafficEngine {
  private deps: EngineDeps
  private running = false
  private timer: any = null
  private frame: RateInputFrame | null = null
  private snapshot: Snapshot | null = null
  private link: Snapshot["link"] = "none"
  private startedAt = 0
  private now: () => number
  private setT: (fn: () => void, ms: number) => any
  private clearT: (id: any) => void
  private generation = 0

  constructor(deps: EngineDeps, initial?: Snapshot | null) {
    this.deps = deps
    this.now = deps.now || (() => Date.now())
    this.setT = deps.setTimeout || realSetTimeout
    this.clearT = deps.clearTimeout || realClearTimeout
    if (initial && typeof initial === "object") {
      this.snapshot = { ...initial, samples: (initial.samples || []).slice() }
      this.link = initial.link || "none"
      this.startedAt = initial.startedAt || 0
    }
  }

  isRunning(): boolean {
    return this.running
  }

  getSnapshot(): Snapshot | null {
    return this.snapshot
  }

  /** 外部（Loon 桥接）更新 loon 字段时同步给引擎内部快照 */
  patchLoon(loon: LoonInfo | null): void {
    if (this.snapshot) this.snapshot = { ...this.snapshot, loon }
  }

  /** 切换网卡/演示模式后，下一拍重新建立基线 */
  resetBaseline(): void {
    this.frame = null
  }

  /** 开始监测：清空本次会话的采样与累计，重新建立基线 */
  start(): void {
    if (this.running) return
    const prefs = this.deps.prefs()
    const now = this.now()
    this.generation++
    this.running = true
    this.frame = null
    this.link = "none"
    this.startedAt = now
    const s = this.snapshot
    this.snapshot = {
      v: 1,
      updatedAt: now,
      startedAt: now,
      running: true,
      source: prefs.demo ? "demo" : "live",
      iface: prefs.iface,
      ifaceLabel: "",
      link: "none",
      down: 0,
      up: 0,
      downPeak: 0,
      upPeak: 0,
      totalDown: 0,
      totalUp: 0,
      intervalMs: prefs.intervalMs,
      samples: [],
      loon: (s && s.loon) || (this.deps.loon ? this.deps.loon() : null),
    }
    this.deps.onSnapshot(this.snapshot)
    void this.tick(this.generation)
  }

  stop(): void {
    if (this.timer != null) {
      try { this.clearT(this.timer) } catch {}
      this.timer = null
    }
    this.running = false
    this.generation++
    this.frame = null
    if (this.snapshot) {
      const now = this.now()
      this.snapshot = { ...this.snapshot, running: false, updatedAt: now }
      this.deps.onSnapshot(this.snapshot)
    }
  }

  private schedule(gen: number, delay: number): void {
    if (!this.running || gen !== this.generation) return
    this.timer = this.setT(() => {
      this.timer = null
      void this.tick(gen)
    }, Math.max(80, delay))
  }

  private async tick(gen: number): Promise<void> {
    if (!this.running || gen !== this.generation) return
    const prefs = this.deps.prefs()
    const now = this.now()
    const usedNow = now
    let sample: Sample | null = null
    let deltaDown = 0
    let deltaUp = 0
    let ifaceLabel = ""
    let link: Snapshot["link"] = this.link
    const source: SourceKind = prefs.demo ? "demo" : "live"

    try {
      if (prefs.demo) {
        const r = demoRates(now)
        const dt = Math.max(0.1, prefs.intervalMs / 1000)
        deltaDown = Math.round(r.down * dt)
        deltaUp = Math.round(r.up * dt)
        sample = { t: now, d: r.down, u: r.up }
        link = "wifi"
        ifaceLabel = "DEMO · 演示数据"
      } else {
        const raw = await this.deps.sample()
        if (!this.running || gen !== this.generation) return
        if (!raw || !raw.ok) throw new Error((raw && raw.err) || "读取网卡失败")
        const allIfaces = Object.keys(raw.ifaces || {})
        if (allIfaces.length === 0) {
          const found = (raw.names || []).slice(0, 8).join(", ")
          const hits = raw.hits && raw.hits.length ? ` · hits=${raw.hits.join("/")}` : ""
          const via = raw.via ? ` · via=${raw.via}` : ""
          const sy = raw.sysctlErr ? ` · sysctl=${raw.sysctlErr}` : ""
          throw new Error(`未读到网卡计数${via}${hits}（发现 ${((raw.names || []).length)} 个网卡：${found || "无"}${sy}；点「测试数据源」看详情）`)
        }
        const frame: RateInputFrame = { at: usedNow, ifaces: raw.ifaces || {} }
        const res = computeRates(this.frame, frame, prefs.iface, usedNow)
        this.frame = frame
        const used = res.used && res.used.length ? res.used : res.selected
        ifaceLabel = used.length > 0 ? used.join("+") : "无匹配网卡"
        if (res.ready) {
          sample = { t: usedNow, d: Math.round(res.down), u: Math.round(res.up) }
          deltaDown = res.deltaDown
          deltaUp = res.deltaUp
          if (res.link !== "none") link = res.link
        } else {
          // 第一帧 / 间隔过长：建立基线，记一个 0 速率的拍
          sample = { t: usedNow, d: 0, u: 0 }
        }
        if ((link === "none" || !link) && this.deps.deviceLink) {
          try {
            const h = this.deps.deviceLink()
            if (h && h !== "none") link = h
          } catch {}
        }
        if (res.ready && res.link === "none" && this.link !== "none") link = this.link
      }
    } catch (e: any) {
      if (!this.running || gen !== this.generation) return
      const msg = e && e.message ? String(e.message) : String(e)
      this.frame = null
      const snap = errorSnapshot(this.snapshot, prefs, this.now(), msg, source)
      snap.loon = this.deps.loon ? this.deps.loon() : snap.loon
      this.snapshot = snap
      try { this.deps.onError && this.deps.onError(msg) } catch {}
      this.deps.onSnapshot(snap)
      const elapsed = this.now() - usedNow
      this.schedule(gen, prefs.intervalMs - elapsed)
      return
    }

    if (!sample) return
    this.link = link
    const snap = appendSnapshot(this.snapshot, sample, {
      prefs,
      source,
      link,
      ifaceLabel,
      deltaDown,
      deltaUp,
      loon: this.deps.loon ? this.deps.loon() : undefined,
      now: usedNow,
    })
    this.snapshot = snap
    this.deps.onSnapshot(snap)
    const elapsed = this.now() - usedNow
    this.schedule(gen, prefs.intervalMs - elapsed)
  }
}

export { VERSION }
