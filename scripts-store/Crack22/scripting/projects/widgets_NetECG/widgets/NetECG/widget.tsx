// NetECG · 主屏幕组件（widget.tsx）
//
// 只做一件事：读 Storage 快照 → 画「流量心电图」。
// 实时采样在 index.tsx（主 App 页面）里做；组件无法常驻采样（WidgetKit 限制）。
//
// 三尺寸：small 155×155 / medium 329×155 / large 329×345（以 Widget.displaySize 为准）

import { Canvas, EnvironmentValuesReader, HStack, Image, Rectangle, Spacer, Text, VStack, Widget } from "scripting"
// Device / Storage 是 Scripting 全局对象
declare const Device: { colorScheme?: "light" | "dark" }

import {
  APP_NAME, WIDGET_WINDOW_SEC,
  type Sample, type Snapshot,
} from "./lib/types"
import { loadPrefs, loadSnapshot } from "./lib/store"
import {
  fmtAgo, fmtBytes, fmtHM, fmtLink, fmtSpeed, fitFont,
} from "./lib/format"
import { buildTrafficBeats, pickWaveRef, windowSamples, type TrafficBeat } from "./lib/ecg"
import { paletteFor, type Palette, type Scheme } from "./lib/theme"
import { drawTrafficScreen, drawFlatLine, type Ctx2D } from "./lib/render"
import { loonDisplay } from "./lib/bridge"

type Family = "small" | "medium" | "large"

function family(): Family {
  try {
    const f = String((Widget as any).family || "systemMedium").toLowerCase()
    if (f.indexOf("small") >= 0) return "small"
    if (f.indexOf("large") >= 0 || f.indexOf("extra") >= 0) return "large"
  } catch {}
  return "medium"
}

function displaySize(fam: Family): { w: number; h: number } {
  try {
    const s: any = (Widget as any).displaySize
    if (s && typeof s.width === "number" && typeof s.height === "number" && s.width > 0 && s.height > 0) {
      return { w: s.width, h: s.height }
    }
  } catch {}
  if (fam === "small") return { w: 155, h: 155 }
  if (fam === "large") return { w: 329, h: 345 }
  return { w: 329, h: 155 }
}

function legacyScheme(): Scheme {
  try {
    return Device.colorScheme === "light" ? "light" : "dark"
  } catch {
    return "dark"
  }
}

// —— 原生视图用的动态色（Canvas 内用 paletteFor 的字符串色）——
const DYN = {
  down: { light: "#00A65A", dark: "#3DFFB0" },
  up: { light: "#D97A00", dark: "#FFB84D" },
  text: { light: "#0B1F16", dark: "#E6FFF0" },
  muted: { light: "rgba(11,31,22,0.64)", dark: "rgba(200,255,225,0.64)" },
  faint: { light: "rgba(11,31,22,0.42)", dark: "rgba(200,255,225,0.40)" },
  bg: { light: "#FFFFFF", dark: "#03100C" },
  card: { light: "rgba(0,0,0,0.04)", dark: "rgba(255,255,255,0.06)" },
  border: { light: "rgba(0,166,90,0.20)", dark: "rgba(61,255,176,0.16)" },
  amber: { light: "#B45309", dark: "#FFC53D" },
  red: { light: "#C22F35", dark: "#FF6559" },
} as const

const FAMILY_WINDOW: Record<Family, { sec: number; beats: number }> = {
  small: { sec: WIDGET_WINDOW_SEC.small, beats: 10 },
  medium: { sec: WIDGET_WINDOW_SEC.medium, beats: 18 },
  large: { sec: WIDGET_WINDOW_SEC.large, beats: 26 },
}

interface ViewData {
  snap: Snapshot | null
  beats: TrafficBeat[]
  pal: Palette
  scheme: Scheme
  live: boolean
  stale: boolean
  paused: boolean
  statusText: string
  statusInk: any
  now: number
  ageMs: number
  loon: ReturnType<typeof loonDisplay>
  demo: boolean
  linkText: string
}

function runURL(): string | undefined {
  try {
    const S: any = (globalThis as any).Script
    const name = S && typeof S.name === "string" && S.name ? S.name : APP_NAME
    if (S && typeof S.createRunSingleURLScheme === "function") return S.createRunSingleURLScheme(name)
    if (S && typeof S.createRunURLScheme === "function") return S.createRunURLScheme(name)
    return "scripting://run/" + encodeURIComponent(name)
  } catch {
    return "scripting://run/" + APP_NAME
  }
}

function buildViewData(fam: Family, scheme: Scheme, snap0: Snapshot | null, now: number, watchGroup = ""): ViewData {
  const window = FAMILY_WINDOW[fam]
  const pal = paletteFor(scheme)
  if (!snap0 || !Array.isArray(snap0.samples)) {
    return {
      snap: null, beats: [], pal, scheme, live: false, stale: false, paused: false,
      statusText: "IDLE", statusInk: DYN.faint, now, ageMs: 0,
      loon: loonDisplay(null, now), demo: false, linkText: "",
    }
  }
  const snap = snap0
  const ageMs = Math.max(0, now - (snap.updatedAt || 0))
  const staleLimit = Math.max(20_000, (snap.intervalMs || 1000) * 6)
  const stale = !!snap.running && ageMs > staleLimit
  const live = !!snap.running && !stale && !snap.error
  const paused = !snap.running
  const demo = snap.source === "demo"
  const statusText = snap.error ? "● ERR" : live ? "● LIVE" : paused ? "○ PAUSED" : stale ? "○ STALE" : "○ WAIT"
  const statusInk = snap.error ? DYN.red : live ? DYN.down : stale ? DYN.amber : DYN.faint
  // 以快照自身的时间作为窗口右端：组件显示的是「上次采样那一段」的波形
  const endT = snap.updatedAt || now
  const windowMs = window.sec * 1000
  let list: Sample[] = windowSamples(snap.samples, endT, windowMs)
  if (list.length > window.beats) list = list.slice(-window.beats)
  const refDown = pickWaveRef(list.map((s) => s.d), snap.downPeak || 0)
  const refUp = pickWaveRef(list.map((s) => s.u), snap.upPeak || 0)
  const beats = buildTrafficBeats(list, {
    refDown, refUp, seed: `${APP_NAME}|widget|${fam}|${snap.startedAt || 0}`, padTo: window.beats,
  })
  const loon = loonDisplay(snap.loon || null, now, watchGroup)
  const linkText = demo ? "DEMO" : (snap.ifaceLabel ? `${fmtLink(snap.link)} · ${snap.ifaceLabel}` : fmtLink(snap.link))
  return { snap, beats, pal, scheme, live, stale, paused, statusText, statusInk, now, ageMs, loon, demo, linkText }
}

function drawFor(v: ViewData) {
  return (ctx: Ctx2D, size: { width: number; height: number }) => {
    try {
      drawTrafficScreen(ctx, size.width, size.height, v.pal, v.beats, { ampFrac: 0.45, lineWidth: 1.4, glow: true })
    } catch {
      try { drawFlatLine(ctx, { x: 0, y: 0, w: size.width, h: size.height }, v.pal) } catch {}
    }
  }
}

function EmptyView({ fam }: { fam: Family }) {
  const small = fam === "small"
  return (
    <VStack alignment="center" spacing={small ? 4 : 6} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
      <Image systemName="waveform.path.ecg" foregroundStyle={DYN.down} frame={{ width: small ? 26 : 30, height: small ? 26 : 30 }} />
      <Text font={small ? 12 : 14} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.text} lineLimit={1}>{"NetECG"}</Text>
      <Text font={small ? 9 : 11} foregroundStyle={DYN.muted} lineLimit={2} multilineTextAlignment="center">
        {"打开 NetECG 脚本开始监测"}
      </Text>
      {!small ? (
        <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>
          {"流量心电图 · 上行 / 下行实时波形"}
        </Text>
      ) : null}
    </VStack>
  )
}

// —— 小号 155×155 ——
function SmallWidget({ v, ww, hh }: { v: ViewData; ww: number; hh: number }) {
  const padX = 12
  const innerW = Math.max(40, ww - padX * 2)
  const s = v.snap
  if (!s) {
    return (
      <VStack spacing={0} padding={{ horizontal: 10, vertical: 10 }} frame={{ width: ww, height: hh, alignment: "center" }} >
        <EmptyView fam="small" />
      </VStack>
    )
  }
  const downText = `↓ ${fmtSpeed(s.down)}`
  const upText = `↑ ${fmtSpeed(s.up)}`
  const dSize = fitFont(downText, innerW, [23, 20, 17, 15, 13])
  const uSize = fitFont(upText, innerW - 46, [14, 12, 11, 10])
  const waveH = Math.max(36, Math.min(56, Math.round(hh * 0.30)))
  return (
    <VStack spacing={0} padding={{ horizontal: padX, vertical: 11 }} frame={{ width: ww, height: hh, alignment: "leading" }} >
      <HStack alignment="center" spacing={4} frame={{ width: innerW, height: 13 }}>
        <Text font={9} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.down} lineLimit={1}>{"NET ECG"}</Text>
        {v.demo ? <Text font={8} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.amber} lineLimit={1}>{"DEMO"}</Text> : null}
        <Spacer minLength={0} />
        <Text font={8} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={v.statusInk} lineLimit={1}>{v.statusText}</Text>
      </HStack>
      <Text font={dSize} fontWeight="heavy" fontDesign="monospaced" foregroundStyle={DYN.down} lineLimit={1} minimumScaleFactor={0.6} padding={{ top: 3 }}>
        {downText}
      </Text>
      <Canvas
        frame={{ width: innerW, height: waveH }}
        clipShape={{ type: "rect", cornerRadius: 8 }}
        draw={drawFor(v)}
      />
      <HStack alignment="center" spacing={4} frame={{ width: innerW }}>
        <Text font={uSize} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.up} lineLimit={1}>{upText}</Text>
        <Spacer minLength={0} />
        <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{fmtHM(s.updatedAt)}</Text>
      </HStack>
      <Spacer minLength={0} />
      <Text font={8} fontWeight="medium" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1} frame={{ width: innerW }}>
        {v.stale ? `无更新 · ${fmtAgo(s.updatedAt, v.now)}` : v.linkText}
      </Text>
    </VStack>
  )
}

// —— 中号 329×155 ——
function MediumWidget({ v, ww, hh }: { v: ViewData; ww: number; hh: number }) {
  const padX = 12
  const padY = 10
  const innerW = Math.max(120, ww - padX * 2)
  const s = v.snap
  if (!s) {
    return (
      <VStack spacing={0} padding={{ horizontal: 14, vertical: 12 }} frame={{ width: ww, height: hh, alignment: "center" }} >
        <EmptyView fam="medium" />
      </VStack>
    )
  }
  const leftW = 108
  const gap = 8
  const waveW = Math.max(80, innerW - leftW - gap)
  const waveH = Math.max(60, hh - padY * 2 - 14 - 5 - 12 - 10)
  const downText = `↓ ${fmtSpeed(s.down)}`
  const upText = `↑ ${fmtSpeed(s.up)}`
  const dSize = fitFont(downText, leftW, [25, 22, 19, 16, 14])
  const uSize = fitFont(upText, leftW, [17, 15, 13, 12, 11])
  return (
    <VStack spacing={0} padding={{ horizontal: padX, vertical: padY }} frame={{ width: ww, height: hh, alignment: "leading" }} >
      <HStack alignment="center" spacing={5} frame={{ width: innerW, height: 13 }}>
        <Text font={9} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.down} lineLimit={1}>{"NET ECG"}</Text>
        <Text font={9} fontWeight="medium" foregroundStyle={DYN.muted} lineLimit={1}>{"流量心电"}</Text>
        {v.demo ? <Text font={8} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.amber} lineLimit={1}>{"DEMO"}</Text> : null}
        <Spacer minLength={0} />
        <Text font={8} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={v.statusInk} lineLimit={1}>{v.statusText}</Text>
        <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{v.demo ? "" : fmtLink(s.link)}</Text>
      </HStack>
      <HStack alignment="center" spacing={gap} frame={{ width: innerW, height: waveH }} padding={{ top: 5 }}>
        <VStack alignment="leading" spacing={0} frame={{ width: leftW, height: waveH, alignment: "topLeading" }}>
          <Text font={8} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{"下载 DOWN"}</Text>
          <Text font={dSize} fontWeight="heavy" fontDesign="monospaced" foregroundStyle={DYN.down} lineLimit={1} minimumScaleFactor={0.6}>
            {downText}
          </Text>
          <Spacer minLength={0} />
          <Text font={8} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{"上传 UP"}</Text>
          <Text font={uSize} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.up} lineLimit={1} minimumScaleFactor={0.6}>
            {upText}
          </Text>
        </VStack>
        <Canvas
          frame={{ width: waveW, height: waveH }}
          clipShape={{ type: "rect", cornerRadius: 10 }}
          draw={drawFor(v)}
        />
      </HStack>
      <HStack alignment="center" spacing={5} frame={{ width: innerW, height: 12 }} padding={{ top: 5 }}>
        <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>
          {v.stale ? `无更新 · ${fmtAgo(s.updatedAt, v.now)}` : `峰值 ${fmtSpeed(s.downPeak)} · 累计 ${fmtBytes(s.totalDown + s.totalUp)}`}
        </Text>
        <Spacer minLength={0} />
        <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{`更新 ${fmtHM(s.updatedAt)}`}</Text>
      </HStack>
    </VStack>
  )
}

// —— 大号 329×345 ——
function LargeWidget({ v, ww, hh }: { v: ViewData; ww: number; hh: number }) {
  const padX = 14
  const padY = 12
  const innerW = Math.max(120, ww - padX * 2)
  const s = v.snap
  if (!s) {
    return (
      <VStack spacing={0} padding={{ horizontal: 16, vertical: 16 }} frame={{ width: ww, height: hh, alignment: "center" }} >
        <EmptyView fam="large" />
      </VStack>
    )
  }
  const waveH = Math.max(88, Math.min(128, Math.round(hh * 0.34)))
  const downText = `↓ ${fmtSpeed(s.down)}`
  const upText = `↑ ${fmtSpeed(s.up)}`
  const dSize = fitFont(downText, innerW - 112, [34, 30, 26, 22, 18])
  const uSize = fitFont(upText, 116, [25, 22, 19, 16, 14])
  const totalText = fmtBytes(s.totalDown + s.totalUp)
  return (
    <VStack spacing={0} padding={{ horizontal: padX, vertical: padY }} frame={{ width: ww, height: hh, alignment: "leading" }} >
      {/* 顶栏 */}
      <HStack alignment="center" spacing={6} frame={{ width: innerW, height: 14 }}>
        <Image systemName="waveform.path.ecg" foregroundStyle={DYN.down} frame={{ width: 14, height: 14 }} />
        <Text font={11} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.down} lineLimit={1}>{"NET ECG"}</Text>
        <Text font={10} fontWeight="medium" foregroundStyle={DYN.muted} lineLimit={1}>{"流量心电监护"}</Text>
        {v.demo ? <Text font={9} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.amber} lineLimit={1}>{"DEMO"}</Text> : null}
        <Spacer minLength={0} />
        <Text font={9} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={v.statusInk} lineLimit={1}>{v.statusText}</Text>
      </HStack>

      {/* 大号读数 */}
      <HStack alignment="top" spacing={8} frame={{ width: innerW }} padding={{ top: 8 }}>
        <VStack alignment="leading" spacing={0} frame={{ width: innerW - 112, alignment: "leading" }}>
          <Text font={8} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{"下载 DOWNLOAD"}</Text>
          <Text font={dSize} fontWeight="heavy" fontDesign="monospaced" foregroundStyle={DYN.down} lineLimit={1} minimumScaleFactor={0.6}>
            {downText}
          </Text>
        </VStack>
        <VStack alignment="trailing" spacing={0} frame={{ width: 104, alignment: "trailing" }}>
          <Text font={8} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{"上传 UPLOAD"}</Text>
          <Text font={uSize} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.up} lineLimit={1} minimumScaleFactor={0.6}>
            {upText}
          </Text>
          <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1} padding={{ top: 2 }}>
            {v.demo ? "DEMO DATA" : (s.ifaceLabel ? `${fmtLink(s.link)} · ${s.ifaceLabel}` : fmtLink(s.link))}
          </Text>
        </VStack>
      </HStack>

      {/* 大波形 */}
      <Canvas
        frame={{ width: innerW, height: waveH }}
        clipShape={{ type: "rect", cornerRadius: 12 }}
        draw={drawFor(v)}
      />

      {/* 三格统计 */}
      <HStack alignment="center" spacing={8} frame={{ width: innerW }} padding={{ top: 8 }}>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={7} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{"峰值下载 PEAK ↓"}</Text>
          <Text font={12} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.text} lineLimit={1} minimumScaleFactor={0.7}>{fmtSpeed(s.downPeak)}</Text>
        </VStack>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={7} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{"峰值上传 PEAK ↑"}</Text>
          <Text font={12} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.text} lineLimit={1} minimumScaleFactor={0.7}>{fmtSpeed(s.upPeak)}</Text>
        </VStack>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={7} fontWeight="semibold" fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{"本次累计 TOTAL"}</Text>
          <Text font={12} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.text} lineLimit={1} minimumScaleFactor={0.7}>{totalText}</Text>
        </VStack>
      </HStack>

      <Spacer minLength={4} />
      <Rectangle fill={DYN.border} frame={{ width: innerW, height: 1 }} />
      <Spacer minLength={4} />

      {/* Loon 行 + 底栏 */}
      <HStack alignment="center" spacing={6} frame={{ width: innerW }}>
        <Text font={9} foregroundStyle={v.loon.online ? DYN.down : DYN.faint} lineLimit={1}>{"●"}</Text>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={10} fontWeight="semibold" foregroundStyle={DYN.text} lineLimit={1}>{v.loon.title}</Text>
          <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{v.loon.detail}</Text>
        </VStack>
        <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1}>{fmtHM(s.updatedAt)}</Text>
      </HStack>
      <Spacer minLength={3} />
      <Text font={8} fontDesign="monospaced" foregroundStyle={DYN.faint} lineLimit={1} frame={{ width: innerW }}>
        {v.stale
          ? `数据已过期 · ${fmtAgo(s.updatedAt, v.now)}（打开脚本开始实时监测）`
          : `窗口 ${FAMILY_WINDOW.large.sec}s · 采样 ${(s.intervalMs / 1000).toFixed(s.intervalMs % 1000 === 0 ? 0 : 1)}s · ${s.samples.length} 拍`}
      </Text>
    </VStack>
  )
}

function WidgetBody({ scheme }: { scheme: Scheme }) {
  const fam = family()
  const sz = displaySize(fam)
  const ww = Math.max(40, Math.round(sz.w))
  const hh = Math.max(40, Math.round(sz.h))
  const snap = loadSnapshot()
  const prefs = loadPrefs()
  const now = Date.now()
  // 快照不存在时给出空态（不伪造数据）
  const v = buildViewData(fam, scheme, snap, now, prefs.loonGroup)
  const url = runURL()
  const body = fam === "small"
    ? <SmallWidget v={v} ww={ww} hh={hh} />
    : fam === "medium"
      ? <MediumWidget v={v} ww={ww} hh={hh} />
      : <LargeWidget v={v} ww={ww} hh={hh} />
  // widgetURL 挂在最外层（Link 会覆盖 widgetURL，所以不包 Link）
  return (
    <VStack spacing={0} frame={{ width: ww, height: hh, alignment: "topLeading" }} widgetBackground={DYN.bg} widgetURL={url}>
      {body}
    </VStack>
  )
}

function NetEcgWidget() {
  return (
    <EnvironmentValuesReader keys={["colorScheme"]}>
      {(env: any) => {
        try {
          return <WidgetBody scheme={env && env.colorScheme === "light" ? "light" : "dark"} />
        } catch (e) {
          try { return <WidgetBody scheme={legacyScheme()} /> } catch (e2) { return <Text font={12} fontWeight="bold">{"NetECG"}</Text> }
        }
      }}
    </EnvironmentValuesReader>
  )
}

function ErrorWidget({ message }: { message: string }) {
  return (
    <VStack spacing={4} padding={10} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }} widgetBackground={DYN.bg}>
      <Text font={13} fontWeight="bold" fontDesign="monospaced" foregroundStyle={DYN.down} lineLimit={1}>{"NetECG"}</Text>
      <Text font={10} foregroundStyle={DYN.muted} lineLimit={4} multilineTextAlignment="center">{message}</Text>
    </VStack>
  )
}

// 兼容没有 EnvironmentValuesReader 的旧环境：直接渲染时读 Device
function NetEcgWidgetFallback() {
  return <WidgetBody scheme={legacyScheme()} />
}

export { buildViewData, WidgetBody, NetEcgWidget, NetEcgWidgetFallback }

try {
  Widget.present(<NetEcgWidget />)
} catch (e) {
  try { console.error("NetECG widget render fallback:", e) } catch {}
  try {
    Widget.present(<NetEcgWidgetFallback />)
  } catch (e2) {
    try { console.error("NetECG widget fallback failed:", e2) } catch {}
    try {
      Widget.present(<WidgetBody scheme={legacyScheme()} />)
    } catch (e3) {
      try {
        const msg = e3 && (e3 as any).message ? String((e3 as any).message) : String(e3)
        Widget.present(<ErrorWidget message={"组件渲染失败：" + msg.slice(0, 120)} />)
      } catch {}
    }
  }
}
