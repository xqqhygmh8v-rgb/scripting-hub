// NetECG · 主脚本（index.tsx）
//
// 职责：实时采样系统网卡流量（getifaddrs via Python）→ 画出「流量心电图」→ 写快照给组件 / 实时活动；
// 同时起一个本地 HttpServer 作为 Loon 插件桥接（状态上报 + 速度回显）。
// 入口：try { await Navigation.present(<Main/>) } catch Dialog.alert finally Script.exit()

import {
  Button, Canvas, HStack, Image, Link, Navigation, NavigationStack, Rectangle, RoundedRectangle,
  ScrollView, Spacer, Text, TextField, Toggle, VStack, useEffect, useRef, useState,
} from "scripting"

import {
  APP_NAME, HERO_WINDOW_SEC, IFACE_OPTIONS, INTERVAL_OPTIONS, VERSION,
  normalizePrefs, type LoonInfo, type Prefs, type Snapshot,
} from "./lib/types"
import {
  fmtAgo, fmtBytes, fmtClock, fmtLink, fmtSpeed, fitFont,
} from "./lib/format"
import {
  readCounters, linkFromDeviceIfaces,
} from "./lib/traffic"
import { TrafficEngine } from "./lib/engine"
import { buildTrafficBeats, pickWaveRef, windowSamples, type TrafficBeat } from "./lib/ecg"
import { DARK } from "./lib/theme"
import { drawTrafficScreen } from "./lib/render"
import { loadLoon, loadPrefs, loadSnapshot, saveLoon, savePrefs, saveSnapshot } from "./lib/store"
import { loonDisplay, loonGroupOptions, startBridge } from "./lib/bridge"
import { buildLiveState, idleLiveState } from "./lib/live"
import { NetEcgLiveActivity } from "./live_activity"

declare const Device: { screen?: { width: number; height: number; scale?: number } }
declare const Storage: { get<T = any>(key: string): T | undefined; set(key: string, value: any): boolean }
declare const Widget: { reloadAll?: () => void }

// —— 控制台配色（与组件 DARK 调色板同源）——
const C = {
  bg: "#03100C",
  card: "#071A11",
  cardDeep: "#020B08",
  border: "rgba(61, 255, 176, 0.16)",
  divider: "rgba(61, 255, 176, 0.12)",
  accent: "#3DFFB0",
  accentDim: "rgba(61, 255, 176, 0.66)",
  accentSoft: "rgba(61, 255, 176, 0.14)",
  text: "#E8FFF2",
  muted: "rgba(200, 255, 225, 0.62)",
  faint: "rgba(200, 255, 225, 0.40)",
  field: "rgba(255, 255, 255, 0.06)",
  red: "#FF5A5A",
  redSoft: "rgba(255, 90, 90, 0.16)",
  amber: "#FFB84D",
  amberSoft: "rgba(255, 184, 77, 0.16)",
  gray: "#8A94A6",
  graySoft: "rgba(138, 148, 166, 0.18)",
}

function openHttp(url: string): void {
  try {
    const S: any = (globalThis as any).Safari
    if (S && typeof S.present === "function") {
      S.present(url, false).catch(() => {})
      return
    }
    if (S && typeof S.openURL === "function") {
      S.openURL(url)
      return
    }
  } catch {}
  try {
    const D: any = (globalThis as any).Dialog
    if (D && typeof D.alert === "function") D.alert({ title: "链接", message: url })
  } catch {}
}

function deviceLinkHint(): "wifi" | "cellular" | "none" {
  try {
    const D: any = (globalThis as any).Device
    if (D && typeof D.networkInterfaces === "function") return linkFromDeviceIfaces(D.networkInterfaces())
  } catch {}
  return "none"
}

function intervalLabel(ms: number): string {
  return ms % 1000 === 0 ? `${ms / 1000}` : `${(ms / 1000).toFixed(1)}`
}

// ———————————————————————————————————————————————
// 小组件：卡片 / 标题 / 胶囊 / 统计格 / 开关行
// ———————————————————————————————————————————————

function Card({ children, pad = 14, radius = 20 }: { children?: any; pad?: number; radius?: number }) {
  return (
    <VStack
      alignment="leading"
      spacing={12}
      padding={pad}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={{ style: C.card, shape: { type: "rect", cornerRadius: radius } }}
      overlay={<RoundedRectangle cornerRadius={radius} stroke={{ shapeStyle: C.border, strokeStyle: { lineWidth: 1 } }} />}
    >
      {children}
    </VStack>
  )
}

function SectionTitle({ index, title, hint }: { index: string; title: string; hint?: string }) {
  return (
    <HStack alignment="firstTextBaseline" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font={11} fontWeight="heavy" fontDesign="monospaced" foregroundStyle={C.accent}>{index}</Text>
      <Text font={14} fontWeight="bold" foregroundStyle={C.text}>{title}</Text>
      <Spacer minLength={4} />
      {hint ? <Text font={10} fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{hint}</Text> : null}
    </HStack>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font={15} fontWeight="bold" fontDesign="monospaced" foregroundStyle={C.text} lineLimit={1} minimumScaleFactor={0.6}>{value}</Text>
      <Text font={10} fontWeight="medium" foregroundStyle={C.faint} lineLimit={1}>{label}</Text>
    </VStack>
  )
}

function Chip({ label, active, onTap, tint = C.accent }: { label: string; active: boolean; onTap: () => void; tint?: string }) {
  return (
    <Button
      title={active ? `✓ ${label}` : label}
      buttonStyle={active ? "borderedProminent" : "bordered"}
      buttonBorderShape={{ roundedRectangleRadius: 10 }}
      controlSize="small"
      tint={active ? tint : undefined}
      action={onTap}
    />
  )
}

function ToggleRow({ title, subtitle, value, onChanged }: { title: string; subtitle: string; value: boolean; onChanged: (v: boolean) => void }) {
  return (
    <Toggle value={value} onChanged={onChanged} toggleStyle="switch" tint={C.accent}>
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={13} fontWeight="semibold" foregroundStyle={C.text} lineLimit={1}>{title}</Text>
        <Text font={10} foregroundStyle={C.faint} lineLimit={2}>{subtitle}</Text>
      </VStack>
    </Toggle>
  )
}

// ———————————————————————————————————————————————
// 主页面
// ———————————————————————————————————————————————

function Main() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs())
  const [snap, setSnap] = useState<Snapshot | null>(loadSnapshot())
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState("")
  const [probeMsg, setProbeMsg] = useState("")
  const [loon, setLoon] = useState<LoonInfo | null>(loadLoon())
  const [bridgeInfo, setBridgeInfo] = useState<{ ok: boolean; port: number; error?: string } | null>(null)
  const [portText, setPortText] = useState(String(loadPrefs().port))
  const [groupText, setGroupText] = useState(String(loadPrefs().loonGroup || ""))
  const [now, setNow] = useState(Date.now())

  const prefsRef = useRef<Prefs>(prefs)
  const snapRef = useRef<Snapshot | null>(snap)
  const runningRef = useRef(false)
  const loonRef = useRef<LoonInfo | null>(loon)
  const engineRef = useRef<any>(null)
  const bridgeRef = useRef<any>(null)
  const activityRef = useRef<any>(null)
  const liveActiveRef = useRef(false)
  const keepAliveRef = useRef(false)
  const lastReloadRef = useRef(0)
  const lastActivityRef = useRef(0)

  prefsRef.current = prefs
  snapRef.current = snap
  loonRef.current = loon

  function update(patch: Partial<Prefs>) {
    const prev = prefsRef.current
    const next: Prefs = normalizePrefs({ ...prev, ...patch })
    prefsRef.current = next
    savePrefs(next)
    setPrefs(next)
    if ("iface" in patch || "demo" in patch) {
      try { engineRef.current?.resetBaseline?.() } catch {}
    }
    if ("bridge" in patch || "port" in patch) {
      setTimeout(() => { startBridgeNow() }, 80)
    }
    if ("keepAlive" in patch || "liveActivity" in patch) {
      const want = (next.keepAlive || next.liveActivity) && runningRef.current
      void syncKeepAlive(want)
      if (runningRef.current) {
        if (next.liveActivity && !liveActiveRef.current) void startActivity()
        else if (!next.liveActivity && liveActiveRef.current) void stopActivity()
      }
    }
    setNow(Date.now())
  }

  // —— 后台保持（静音音频保活）——
  async function syncKeepAlive(want: boolean) {
    const BK: any = (globalThis as any).BackgroundKeeper
    if (!BK) return
    try {
      if (want && !keepAliveRef.current) {
        const ok = await BK.keepAlive()
        keepAliveRef.current = !!ok
        if (!ok) setMessage("后台保持不可用：静音音频没启动（前台监测不受影响）")
      } else if (!want && keepAliveRef.current) {
        keepAliveRef.current = false
        await BK.stopKeepAlive()
      }
    } catch (e: any) {
      setMessage("后台保持失败：" + (e && e.message ? e.message : String(e)))
    }
  }

  // —— 锁屏实时活动 ——
  async function startActivity() {
    const factory: any = NetEcgLiveActivity
    if (typeof factory !== "function") {
      setMessage("当前平台不支持锁屏实时活动（Mac / 旧系统）")
      return
    }
    if (!activityRef.current) {
      try {
        const LA: any = (globalThis as any).LiveActivity
        if (LA && typeof LA.areActivitiesEnabled === "function") {
          const enabled = await LA.areActivitiesEnabled()
          if (!enabled) {
            setMessage("实时活动未开启：到 设置 → Scripting → 实时活动 打开后再试")
            return
          }
        }
        activityRef.current = factory()
      } catch (e: any) {
        setMessage("实时活动初始化失败：" + (e && e.message ? e.message : String(e)))
        return
      }
    }
    try {
      const st = snapRef.current ? buildLiveState(snapRef.current, Date.now()) : idleLiveState()
      const ok = await activityRef.current.start(st, { staleDate: Date.now() + 180000 })
      liveActiveRef.current = !!ok
      if (!ok) {
        activityRef.current = null
        setMessage("实时活动启动失败（可能被系统限制）")
      }
      lastActivityRef.current = Date.now()
    } catch (e: any) {
      liveActiveRef.current = false
      setMessage("实时活动异常：" + (e && e.message ? e.message : String(e)))
    }
  }

  async function stopActivity() {
    const act = activityRef.current
    activityRef.current = null
    const was = liveActiveRef.current
    liveActiveRef.current = false
    if (!act || !was) return
    try {
      await act.end(buildLiveState(snapRef.current, Date.now()), { dismissTimeInterval: 0 })
    } catch {}
  }

  function updateActivity(s: Snapshot) {
    if (!activityRef.current || !liveActiveRef.current) return
    const t = Date.now()
    if (t - lastActivityRef.current < 800) return
    lastActivityRef.current = t
    try {
      const p = activityRef.current.update(buildLiveState(s, t))
      if (p && typeof p.catch === "function") p.catch(() => {})
    } catch {}
  }

  // —— 采样回调 ——
  function handleSnapshot(s: Snapshot) {
    const merged: Snapshot = s
    snapRef.current = merged
    setSnap(merged)
    saveSnapshot(merged)
    const t = Date.now()
    setNow(t)
    const reloadMs = Math.max(5, prefsRef.current.reloadSec || 30) * 1000
    if (t - lastReloadRef.current >= reloadMs) {
      lastReloadRef.current = t
      try { Widget.reloadAll && Widget.reloadAll() } catch {}
    }
    updateActivity(merged)
  }

  async function startMonitor() {
    if (runningRef.current) return
    const p = prefsRef.current
    setMessage("")
    runningRef.current = true
    setRunning(true)
    const engine = new TrafficEngine({
      prefs: () => prefsRef.current,
      sample: readCounters,
      deviceLink: deviceLinkHint,
      loon: () => loonRef.current,
      onSnapshot: handleSnapshot,
      onError: (msg: string) => setMessage("采样异常：" + msg),
    }, snapRef.current)
    engineRef.current = engine
    engine.start()
    if (p.keepAlive || p.liveActivity) await syncKeepAlive(true)
    if (p.liveActivity) await startActivity()
    try { Widget.reloadAll && Widget.reloadAll() } catch {}
  }

  async function stopMonitor() {
    const engine = engineRef.current
    engineRef.current = null
    runningRef.current = false
    setRunning(false)
    if (engine) {
      try { engine.stop() } catch {}
    }
    await stopActivity()
    await syncKeepAlive(false)
    lastReloadRef.current = Date.now()
    try { Widget.reloadAll && Widget.reloadAll() } catch {}
    setMessage("已停止监测（最后一段波形保留在桌面组件里）")
  }

  // —— Loon 桥接 ——
  function stopBridge() {
    const b = bridgeRef.current
    bridgeRef.current = null
    if (b && typeof b.stop === "function") {
      try { b.stop() } catch {}
    }
  }

  function startBridgeNow() {
    stopBridge()
    const p = prefsRef.current
    if (!p.bridge) {
      setBridgeInfo(null)
      return
    }
    try {
      const handle = startBridge({
        getSnapshot: () => snapRef.current,
        getPrefs: () => prefsRef.current,
        onLoon: (info: LoonInfo) => handleLoon(info),
      })
      bridgeRef.current = handle
      setBridgeInfo({ ok: handle.ok, port: handle.port, error: handle.error })
    } catch (e: any) {
      setBridgeInfo({ ok: false, port: p.port, error: e && e.message ? e.message : String(e) })
    }
  }

  function handleLoon(info: LoonInfo) {
    loonRef.current = info
    setLoon(info)
    saveLoon(info)
    const merged = snapRef.current ? { ...snapRef.current, loon: info } : null
    if (merged) {
      snapRef.current = merged
      setSnap(merged)
      saveSnapshot(merged)
    }
    try { engineRef.current?.patchLoon?.(info) } catch {}
    try { Widget.reloadAll && Widget.reloadAll() } catch {}
  }

  // —— 测试数据源 ——
  async function doProbe() {
    setProbeMsg("正在读取网卡计数器…")
    const t0 = Date.now()
    try {
      const r = await readCounters()
      const names = Object.keys(r.ifaces)
      const dt = Date.now() - t0
      const via = r.via ? ` · via ${r.via}` : ""
      if (names.length === 0) {
        const hits = r.hits && r.hits.length ? ` · hits=${r.hits.join("/")}` : ""
        const sy = r.sysctlErr ? ` · sysctl=${r.sysctlErr}` : ""
        setProbeMsg(`读取成功但没有网卡计数${via}${hits}（发现网卡：${(r.names || []).join(", ") || "无"}${sy}）· ${dt}ms`)
      } else {
        const parts = names.slice(0, 6).map((n) => `${n} ↓${fmtBytes(r.ifaces[n][0])} ↑${fmtBytes(r.ifaces[n][1])}`)
        setProbeMsg(`读取到 ${names.length} 个网卡${via}：${parts.join("；")} · ${dt}ms`)
      }
    } catch (e: any) {
      setProbeMsg("读取失败：" + (e && e.message ? e.message : String(e)))
    }
  }

  function applyPort() {
    const n = parseInt(portText.trim(), 10)
    if (!Number.isFinite(n) || n < 1024 || n > 65535) {
      setMessage("端口无效：请填 1024–65535 之间的数字")
      return
    }
    update({ port: n })
    setMessage(`Loon 桥接端口改为 ${n}（插件参数 port 也要改成 ${n}）`)
  }

  function chooseGroup(name: string) {
    const g = (name || "").trim().slice(0, 60)
    update({ loonGroup: g })
    setGroupText(g)
    setMessage(g
      ? `已选择策略组「${g}」：Loon 下一轮上报后会显示它当前的选中项，切换节点后 15 秒内跟着变`
      : "已切回「自动」：按常见主策略组自动挑一个显示")
  }

  function showLoonDebug() {
    const L: any = loonRef.current || null
    const info = {
      watchGroup: prefsRef.current.loonGroup || "(auto)",
      focusGroup: L && L.focusGroup,
      focusSelected: L && L.focusSelected,
      groups: L && Array.isArray(L.groups) ? L.groups.slice(0, 40).map((g: any) => `${g.name} → ${g.selected || "(空)"}`) : [],
      finalPolicy: L && L.finalPolicy,
      version: L && L.version,
      keys: L && L.debug && L.debug.keys,
      groupsRaw: L && L.debug && L.debug.groupsRaw,
      final: L && L.debug && L.debug.final,
    }
    const text = JSON.stringify(info, null, 1)
    try {
      const D: any = (globalThis as any).Dialog
      if (D && typeof D.alert === "function") D.alert({ title: "Loon 调试信息（可截图发我）", message: text.slice(0, 1800) })
    } catch {}
  }

  // —— 挂载 / 卸载 ——
  useEffect(() => {
    startBridgeNow()
    const timer = setInterval(() => setNow(Date.now()), 2000)
    return () => {
      try { clearInterval(timer) } catch {}
      try { engineRef.current?.stop?.() } catch {}
      stopBridge()
      try {
        if (keepAliveRef.current) {
          keepAliveRef.current = false
          ;(globalThis as any).BackgroundKeeper?.stopKeepAlive?.()
        }
      } catch {}
      try {
        if (activityRef.current && liveActiveRef.current) {
          activityRef.current.end?.(idleLiveState(), { dismissTimeInterval: 0 })
        }
      } catch {}
    }
  }, [])

  // —— 页面派生数据 ——
  let screenW = 393
  try {
    const w = Device && Device.screen ? Device.screen.width : 0
    if (typeof w === "number" && w > 200) screenW = w
  } catch {}
  let isMac = false
  try {
    const sn = (globalThis as any).Device && (globalThis as any).Device.systemName
    isMac = /mac/i.test(String(sn || ""))
  } catch {}
  const PAGE_PAD = 16
  const CARD_PAD = 14
  // Mac 窗口宽度不定：固定 390pt 居中列，避免卡片拉满整屏 / Canvas 超宽
  const pageW = isMac ? 390 : screenW
  const innerW = Math.max(200, pageW - PAGE_PAD * 2 - CARD_PAD * 2)

  const s = snap
  const hasSnap = !!s
  const showSnap = s || null
  const downText = `↓ ${fmtSpeed(showSnap ? showSnap.down : 0)}`
  const upText = `↑ ${fmtSpeed(showSnap ? showSnap.up : 0)}`
  const dSize = fitFont(downText, Math.floor(innerW * 0.55), [40, 36, 32, 28, 24, 20, 17])
  const uSize = fitFont(upText, Math.floor(innerW * 0.38), [28, 25, 22, 19, 17, 15])

  // 主波形节拍
  let heroBeats: TrafficBeat[] = []
  if (showSnap && Array.isArray(showSnap.samples) && showSnap.samples.length > 0) {
    try {
      const endT = showSnap.updatedAt || now
      let list = windowSamples(showSnap.samples, endT, HERO_WINDOW_SEC * 1000)
      if (list.length > HERO_WINDOW_SEC) list = list.slice(-HERO_WINDOW_SEC)
      const refDown = pickWaveRef(list.map((x) => x.d), showSnap.downPeak || 0)
      const refUp = pickWaveRef(list.map((x) => x.u), showSnap.upPeak || 0)
      heroBeats = buildTrafficBeats(list, {
        refDown, refUp, seed: `${APP_NAME}|hero|${showSnap.startedAt || 0}`, padTo: HERO_WINDOW_SEC,
      })
    } catch {}
  }
  const drawHero = (ctx: any, size: { width: number; height: number }) => {
    try {
      drawTrafficScreen(ctx, size.width, size.height, DARK, heroBeats, { ampFrac: 0.45, lineWidth: 1.6, glow: true })
    } catch {}
  }

  const activeLoon = loon || (s ? s.loon : null) || null
  const ld = loonDisplay(activeLoon, now, prefs.loonGroup)
  const groupOpts = loonGroupOptions(activeLoon, prefs.loonGroup).slice(0, 24)
  const hasError = !!(s && s.error)
  const statusLabel = running
    ? (hasError ? "● 采样异常" : prefs.demo ? "● 演示中" : "● 监测中")
    : (s ? "○ 待机" : "○ 未开始")
  const pillFg = running && !hasError ? C.accent : hasError ? C.red : C.gray
  const pillBg = running && !hasError ? C.accentSoft : hasError ? C.redSoft : C.graySoft
  const linkLabel = showSnap
    ? (prefs.demo ? "DEMO" : `${fmtLink(showSnap.link)}${showSnap.ifaceLabel ? " · " + showSnap.ifaceLabel : ""}`)
    : (isMac ? "Wi‑Fi / 以太网" : "Wi‑Fi / 蜂窝")
  const metaLine = showSnap
    ? `窗口 ${HERO_WINDOW_SEC}s · 采样 ${intervalLabel(showSnap.intervalMs)}s · 更新 ${fmtClock(showSnap.updatedAt)}（${fmtAgo(showSnap.updatedAt, now)}）`
    : "还没有采样。点「开始监测」读取系统网卡的上传 / 下载计数。"
  const msgColor = /失败|异常|无效|不可用/.test(message) ? C.red : C.muted
  const probeColor = /失败/.test(probeMsg) ? C.red : C.faint

  const loonOnline = ld.online
  const loonTitle = ld.title
  const loonDetail = ld.online ? ld.detail : (loon ? ld.detail : "把 loon/NetECG.plugin 导入 Loon，启用后会每 15 秒上报到本地桥接")
  const bridgeText = bridgeInfo
    ? (bridgeInfo.ok ? `本地桥接 · 127.0.0.1:${bridgeInfo.port} · 运行中` : `本地桥接失败：${bridgeInfo.error || "未知错误"}`)
    : "本地桥接未启用"

  return (
    <NavigationStack preferredColorScheme="dark">
      <ScrollView
        navigationTitle="NetECG"
        navigationBarTitleDisplayMode="large"
        scrollContentBackground="hidden"
        background={C.bg}
      >
        <VStack alignment="center" spacing={0} frame={{ maxWidth: "infinity", alignment: "center" }}>
        <VStack alignment="leading" spacing={16} padding={{ top: 2, bottom: 40, leading: PAGE_PAD, trailing: PAGE_PAD }} frame={{ width: pageW, alignment: "leading" }}>

          {/* —— 顶部标识 —— */}
          <HStack alignment="center" spacing={10} frame={{ maxWidth: "infinity" }}>
            <Image systemName="waveform.path.ecg" imageScale="large" foregroundStyle={C.accent} frame={{ width: 30, height: 30 }} />
            <VStack alignment="leading" spacing={1}>
              <Text font={10} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.accentDim} lineLimit={1}>{"NET ECG · 流量心电监护"}</Text>
              <Text font={12} fontWeight="medium" foregroundStyle={C.muted} lineLimit={1}>{isMac ? "整机上传 / 下载 · macOS · Loon 桥接" : "整机上传 / 下载 · getifaddrs · Loon 桥接"}</Text>
            </VStack>
            <Spacer minLength={0} />
            <Text font={10} fontDesign="monospaced" foregroundStyle={C.faint}>{`v${VERSION}`}</Text>
          </HStack>

          {/* —— 监护仪卡片 —— */}
          <Card pad={CARD_PAD}>
            <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
              <Text font={11} fontWeight="bold" foregroundStyle={pillFg} lineLimit={1} padding={{ horizontal: 10, vertical: 4 }} background={{ style: pillBg, shape: "capsule" }}>{statusLabel}</Text>
              <Text font={10} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.muted} lineLimit={1} padding={{ horizontal: 8, vertical: 4 }} background={{ style: C.field, shape: "capsule" }}>{linkLabel}</Text>
              <Spacer minLength={0} />
              <Text font={10} fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{showSnap ? fmtClock(showSnap.updatedAt) : "--:--:--"}</Text>
            </HStack>

            {/* 大号读数 */}
            <HStack alignment="lastTextBaseline" spacing={8} frame={{ maxWidth: "infinity" }}>
              <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font={9} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{"下载 DOWNLOAD"}</Text>
                <Text font={dSize} fontWeight="heavy" fontDesign="monospaced" foregroundStyle={C.accent} lineLimit={1} minimumScaleFactor={0.6}>{downText}</Text>
              </VStack>
              <VStack alignment="trailing" spacing={2}>
                <Text font={9} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{"上传 UPLOAD"}</Text>
                <Text font={uSize} fontWeight="bold" fontDesign="monospaced" foregroundStyle={C.amber} lineLimit={1} minimumScaleFactor={0.6}>{upText}</Text>
              </VStack>
            </HStack>

            {/* 双导联心电图 */}
            <Canvas
              frame={{ width: innerW, height: 124 }}
              clipShape={{ type: "rect", cornerRadius: 12 }}
              overlay={<RoundedRectangle cornerRadius={12} stroke={{ shapeStyle: C.divider, strokeStyle: { lineWidth: 1 } }} />}
              draw={drawHero}
            />

            {/* 三格统计 */}
            <HStack alignment="center" spacing={10} frame={{ maxWidth: "infinity" }}>
              <Stat value={fmtSpeed(showSnap ? showSnap.downPeak : 0)} label="峰值下载" />
              <Rectangle fill={C.divider} frame={{ width: 1, height: 28 }} />
              <Stat value={fmtSpeed(showSnap ? showSnap.upPeak : 0)} label="峰值上传" />
              <Rectangle fill={C.divider} frame={{ width: 1, height: 28 }} />
              <Stat value={fmtBytes(showSnap ? showSnap.totalDown + showSnap.totalUp : 0)} label="本次累计" />
            </HStack>

            <Text font={10} fontDesign="monospaced" foregroundStyle={hasError ? C.red : C.faint} lineLimit={2}>
              {hasError ? `采样异常：${s!.error}` : metaLine}
            </Text>

            {/* 操作按钮 */}
            <HStack alignment="center" spacing={10} frame={{ maxWidth: "infinity" }}>
              <Button
                title={running ? "停止监测" : "开始监测"}
                buttonStyle="borderedProminent"
                buttonBorderShape="capsule"
                controlSize="large"
                tint={running ? "systemRed" : "systemGreen"}
                action={() => { void (running ? stopMonitor() : startMonitor()) }}
              />
              <Button
                title="刷新组件"
                buttonStyle="bordered"
                buttonBorderShape="capsule"
                controlSize="large"
                action={() => { lastReloadRef.current = 0; try { Widget.reloadAll && Widget.reloadAll() } catch {}; setMessage("已请求刷新桌面组件") }}
              />
              <Spacer minLength={0} />
            </HStack>
            {message ? <Text font={12} foregroundStyle={msgColor} lineLimit={3}>{message}</Text> : null}
          </Card>

          {/* —— 01 数据源 —— */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle index="01" title="数据源" hint="GETIFADDRS" />
            <Card pad={CARD_PAD}>
              <Text font={10} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{"网卡"}</Text>
              <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                {IFACE_OPTIONS.map((opt) => (
                  <Chip key={opt.value} label={opt.label} active={prefs.iface === opt.value} onTap={() => update({ iface: opt.value })} />
                ))}
                <Spacer minLength={0} />
              </HStack>

              <Text font={10} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{"采样间隔"}</Text>
              <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                {INTERVAL_OPTIONS.map((opt) => (
                  <Chip key={opt.value} label={opt.label} active={prefs.intervalMs === opt.value} onTap={() => update({ intervalMs: opt.value })} />
                ))}
                <Spacer minLength={0} />
              </HStack>

              <Rectangle fill={C.divider} frame={{ width: innerW, height: 1 }} />

              <ToggleRow
                title="演示模式"
                subtitle="生成模拟流量（不读系统网卡），用来预览波形 / 实时活动"
                value={prefs.demo}
                onChanged={(v: boolean) => update({ demo: v })}
              />
              {!isMac ? (
                <ToggleRow
                  title="后台保持"
                  subtitle="静音音频保活，锁屏 / 切后台后继续采样（略耗电）"
                  value={prefs.keepAlive}
                  onChanged={(v: boolean) => update({ keepAlive: v })}
                />
              ) : null}
              {!isMac ? (
                <ToggleRow
                  title="锁屏实时活动"
                  subtitle="在锁屏 / 灵动岛显示实时上下行速度 + 10 秒迷你心电图（需 iOS 16.2+）"
                  value={prefs.liveActivity}
                  onChanged={(v: boolean) => update({ liveActivity: v })}
                />
              ) : null}
              <ToggleRow
                title="Loon 本地桥接"
                subtitle="在本机 127.0.0.1 起一个 HttpServer，供 Loon 插件上报状态 / 读取速度"
                value={prefs.bridge}
                onChanged={(v: boolean) => update({ bridge: v })}
              />

              <Rectangle fill={C.divider} frame={{ width: innerW, height: 1 }} />

              <HStack alignment="center" spacing={10} frame={{ maxWidth: "infinity" }}>
                <Button title="测试数据源" buttonStyle="borderless" controlSize="small" tint={C.accent} action={() => { void doProbe() }} />
                <Text font={10} fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{isMac ? "读一次网卡计数（getifaddrs / sysctl / netstat）" : "读一次 getifaddrs 并显示各网卡累计字节"}</Text>
                <Spacer minLength={0} />
              </HStack>
              {probeMsg ? <Text font={10} fontDesign="monospaced" foregroundStyle={probeColor} lineLimit={4}>{probeMsg}</Text> : null}

              <Rectangle fill={C.divider} frame={{ width: innerW, height: 1 }} />

              <Text font={10} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{"LOON 桥接端口"}</Text>
              <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                <TextField
                  title="端口"
                  value={portText}
                  onChanged={(v: string) => setPortText(v)}
                  prompt="18960"
                  textFieldStyle="plain"
                  keyboardType="numberPad"
                  font={14}
                  padding={{ horizontal: 12, vertical: 9 }}
                  frame={{ width: 116, alignment: "leading" }}
                  background={{ style: C.field, shape: { type: "rect", cornerRadius: 10 } }}
                  overlay={<RoundedRectangle cornerRadius={10} stroke={{ shapeStyle: C.divider, strokeStyle: { lineWidth: 1 } }} />}
                />
                <Button title="应用" buttonStyle="bordered" buttonBorderShape={{ roundedRectangleRadius: 10 }} controlSize="small" action={applyPort} />
                <Text font={10} foregroundStyle={C.faint} lineLimit={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  {"要和 Loon 插件 [Argument] 里的 port 保持一致"}
                </Text>
              </HStack>
            </Card>
          </VStack>

          {/* —— 02 Loon 联动 —— */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle index="02" title="Loon 联动" hint="BRIDGE" />
            <Card pad={CARD_PAD}>
              <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                <Text font={11} foregroundStyle={loonOnline ? C.accent : C.faint} lineLimit={1}>{"●"}</Text>
                <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Text font={14} fontWeight="bold" foregroundStyle={C.text} lineLimit={1}>{loonTitle}</Text>
                  <Text font={10} fontDesign="monospaced" foregroundStyle={C.muted} lineLimit={2}>{loonDetail}</Text>
                </VStack>
                <Link url="loon://">
                  <Text font={12} fontWeight="bold" foregroundStyle={C.amber} lineLimit={1} padding={{ horizontal: 10, vertical: 5 }} background={{ style: C.amberSoft, shape: "capsule" }}>{"打开 Loon"}</Text>
                </Link>
              </HStack>

              <Rectangle fill={C.divider} frame={{ width: innerW, height: 1 }} />

              <Text font={10} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={1}>{"要显示哪个策略组（跟着 Loon 里的选择变）"}</Text>
              <ScrollView axes="horizontal" scrollIndicator="never" frame={{ width: innerW, alignment: "leading" }}>
                <HStack alignment="center" spacing={8}>
                  <Chip label="自动" active={!prefs.loonGroup} onTap={() => chooseGroup("")} />
                  {groupOpts.map((name) => (
                    <Chip key={name} label={name} active={prefs.loonGroup === name} onTap={() => chooseGroup(name)} />
                  ))}
                </HStack>
              </ScrollView>
              <TextField
                title="策略组名"
                value={groupText}
                onChanged={(v: string) => setGroupText(v)}
                prompt="手动填 Loon 里的策略组名，如：全球策略 / 节点选择 / 油管视频"
                textFieldStyle="plain"
                autocorrectionDisabled
                font={13}
                padding={{ horizontal: 12, vertical: 9 }}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                background={{ style: C.field, shape: { type: "rect", cornerRadius: 10 } }}
                overlay={<RoundedRectangle cornerRadius={10} stroke={{ shapeStyle: C.divider, strokeStyle: { lineWidth: 1 } }} />}
              />
              <HStack alignment="center" spacing={10} frame={{ maxWidth: "infinity" }}>
                <Button
                  title={prefs.loonGroup ? `✓ 正在显示：${prefs.loonGroup}` : "应用策略组"}
                  buttonStyle="bordered"
                  buttonBorderShape={{ roundedRectangleRadius: 10 }}
                  controlSize="small"
                  action={() => chooseGroup(groupText)}
                />
                <Spacer minLength={0} />
                <Text font={9} foregroundStyle={C.faint} lineLimit={2} frame={{ maxWidth: 150, alignment: "trailing" }}>
                  {"选完回传给 Loon 插件，15 秒内按该组上报"}
                </Text>
              </HStack>

              <Rectangle fill={C.divider} frame={{ width: innerW, height: 1 }} />

              <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                <Text font={10} fontDesign="monospaced" foregroundStyle={bridgeInfo && bridgeInfo.ok ? C.accentDim : (bridgeInfo ? C.red : C.faint)} lineLimit={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>{bridgeText}</Text>
                <Button title="调试信息" buttonStyle="borderless" controlSize="small" tint={C.muted} action={showLoonDebug} />
                <Button title="查看 JSON" buttonStyle="borderless" controlSize="small" tint={C.accent} action={() => openHttp(`http://127.0.0.1:${prefs.port}/netecg/speed`)} />
              </HStack>

              <Text font={11} foregroundStyle={C.muted} lineLimit={10}>
                {"① 导入 loon/NetECG.plugin（或从 loon-plugins 仓库 loon-netecg/ 安装）并启用，Loon「插件」里能看到「NetECG 流量心电图 · Loon 桥接」。\n② 本页保持打开（或打开上面的「后台保持」），桥接 127.0.0.1:18960 才在线。\n③ 上面选一个策略组（或手填组名）：Loon 下一轮会按该组回报当前选中项，这里、大号组件会跟着你在 Loon 里的选择变；「自动」按常见主策略组挑。\n④ 插件参数 threshold（KB/s）> 0 时，上下行超阈值发通知，点通知跳回 Scripting 看实时波形。Loon API 不暴露流量计数，上下行数据来自 iOS 网卡计数（getifaddrs）。"}
              </Text>
            </Card>
          </VStack>

          {/* —— 03 说明 —— */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle index="03" title="说明" hint="HOW IT WORKS" />
            <Card pad={CARD_PAD}>
              {STEPS.map((step, i) => (
                <HStack key={i} alignment="top" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Text font={11} fontWeight="heavy" fontDesign="monospaced" foregroundStyle={C.accent} frame={{ width: 20, alignment: "leading" }} lineLimit={1}>{`0${i + 1}`}</Text>
                  <Text font={12} foregroundStyle={C.muted} frame={{ maxWidth: "infinity", alignment: "leading" }}>{step}</Text>
                </HStack>
              ))}
              <Rectangle fill={C.divider} frame={{ width: innerW, height: 1 }} />
              <Text font={10} fontDesign="monospaced" foregroundStyle={C.faint} lineLimit={4}>
                {isMac
                  ? "· 流量 = 整台 Mac 所有 App 的网卡收发字节，来自 getifaddrs / sysctl / netstat -ibn；32 位计数器按 4GB 回绕处理。\n· Mac 上不显示锁屏实时活动；桌面组件是静态快照，由本页采样时定期请求刷新。真正的实时波形看本页。\n· 浅色 / 深色跟随系统；演示数据始终带 DEMO 标记。"
                  : "· 流量 = 整机所有 App 的网卡收发字节（不是只有 Scripting），来自 getifaddrs 的 ifi_ibytes / ifi_obytes，32 位计数器按 4GB 回绕处理。\n· 桌面组件是静态快照：由本页采样时每隔 30 秒请求刷新一次（WidgetKit 会节流）；真正的实时波形看本页或锁屏实时活动。\n· 浅色 / 深色跟随系统；演示数据始终带 DEMO 标记。"}
              </Text>
              <Text font={10} fontDesign="monospaced" foregroundStyle={C.faint}>{`NetECG v${VERSION} · getifaddrs + ECG + Loon bridge`}</Text>
            </Card>
          </VStack>

        </VStack>
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}

const STEPS = [
  "点「开始监测」→ 本页每秒读取一次网卡计数并画出双导联心电图（上跳 = 下载，下跳 = 上传）。",
  "长按主屏幕 → 添加 Scripting 小组件 → 编辑 → 选 NetECG；组件显示最近一段波形与速度。",
  "想锁屏看：打开「锁屏实时活动」并开始监测（会同时开启静音音频保活）。",
  "想联动 Loon：导入 loon/NetECG.plugin 并启用，本页保持打开 → 在「Loon 联动」里选要跟随的策略组，切换节点后 15 秒内这里和组件跟着变。",
]

export { Main }

async function run() {
  try {
    await Navigation.present(<Main />)
  } catch (e) {
    try {
      await Dialog.alert({
        title: "NetECG 出错了",
        message: e instanceof Error ? (e.message + "\n" + (e.stack || "")) : String(e),
      })
    } catch {}
  } finally {
    Script.exit()
  }
}

run()
