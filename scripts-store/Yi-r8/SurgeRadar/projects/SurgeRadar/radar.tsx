// Surge Radar v2.5.0 组件库：主题 / 标题行 / 出口地图 / 平台区 / 统计条 / 节点排行
// 布局数值复刻 zinhan666/LoonRadar v8.3.6（theme500 / ui542 / networkCard / 平台格 / 分色排行）
// 数据层在 data.ts，交互 intent 在 app_intents.tsx，本文件只负责渲染。
import * as Runtime from "scripting"
import {
  VStack, HStack, ZStack, Text, Image, Spacer, Button, Link,
  Capsule, RoundedRectangle, PathShape, Path, Script, Widget,
} from "scripting"
import {
  SITES, fmtBytes, flowBytes, trafficPercent, cityLabel, loadSpeed,
  canvasStyle, mixHex, modeInk,
} from "./data"
import {
  RefreshIntent, LatencyIntent, DownloadIntent, IPIntent,
  MediaIntent, AIIntent, RangeIntent, BoardIntent,
} from "./app_intents"

// ---------- 主题（原包 theme500 / ui542） ----------
export const theme500 = {
  canvas: { light: "#F1F5FA", dark: "#0D1522" }, card: { light: "#FFFFFF", dark: "#172233" },
  tile: { light: "#F3F6FB", dark: "#202F43" }, blue: { light: "#1468C5", dark: "#78B9FF" },
  purple: { light: "#6752B1", dark: "#BEB0FF" }, green: { light: "#097E63", dark: "#4BDBAD" },
  amber: { light: "#945513", dark: "#FFC479" }, ink: { light: "#15263D", dark: "#F0F5FC" },
  muted: { light: "#586C85", dark: "#A3B4CA" }, line: { light: "#DBE4ED", dark: "#304157" },
  soft: { light: "#E6F1FF", dark: "#223B57" }, lavender: { light: "#F0EDFF", dark: "#312F52" },
  red: { light: "#B42A3D", dark: "#FF898E" },
  down: { light: "#205EAA", dark: "#86C1FF" }, up: { light: "#6751A3", dark: "#C0B3FF" },
}
export const ui542 = { brand: 11.5, title: 11, value: 11.5, label: 9.5, caption: 8.5, radius: 18, icon: 18, gap: 6 }

// skin: auto 跟随系统（{light,dark} 对象），light/dark 强制单色
let SKIN = "auto"
export function setSkin(skin?: string) {
  SKIN = skin === "light" || skin === "dark" ? skin : "auto"
}
// 外观设置（v2.5.0）：bg 为空时完全保持默认配色
let APPEARANCE: any = {}
export function setAppearance(settings?: any) {
  APPEARANCE = settings && typeof settings === "object" ? settings : {}
}
function pick(c: { light: string; dark: string }): any {
  return SKIN === "light" ? c.light : SKIN === "dark" ? c.dark : c
}
function T(): Record<string, any> {
  const out: Record<string, any> = {}
  for (const k of Object.keys(theme500)) out[k] = pick((theme500 as any)[k])
  const bg = APPEARANCE.bg
  if (typeof bg === "string" && bg) {
    // 卡片只沾一点背景色、与画布拉开明度差，边框线染深一档，
    // 否则卡片和画布糊成一片、轮廓看不清（真机薄荷绿实测）
    const amounts: Record<string, [number, number]> = {
      card: [0.02, 0.08], tile: [0.06, 0.14], soft: [0.08, 0.16],
      lavender: [0.08, 0.16], line: [0.35, 0.30],
    }
    for (const k of Object.keys(amounts)) {
      const base = (theme500 as any)[k]
      out[k] = pick({
        light: mixHex(base.light, bg, amounts[k][0]),
        dark: mixHex(base.dark, bg, amounts[k][1]),
      })
    }
  }
  return out
}
const flex = { minWidth: 0, maxWidth: "infinity" as const, alignment: "leading" as const }
const column = { minWidth: 0, maxWidth: "infinity" as const, alignment: "center" as const }

export function purityTint(score: any, old = false): any {
  const t = T()
  if (old || typeof score !== "number" || !isFinite(score)) return t.muted
  return score < 50 ? t.red : score < 70 ? t.amber
    : score < 90 ? pick({ light: "#107383", dark: "#63CFDC" }) : t.green
}
export function latencyTint(ms: any): any {
  const t = T()
  if (typeof ms !== "number" || !isFinite(ms)) return t.muted
  return ms <= 100 ? t.green : ms <= 200 ? t.blue : ms <= 400 ? t.amber : t.red
}
function divider(height: number) {
  return <Capsule frame={{ width: 0.5, height }} fill={T().line} />
}
function panel() {
  // 不描边（真机实测描边生硬），轮廓靠卡片与画布的明度差立住
  return <RoundedRectangle cornerRadius={ui542.radius} style="continuous" fill={T().card} />
}
export function canvasBackground() {
  const size: any = (Widget as any).displaySize
  const valid = (v: any) => isFinite(v) && v >= 120 && v <= 1600
  const frame = size && valid(size.width) && valid(size.height)
    ? { width: Math.ceil(size.width) + 32, height: Math.ceil(size.height) + 32 }
    : { maxWidth: "infinity" as const, maxHeight: "infinity" as const }
  const bg = canvasStyle(APPEARANCE.bg ?? null, APPEARANCE.bgEnd ?? null, SKIN)
  return <RoundedRectangle cornerRadius={0} frame={frame} fill="clear"
    widgetBackground={bg ?? T().canvas} ignoresSafeArea={true} />
}
export function surface(content: any) {
  return <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    background={canvasBackground()}>{content}</ZStack>
}

// ---------- 小工具 ----------
export function hhmm(ts: any): string {
  const n = Number(ts)
  if (!isFinite(n) || n <= 0) return "--:--"
  const d = new Date(n < 1e12 ? n * 1000 : n)
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}
function ageMs(ts: any): number {
  const n = Number(ts)
  if (!isFinite(n) || n <= 0) return Infinity
  return Date.now() - (n < 1e12 ? n * 1000 : n)
}
export function fmtDuration(sec: any): string {
  const s = Math.floor(Number(sec))
  if (!isFinite(s) || s <= 0) return ""
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60), ss = s % 60
  const pad = (x: number) => String(x).padStart(2, "0")
  if (d > 0) return `${d}天 ${h}:${pad(m)}:${pad(ss)}`
  if (h > 0) return `${h}:${pad(m)}:${pad(ss)}`
  return `${m}:${pad(ss)}`
}
export function modeLabel(mode: any): string {
  const m = String(mode ?? "").trim()
  if (m === "rule" || m === "auto" || m === "自动分流") return "规则模式"
  if (m === "proxy" || m === "global") return "全局代理"
  if (m === "direct") return "全局直连"
  return m || "--"
}
function modeTint(label: string): any {
  const t = T()
  const custom = label === "全局代理" ? APPEARANCE.modeProxy
    : label === "全局直连" ? APPEARANCE.modeDirect
    : label === "规则模式" ? APPEARANCE.modeRule : null
  if (typeof custom === "string" && custom) return pick(modeInk(custom))
  if (label === "全局代理") return t.purple
  if (label === "全局直连") return t.green
  if (/失败|未运行|异常/.test(label)) return t.red
  if (label === "规则模式") return t.blue
  return t.muted
}
export function maskIp(ip: any): string {
  const s = String(ip ?? "").trim()
  const v4 = s.match(/^(\d{1,3})\.\d{1,3}\.\d{1,3}\.(\d{1,3})$/)
  if (v4) return `${v4[1]}.*.*.${v4[2]}`
  if (s.includes(":")) {
    const parts = s.split(":").filter(Boolean)
    if (parts.length >= 2) return `${parts[0]}:*:*:${parts[parts.length - 1]}`
  }
  return s || "--"
}
function shortISP(ip: any): string {
  const full = ip?.isp
  if (!full || full === "未知") return ip?.asn || "—"
  if (String(full).length <= 11) return String(full)
  if (ip.asn) return String(ip.asn)
  const words = String(full).replace(/\b(Limited|Ltd|Inc|LLC|Corporation|Company|Co)\b[.,]?/gi, "")
    .trim().split(/\s+/)
  return words.length > 1 ? words.map((w: string) => w[0]).join("").slice(0, 8).toUpperCase() : String(full)
}
export function placeLabel(ip: any): string {
  if (!ip) return "待定位"
  const raw = String(ip.city || ip.country || "").trim()
  if (!raw) return "待定位"
  try {
    const label = cityLabel(raw)
    if (label) return label
  } catch {}
  return raw
}
function countryCode(ip: any): string {
  const c = String(ip?.country ?? "").trim().toUpperCase()
  if (/^[A-Z]{2}$/.test(c)) return c
  const m = String(ip?.city ?? "").match(/^([A-Z]{2})(?: |$)/)
  return m ? m[1] : ""
}
function ipStale(ip: any): boolean {
  return !ip || ip.old === true || ageMs(ip.ts) >= 3600_000
}
function validScore(ip: any): boolean {
  return typeof ip?.score === "number" && isFinite(ip.score)
}
function riskTint(ip: any): any {
  const t = T()
  if (!ip || ipStale(ip)) return t.muted
  return ip.risk === "高风险" ? t.red : ip.risk === "中风险" ? t.amber
    : ip.risk === "低风险" ? t.green : t.muted
}
function verifyText(ip: any): string {
  const v = ip?.verification ?? ip?.audit
  return typeof v === "string" && v ? v : ip ? "待核对" : "待检测"
}
function verifyTint(ip: any): any {
  const t = T(), v = verifyText(ip)
  if (/分歧|冲突|待|单源/.test(v)) return t.amber
  if (/核对|一致|通过/.test(v)) return t.green
  return t.ink
}
function dnsText(dns: any): string {
  if (!dns) return "DNS 未检测"
  const one = (ok: any, list: any): string => {
    if (typeof ok === "boolean") return ok ? "✓" : "无记录"
    if (Array.isArray(list)) return list.length ? "✓" : "无记录"
    if (typeof list === "string") return list
    return "—"
  }
  return `${dns.old ? "旧 " : ""}DNS · A ${one(dns.aOk, dns.a)}  AAAA ${one(dns.aaaaOk, dns.aaaa)}`
}
// 下载轻测读数：data.loadSpeed() 的上次结果，没有就显示待测（点按触发 DownloadIntent）
export function downloadReading(surge?: any): { value: string; note: string; ok: boolean } {
  let speed: any = null
  try { speed = loadSpeed() } catch {}
  const raw = speed?.mbps ?? surge?.downloadMbps ?? surge?.download
  const n = Number(raw)
  const at = speed?.at ?? surge?.downloadAt
  if (isFinite(n) && n > 0) {
    const old = ageMs(at) >= 3600_000
    return { value: n >= 100 ? String(Math.round(n)) : n.toFixed(1), ok: !old,
      note: at ? `${old ? "旧 " : ""}${hhmm(at)} · 轻测 ›` : "下载轻测 ›" }
  }
  if (speed?.error) return { value: "测速失败", ok: false, note: "重试轻测 ›" }
  return { value: "点击测速", ok: false, note: "轻测 ≤4 MiB ›" }
}
function latencyReading(surge: any): { value: string; note: string; ms: number | null } {
  const ms = Number(surge?.latency)
  const at = surge?.latencyAt
  if (isFinite(ms) && ms > 0) {
    const old = ageMs(at) >= 1800_000
    return { value: String(Math.round(ms)), ms,
      note: at ? `${old ? "旧 " : ""}${hhmm(at)} · 重测 ›` : "测延迟 ›" }
  }
  return { value: "待测速", ms: null, note: "点测延迟 ›" }
}


// 链接模式按钮：改尺寸/覆盖导入后 AppIntent 绑定会失效，Link 不绑时间线
export function tapURL(task: string): string {
  try {
    const name = (Script as any).name || (Script as any).metadata?.name || 'Surge Radar'
    return Script.createRunURLScheme(name, { view: 'tap', task })
  } catch { return 'scripting://' }
}

// ---------- 标题行（22pt） ----------
export function PanelHeader(p: {
  mode: any; stamp?: number; uptimeSec?: any; small?: boolean
  showVersion?: boolean; showClock?: boolean; setupURL?: string
}) {
  const t = T()
  const w = Number((Widget as any).displaySize?.width) || (p.small ? 155 : 340)
  const narrow = p.small || w < 350, tiny = p.small ? w < 155 : w < 310
  const label = modeLabel(p.mode)
  const duration = fmtDuration(p.uptimeSec)
  const brand = (
    <HStack spacing={narrow ? 2 : 3}>
      {w >= (p.small ? 135 : 316)
        ? <Image systemName="waveform.path.ecg" font={tiny ? 9 : narrow ? 10 : 12}
            frame={{ width: tiny ? 10 : narrow ? 11 : 13, height: 16 }} foregroundStyle={t.blue} />
        : null}
      <Text font={p.small ? 11 : tiny ? 9.5 : ui542.brand} fontWeight="bold" foregroundStyle={t.ink}
        lineLimit={1} minScaleFactor={0.78}>Surge Radar</Text>
      {p.showVersion === false ? null
        : <Text font={tiny ? 7.5 : 8.5} fontWeight="semibold" lineLimit={1}
            frame={{ width: tiny ? 30 : 36, alignment: "leading" }}
            foregroundStyle={t.purple}>v2.5.0</Text>}
    </HStack>
  )
  const snapshot = (
    <Button intent={RefreshIntent(undefined)} buttonStyle="plain">
      <HStack spacing={3} frame={{ height: 22 }}
        padding={p.showClock === false ? undefined : { horizontal: narrow ? 4 : 5 }}
        background={<Capsule fill={t.soft} />}>
        <Image systemName="arrow.clockwise" font={p.small ? 12 : narrow ? 10 : 11}
          foregroundStyle={t.blue} frame={{ width: p.small ? 12 : narrow ? 10 : 11, height: 14 }} />
        {p.showClock === false || p.small ? null
          : <Text font={tiny ? 8 : narrow ? 9 : 9.5} fontWeight="semibold" monospacedDigit
              foregroundStyle={t.blue} lineLimit={1} minScaleFactor={0.72}>
              {hhmm(p.stamp ?? Date.now())}
            </Text>}
      </HStack>
    </Button>
  )
  // 在线时长走秒（v2.5.0 跟进原版 v8.3.19）：系统计时组件自己走秒，
  // 不耗刷新次数；组件不可用时退回静态时长。宽度预留防位数变化挤动标题行。
  const clockFont = tiny ? 8 : narrow ? 8.8 : 9.3
  const upSec = Number(p.uptimeSec)
  const TimerLabel: any = (() => { try { return (Runtime as any).DateLabel } catch { return null } })()
  const startedAt = (Number(p.stamp) || Date.now()) - upSec * 1000
  const liveClock = duration && TimerLabel && isFinite(upSec) && upSec > 0 && startedAt > 0
  const clock = duration ? (
    <HStack spacing={2}>
      <Image systemName="clock" font={tiny ? 8 : narrow ? 9 : 10}
        frame={{ width: tiny ? 8 : narrow ? 9 : 10, height: 12 }} foregroundStyle={t.green} />
      {liveClock
        ? <TimerLabel date={new Date(startedAt)} style="timer" font={clockFont}
            fontWeight="semibold" monospacedDigit foregroundStyle={t.green}
            lineLimit={1} minScaleFactor={0.7}
            frame={{ width: Math.ceil((upSec >= 36000 ? 8 : 7) * clockFont * 0.62), alignment: "leading" }} />
        : <Text font={clockFont} fontWeight="semibold" monospacedDigit
            foregroundStyle={t.green} lineLimit={1} minScaleFactor={0.7}>{duration}</Text>}
    </HStack>
  ) : null
  const modeText = (
    <Text font={tiny ? 8 : p.small ? 8.6 : narrow ? 9 : 9.6} fontWeight="medium"
      foregroundStyle={modeTint(label)} lineLimit={1} minScaleFactor={0.75}>{label}</Text>
  )
  if (p.small) {
    return (
      <VStack spacing={tiny ? 3 : 5}>
        <HStack spacing={2}>{brand}<Spacer minLength={0} />{snapshot}</HStack>
        <HStack spacing={tiny ? 1 : 2}>
          {modeText}<Spacer minLength={0} />{clock}
        </HStack>
      </VStack>
    )
  }
  return (
    <HStack spacing={tiny ? 2 : w < 356 ? 3 : w < 381 ? 4 : 6} frame={{ height: 22 }}>
      {brand}{snapshot}<Spacer minLength={0} />
      {clock}{clock ? divider(12) : null}
      {modeText}
      {p.setupURL
        ? <Link url={p.setupURL}>
            <Image systemName="gearshape" font={narrow ? 12 : 13} foregroundStyle={t.muted}
              frame={{ width: 20, height: 22 }} />
          </Link>
        : null}
    </HStack>
  )
}

// ---------- 五卡统计条 ----------
function bar(ratio: number, tint: any, width: number, height = 2) {
  const v = Math.max(0, Math.min(1, ratio))
  return (
    <ZStack alignment="leading" frame={{ width, height }}>
      <Capsule fill={T().line} frame={{ width, height }} />
      {v > 0 ? <Capsule fill={tint} frame={{ width: width * v, height }} /> : null}
    </ZStack>
  )
}
function metric(gap: number, name: string, value: string, width: number,
  ratio?: number, color?: any, flat = false) {
  const t = T()
  const m = /^([0-9.,]+)\s+([A-Za-z]+)$/.exec(String(value))
  const number = (
    <HStack spacing={2} frame={{ height: 13 }}
      {...(flat && ratio == null ? { padding: { top: 0.5, bottom: 3.5 } } : {})}>
      <Text font={ui542.value} fontWeight="bold" monospacedDigit foregroundStyle={t.ink}
        lineLimit={1} minScaleFactor={0.67}>{m ? m[1] : value}</Text>
      {m ? <Text font={8.5} fontWeight="medium" foregroundStyle={t.muted}
        lineLimit={1} minScaleFactor={0.7}>{m[2]}</Text> : null}
    </HStack>
  )
  return (
    <VStack alignment="center" spacing={gap} frame={column}>
      <Text font={ui542.label} fontWeight="medium" foregroundStyle={t.muted}
        frame={{ height: 13 }} lineLimit={1} minScaleFactor={0.75}>{name}</Text>
      {flat && ratio == null ? number : (
        <VStack spacing={1} frame={{ height: 17 }}>
          {number}
          {ratio != null
            ? bar(ratio, color ?? t.blue, Math.max(28, Math.min(48, ((width - 50) / 5) * 0.68)), 2)
            : <Capsule fill="clear" frame={{ width: 4, height: 2 }} />}
        </VStack>
      )}
    </VStack>
  )
}
export function StatisticsBar(p: { surge: any; width: number; vertical?: number; portrait?: boolean }) {
  const t = T(), s = p.surge ?? {}
  const vertical = p.vertical ?? 7
  const gap = vertical >= 8 ? 5 : 3
  const flat = p.portrait === true
  const cell = (label: string, value: string) => metric(gap, label, value, p.width, undefined, t.blue, flat)
  const num = (v: any) => isFinite(Number(v)) && v != null
    ? Number(v).toLocaleString("en-US") : "—"
  const ratio = isFinite(Number(s.memRatio)) && s.memRatio != null
    ? Math.max(0, Math.min(1, Number(s.memRatio))) : undefined
  const pct = ratio == null ? null : Math.round(ratio * 100)
  return (
    <HStack spacing={3} padding={{ horizontal: 6, vertical }} background={panel()}>
      {cell("累计下载", fmtBytes(s.down))}
      {divider(24)}
      {cell("累计上传", fmtBytes(s.up))}
      {divider(24)}
      {isFinite(Number(s.requests)) && s.requests != null ? cell("请求总数", num(s.requests)) : cell("DNS 缓存", num(s.dnsCache))}
      {divider(24)}
      {cell("活跃请求", num(s.active))}
      {divider(24)}
      {metric(gap, pct == null ? "内存" : `内存 ${pct}%`, fmtBytes(s.mem), p.width,
        ratio, pct != null && pct >= 75 ? t.red : pct != null && pct >= 60 ? t.amber : t.blue)}
    </HStack>
  )
}

// ---------- 小/中号格子 ----------
export function Cell(p: {
  icon: string; label: string; value: string; color?: any; valueColor?: any
  platform?: boolean; file?: string; narrow?: boolean; inset?: number; small?: boolean; radius?: number
}) {
  const t = T()
  return (
    <VStack alignment="center" spacing={3}
      padding={{ horizontal: p.narrow ? 3 : 5, vertical: p.inset ?? 5 }}
      frame={column}
      background={<RoundedRectangle cornerRadius={p.radius ?? 13} style="continuous" fill={t.card} />}>
      <HStack spacing={p.narrow ? 2 : 3} frame={{ height: 15 }}>
        {p.file
          ? <Image filePath={p.file} resizable frame={{ width: 15, height: 15 }}
              clipShape={{ type: "rect", cornerRadius: 3, style: "continuous" }} />
          : p.small && p.icon !== "gearshape" ? null
          : <Image systemName={p.icon} font={11} foregroundStyle={p.color ?? t.blue}
              frame={{ width: 15, height: 15, alignment: "center" }} />}
        <Text font={p.narrow ? 9 : ui542.label} fontWeight={p.platform ? "semibold" : "medium"}
          frame={{ height: 15 }} foregroundStyle={p.platform ? t.ink : t.muted}
          lineLimit={1} minScaleFactor={0.65}>{p.label}</Text>
      </HStack>
      <Text frame={{ height: 14 }} font={p.platform ? 11 : ui542.value}
        fontWeight={p.platform ? "semibold" : "bold"} monospacedDigit
        foregroundStyle={p.valueColor ?? t.ink} lineLimit={1} minScaleFactor={0.68}>{p.value}</Text>
    </VStack>
  )
}
export function iconPath(icon: any): string {
  const name = String(icon ?? "")
  const rel = name.includes("/") ? name
    : `assets/icons/${/\.[a-z]+$/i.test(name) ? name : name + ".jpg"}`
  return Path.join((Script as any).directoryPath ?? Script.directory, rel)
}
export function siteIndex(name: string): number {
  return SITES.findIndex((s: any) => s?.name === name)
}
export function platformValue(result: any): { text: string; color: any } {
  const t = T()
  const state = String(result?.state ?? "未测")
  const area = result?.area && result.area !== "—" ? String(result.area) : ""
  const text = result?.old && state !== "未测" ? `历史 · ${state}`
    : area ? `${area} · ${state}` : state
  const color = result?.old || state === "未测" || state === "待测" ? t.muted
    : /拒绝|不可用|受限|超时|失败|异常|限流/.test(state) ? t.red
    : /验证|部分|待|跳转|未知/.test(state) ? t.amber
    : /可用|直连|可达|正常|解锁|支持|代理/.test(state) ? t.green : t.ink
  return { text, color }
}

// ---------- 出口地图（离线图集 geo*.txt，照原包解码） ----------
// sheets 索引每 3 字符 = ISO 两字母 + 页号（36 进制）；页内条目 |HK~land}urban}…}names|
// 每图层以 { 分隔多边形环，每点 3 字符：x=((a<<3)|(b>>3))/511，y=(((b&7)<<6)|c)/511
declare const FileManager: any
const GEO_SHEETS = "AD3AEgAFgAGkAI8ALjAMjAO6AR9AS8ATfAUaAWeAX4AZ4BA8BB2BDhBE7BFaBG5BH4BIdBJgBLdBMfBNaBO5BRcBSiBTbBWeBYhBZlCA5CD6CFmCGhCHdCI9CK2CLaCMcCN2COeCReCUkCV9CWhCY2CZbDE3DJkDKmDM4DOfDZkECeEEdEGkEH7ERaESfEThFI7FJjFKlFMaFO4FR8GAiGB7GDfGE7GFfGGgGHdGIcGMkGNbGPgGQ5GRkGTgGUeGWhGYhHK8HMmHN4HRfHT9HUjIDdIElILaIM3IN4IOcIQmIR3ISiITcJE6JMmJO7JP1KE8KGeKHgKI4KMdKN7KP5KR6KW6KY1KZjLAgLB3LC3LIiLKcLR9LSdLTmLUbLVlLYlMAlMC6MD6MElMF9MGaMHhMKiML5MMiMN6MObMPdMQcMR4MS5MT7MUfMV7MWaMXgMYhMZmNAaNCeNEiNFgNGjNIjNL9NOlNP4NR6NUbNZjOM4PAbPE8PF8PG3PHmPKkPLePM6PR3PSjPTkPWjPYbQA6REhRO8RSiRUkRWjSAdSBaSClSDeSEiSG9SH9SIiSJ3SK9SLfSMbSN8SO1SR5SS5STgSVmSX2SYfSZ5TClTDmTFcTGcTHmTJhTL9TMfTNlTOiTRiTTkTWeTZcUAgUGcUS0UYmUZ2VA7VC1VEeVGfVIdVNbVUbWFkWS1XKdYE7YTjZAhZMlZW8"
const WORLD_LAND = ">,`@#XB;SC\\*D4!F<$FCUE+UD[JG+EFK3E[<EC3DCVB[8CSJC;QB+<?CTB*SC\"^E\"JCRHCZ7C*VAJNC:*F:1E*2F\"=FJ.IZ/J!`JB5JI`KR)K9^N1POIVNI`XJ-Y2AW:IWC'VJQW:BTJLT\"ZU+#U#ZS3GT<-T$BRDHS5'RM0QU!RMGOT?N%2L\\DH\\*JTDH5#F,+H-'IM*FNZD'=BE>AE6?E>>,`{6X:5.H3%_3M22U2/LP.L$.\\B.<2.2K+ZL,BE*JW)ZZ+2L*:7,:%2B52Z-4*44B#5236*,3RM53'6:A8Z_8S%73)5[87;,7[95#N3T:3D*1\\+0TC1,Q2DF2]/4U#4U/5%$6=)8->7]Q:]]6X:{V/5S'=SFUW60X6EY&.YV^W7KV/5{;YA:Y??9D>1G>\"'=\"(>\"):RJ:*$7AO;YA{5J#7Z'7ZD6::72/5J#{9)A69U59T7)F5)D9)A{Z6.WEYW5NYEXZ6.{U5;U5IT=YSEFU5;{3J*1Z.12$3!_3J*{H6_H>@I63H6_{H[UHK4H+5H[U{Q-:S%UR]_Q-:{@*NA+&@#*@*N{U;^V3SV3FVSZU;^{)*-*26)B<(R9)*-{=R5?\":=R==R5{1Y^0R&0:#0Q[1Y^{5)O5!D6!K5)O"
type GeoEntry = {
  key: string; land: string; urban: string; lakes: string; water: string; roads: string
  rail: string; divisions: string; relief: string; depth: string; names: string; level: string
}
const WORLD: GeoEntry = {
  key: "@world", land: WORLD_LAND, urban: "", lakes: "", water: "", roads: "",
  rail: "", divisions: "", relief: "", depth: "", names: "", level: "全球示意",
}
const geoPageCache = new Map<number, string>() // v8.3.6：同图幅底图多页缓存复用，出口切换不重读文件
function geoEntry(ip: any, regionOnly: boolean): GeoEntry | undefined {
  const iso = countryCode(ip)
  if (!iso) return undefined
  const i = GEO_SHEETS.indexOf(iso)
  if (i < 0 || i % 3 !== 0) return undefined
  const page = parseInt(GEO_SHEETS[i + 2], 36)
  if (!geoPageCache.has(page)) {
    try {
      const fm = typeof FileManager === "undefined" ? (globalThis as any).FileManager : FileManager
      const file = Path.join((Script as any).directoryPath ?? Script.directory,
        "assets", "geo" + page + ".txt")
      const text = fm?.readAsStringSync?.(file)
      if (typeof text !== "string" || text.length > 41000 || text[0] !== "|" || !text.endsWith("|")) return undefined
      if (geoPageCache.size >= 4) geoPageCache.delete(geoPageCache.keys().next().value)
      geoPageCache.set(page, text)
    } catch { return undefined }
  }
  const raw = geoPageCache.get(page)!
  const cityRaw = String(ip?.city ?? "")
  const part = !regionOnly
    ? (cityRaw.startsWith(iso + " ") ? cityRaw.slice(3, 63).trim()
      : /^[A-Z]{2}$/.test(cityRaw.trim()) ? "" : cityRaw.trim())
    : ""
  const folded = part.normalize("NFD").toUpperCase().replace(/[^A-Z0-9]/g, "")
  const alias: Record<string, string> = {
    東京: "TOKYO", 东京: "TOKYO", 東京都: "TOKYO", 大阪: "OSAKA", 台北: "TAIPEI", 臺北: "TAIPEI",
    首尔: "SEOUL", 서울: "SEOUL", 伦敦: "LONDON", 纽约: "NEWYORK", 洛杉矶: "LOSANGELES",
    巴黎: "PARIS", 法兰克福: "FRANKFURT", 吉隆坡: "KUALALUMPUR", 深圳: "SHENZHEN", 北京: "BEIJING",
    广州: "GUANGZHOU", 上海: "SHANGHAI", 悉尼: "SYDNEY", 曼谷: "BANGKOK", 多伦多: "TORONTO",
    旧金山: "SANFRANCISCO",
  }
  const city = folded || alias[part.replace(/市$/, "")] || ""
  const short = city.replace(/(?:CITY|AMMAIN|SHI)$/, "")
  const keys = !city ? [iso] : short && short !== city ? [iso + city, iso + short, iso] : [iso + city, iso]
  for (const key of keys) {
    const mark = "|" + key + "~", idx = raw.indexOf(mark)
    if (idx < 0) continue
    const j = idx + mark.length, end = raw.indexOf("|", j)
    if (end <= j || end - j > 3800) continue
    const a = raw.slice(j, end).split("}")
    if ((a.length !== 10 && a.length !== 8) || !a[0]) continue
    const names = a.pop()!
    if (a.some((v, k) => v && v.split("{").some((s) =>
      s.length % 3 || s.length < (k < 3 || k > 6 ? 12 : 6) || /[^!-\x60]/.test(s)))) continue
    return {
      key, land: a[0], urban: a[1], lakes: a[2], water: a[3], roads: a[4],
      rail: a[5], divisions: a[6], relief: a[7] || "", depth: a[8] || "", names,
      level: key === iso ? "地区示意" : "城市示意",
    }
  }
  return undefined
}

export function hasGeo(ip: any, regionOnly = false): boolean { return !!geoEntry(ip, regionOnly) }

// 方形裁切投影：dw 取宽高较大者放大，标记锚在 offset 处，ZStack 裁切，不拉伸压扁
export function GeoMap(p: {
  ip: any; width: number; height: number; half?: boolean; focus?: boolean
  regionOnly?: boolean; caption?: string
}) {
  const w = p.width, h = p.height, half = !!p.half, focus = !!p.focus
  const entry = geoEntry(p.ip, !!p.regionOnly)
  const data = entry ?? WORLD
  const neutral = !entry
  const ink = (light: string, dark: string): any =>
    SKIN === "light" ? light : SKIN === "dark" ? dark : { light, dark }
  const sea = ink("#ABD8F4", "#0D263D"), land = ink("#D4E9D4", "#224140")
  const coast = ink("#78B4D1", "#4A8297")
  const canvas = half ? w * 1.13 : w
  let dw = neutral ? w * 0.88 : focus ? Math.max(w, h) : Math.max(w * (half ? 1.29 : 1.24), h * 1.12)
  // 孤岛可能落在宽裁切短轴外：收紧放大倍数保住海岸线
  if (half && data.land && data.land.length <= 96 && !data.land.includes("{")
    && !data.urban && !data.lakes && !data.water && !data.divisions && !data.rail && !data.roads) {
    const y = (((data.land.charCodeAt(1) - 33) & 7) << 6) | (data.land.charCodeAt(2) - 33)
    dw = Math.min(dw, Math.max(h * 1.12, h * 0.38 / Math.abs(y / 511 - 0.5)))
  }
  const dh = neutral ? Math.min(h * 0.83, dw * 0.6) : dw
  const shift = focus ? undefined : { x: w * (half ? 0.0765 : 0.105), y: h * 0.048 }
  const offset = shift ?? { x: 0, y: 0 }
  const unit = dw / 511
  const x0 = ((dw - canvas) / 2 - offset.x - 3) / unit, x1 = x0 + (canvas + 6) / unit
  const y0 = ((dh - h) / 2 - offset.y - 3) / unit, y1 = y0 + (h + 6) / unit
  const trim = (run: string) => {
    let edge = 0, first = 0, copy = 0, out = ""
    for (let i = 0; i <= run.length; i += 3) {
      const a = run.charCodeAt(i) - 33, b = run.charCodeAt(i + 1) - 33
      const x = (a << 3) | (b >> 3), y = ((b & 7) << 6) | (run.charCodeAt(i + 2) - 33)
      const side = i === run.length ? 0 : (x < x0 ? 1 : x > x1 ? 2 : 0) | (y < y0 ? 4 : y > y1 ? 8 : 0)
      if (edge & side) { edge &= side; continue }
      if (edge) {
        if (!first && i === run.length) return ""
        if (i - first > 12) { out += run.slice(copy, first + 6); copy = i - 6 }
      }
      edge = side; first = i
    }
    return copy ? out + run.slice(copy) : run
  }
  const layer = (path: string, fill: any, stroke: any, lineWidth: number) => {
    if (!path) return null
    const band = path === data.depth || path === data.relief
    const draw = (pt: any) => {
      const curves = typeof pt.addQuadCurve === "function"
      for (const rawRun of path.split("{")) {
        const run = neutral ? rawRun : trim(rawRun)
        let prev: any = null
        for (let j = 0; j < run.length; j += 3) {
          const a = run.charCodeAt(j) - 33, b = run.charCodeAt(j + 1) - 33
          const v = {
            x: (((a << 3) | (b >> 3)) / 511) * dw,
            y: ((((b & 7) << 6) | (run.charCodeAt(j + 2) - 33)) / 511) * dh,
          }
          if (!prev) pt.move(v)
          else if (!curves) pt.addLine(v)
          else {
            const close = band || Math.abs(prev.x - v.x) + Math.abs(prev.y - v.y) < dw * 0.088
            const edgePt = prev.x === 0 || prev.x === dw || prev.y === 0 || prev.y === dh
            const t = j === 3 || edgePt || !close ? 0 : band ? 0.5 : 0.44
            if (t) pt.addQuadCurve(
              { x: prev.x + (v.x - prev.x) * t, y: prev.y + (v.y - prev.y) * t }, prev)
            else if (j > 3) pt.addLine(prev)
            if (j + 3 === run.length) pt.addLine(v)
          }
          prev = v
        }
      }
    }
    return (
      <PathShape frame={{ width: dw, height: dh }} offset={shift} fill={fill}
        stroke={{ shapeStyle: stroke, strokeStyle: { lineWidth, lineCap: "round", lineJoin: "round" } }}
        draw={draw} />
    )
  }
  // 渐变遮罩融进宿主底色：半图向左融进卡底，全幅上下融进画布。
  // 遮罩色必须跟随外观染色后的卡底/画布，写死白色会在彩色背景上留一道硬边。
  const rgba = (hex: string, alpha: number) =>
    `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${alpha})`
  const bgHex = typeof APPEARANCE.bg === "string" && APPEARANCE.bg ? APPEARANCE.bg : null
  const hostLight = focus
    ? (bgHex ? mixHex("#FFFFFF", bgHex, 0.12) : "#F1F5FA")
    : (bgHex ? mixHex(theme500.card.light, bgHex, 0.02) : theme500.card.light)
  const hostDark = focus
    ? (bgHex ? mixHex("#110E1B", bgHex, 0.15) : "#0D1522")
    : (bgHex ? mixHex(theme500.card.dark, bgHex, 0.08) : theme500.card.dark)
  const veil = (alpha: number) => ({
    light: rgba(hostLight, alpha), dark: rgba(hostDark, alpha),
  })
  const stops = focus
    ? (h > 450
      ? [[0, 1], [0.13, 0.98], [0.24, 0.63], [0.34, 0.04], [0.64, 0.04], [0.79, 0.95], [1, 1]]
      : [[0, 1], [0.21, 0.97], [0.34, 0.08], [0.59, 0.07], [0.73, 0.97], [1, 1]])
    : half
      ? [[0, 1], [0.066, 0.988], [0.094, 0.965], [0.127, 0.886], [0.16, 0.76],
         [0.221, 0.447], [0.279, 0.16], [0.336, 0.043], [0.41, 0], [1, 0]]
      : [[0, 1], [0.20, 1], [0.29, 0.97], [0.36, 0.76], [0.48, 0.16], [0.63, 0], [1, 0]]
  const fade = (mode: "light" | "dark") => ({
    gradient: stops.map(([location, a]) => ({ location, color: veil(a)[mode] })),
    startPoint: focus ? "top" : "leading", endPoint: focus ? "bottom" : "trailing",
  })
  const gradient: any = SKIN === "light" ? fade("light") : SKIN === "dark" ? fade("dark")
    : { light: fade("light"), dark: fade("dark") }
  if (neutral) {
    return (
      <ZStack frame={{ width: canvas, height: h }} clipShape={{ type: "rect", cornerRadius: 0 }}>
        <RoundedRectangle cornerRadius={0} fill={sea} frame={{ width: canvas, height: h }} />
        {layer(data.land, land, coast, 0.55)}
        <RoundedRectangle cornerRadius={0} fill={gradient} frame={{ width: canvas, height: h }} />
      </ZStack>
    )
  }
  const size = focus ? 15 : 10.5
  const stale = ipStale(p.ip)
  const pin = stale ? "#E8932D" : "#06B682"
  const glow = stale ? pin : "#16CA94"
  const geo = ink("#3E6370", "#C2D8E6")
  const labels = () => {
    const placed: { x: number; y: number; r: number }[] = []
    const text: any[] = []
    const font = focus ? 10 : half && w >= 155 ? 8 : 7.5
    if ((!data.names && !half) || (!focus && canvas < 138)) return null
    for (const item of data.names.split(";").slice(0, 6)) {
      const [name, a, b] = item.split(",")
      if (!/^[A-Za-z\u3400-\u9fff]{1,10}$/.test(name) || !/^\d{1,3}$/.test(a) || !/^\d{1,3}$/.test(b)) continue
      const cx = (+a / 511 - 0.5) * dw + offset.x
      const cy = (+b / 511 - 0.5) * dh + offset.y
      const limit = (focus ? 0.235 : 0.5) * h - font
      const r = font * name.length * (/^[A-Za-z]/.test(name) ? 0.31 : 0.5) + 2
      if (cx - r < (focus ? -0.47 : half ? -0.34 : -0.245) * canvas) continue
      if (cx + r > 0.479 * canvas) continue
      const y = Math.max(-limit, Math.min(limit, cy))
      if (Math.abs(y - cy) > 6) continue
      if (Math.abs(cx - offset.x) < r + size && Math.abs(y - offset.y) < 12) continue
      if (placed.some((v) => Math.abs(v.x - cx) < r + v.r + 3 && Math.abs(v.y - y) < font + 5)) continue
      placed.push({ x: cx, y, r })
      text.push(
        <Text key={item} font={font} fontWeight="semibold" lineLimit={1}
          foregroundStyle={geo} offset={{ x: cx, y }}>{name}</Text>
      )
      if (placed.length === (focus ? 4 : 3)) break
    }
    if (!text.length && half && data.level === "城市示意" && p.caption
      && /^[A-Za-z\u3400-\u9fff ]{1,14}$/.test(p.caption)) {
      return <Text font={font} fontWeight="semibold" lineLimit={1} foregroundStyle={geo}
        offset={{ x: offset.x, y: offset.y + 18 }}>{p.caption}</Text>
    }
    return text
  }
  return (
    <ZStack frame={{ width: canvas, height: h }} clipShape={{ type: "rect", cornerRadius: 0 }}>
      <RoundedRectangle cornerRadius={0} fill={sea} frame={{ width: canvas, height: h }} />
      {layer(data.depth, ink("#99CEEE", "#0A2035"), "clear", 0)}
      {layer(data.land, land, coast, focus ? 0.8 : 0.58)}
      {layer(data.relief, ink("#B7DCBD", "#2D504A"), "clear", 0)}
      {layer(data.urban, ink("#F4F1E9", "#33475B"), ink("#E2E4D6", "#394F5C"), 0.31)}
      {layer(data.lakes, sea, coast, focus ? 0.65 : 0.4)}
      {layer(data.water, "clear", ink("#79BFEB", "#437D9E"), focus ? 1.35 : 0.9)}
      {layer(data.divisions, "clear", ink("#B2BEAE", "#506667"), focus ? 0.75 : 0.45)}
      {layer(data.rail, "clear", ink("#ACA6A0", "#62798E"), focus ? 0.75 : 0.51)}
      {layer(data.roads, "clear", ink("#BC945A", "#172E41"), focus ? 1.85 : 1.38)}
      {layer(data.roads, "clear", ink("#FFFFFF", "#91AFC4"), focus ? 1.05 : 0.74)}
      <RoundedRectangle cornerRadius={0} fill={gradient} frame={{ width: canvas, height: h }} />
      {labels()}
      {focus ? null
        : <Capsule offset={offset} fill={glow} opacity={0.11} frame={{ width: 25, height: 25 }} />}
      <Capsule offset={offset} fill={glow} opacity={0.24}
        frame={{ width: size + 6, height: size + 6 }} />
      <Capsule offset={offset} fill="#FFFFFF" frame={{ width: size, height: size }} />
      <Capsule offset={offset} fill={pin} frame={{ width: size - 4, height: size - 4 }} />
      {focus && p.caption && h >= 340
        ? <Text font={10} fontWeight="semibold" foregroundStyle={stale ? geo : T().green}
            lineLimit={1} frame={{ maxWidth: 142 }} padding={{ horizontal: 8, vertical: 4 }}
            background={<Capsule fill={T().card} />}
            offset={{ x: offset.x, y: offset.y + 25 }}>{p.caption}</Text>
        : null}
    </ZStack>
  )
}

// ---------- 测速双格（延迟 / 下载） ----------
function measurementTile(p: {
  download: boolean; surge: any; span?: number; hit?: number; brief?: boolean
}) {
  const t = T()
  const lat = latencyReading(p.surge), down = downloadReading(p.surge)
  const color = p.download ? (down.ok ? t.blue : t.muted) : latencyTint(lat.ms)
  const unit = p.download ? (down.ok ? "Mbps" : "") : (lat.ms != null ? "ms" : "")
  const value = p.download ? down.value : lat.value
  const note = p.download ? down.note : lat.note
  const span = p.span ?? 0, brief = !!p.brief
  const compactValue = brief && !!unit && (value.length >= 4 || span < 70)
  const body = (
    <VStack spacing={2} frame={span ? { width: span, height: p.hit } : column}>
      <HStack spacing={compactValue ? 1.5 : 2}
        frame={brief ? { width: span - 8, height: 18 } : { height: 18 }}>
        <Image systemName={p.download ? "arrow.down.circle.fill" : "bolt.fill"}
          font={compactValue ? 9.5 : brief ? 11 : span ? 10 : 11} foregroundStyle={color} />
        <Text font={brief && unit ? (compactValue ? (span < 64 ? 12 : 14) : 16)
            : span ? (unit ? 13.5 : 10.5) : 15}
          fontWeight="bold" monospacedDigit foregroundStyle={color}
          lineLimit={1} minScaleFactor={0.62}>{value}</Text>
        {unit ? <Text font={compactValue ? 7.5 : span ? 8.3 : 9} fontWeight="semibold"
          foregroundStyle={color} lineLimit={1} minScaleFactor={0.8}>{unit}</Text> : null}
      </HStack>
      <Text font={ui542.caption} fontWeight="medium" monospacedDigit foregroundStyle={t.blue}
        lineLimit={1} minScaleFactor={0.6}
        frame={span ? { width: span - 6, height: 12 } : { height: 12 }}>{note}</Text>
    </VStack>
  )
  return p.download
    ? <Button intent={DownloadIntent(undefined)} buttonStyle="plain"
        frame={span ? { width: span, height: p.hit } : column}>{body}</Button>
    : <Button intent={LatencyIntent(undefined)} buttonStyle="plain"
        frame={span ? { width: span, height: p.hit } : column}>{body}</Button>
}

// ---------- networkCard：左文字右半图渐变融合 ----------
export function NetworkCard(p: {
  surge: any; ip: any; width: number; height: number
  masked?: boolean; regionOnly?: boolean
}) {
  const t = T(), ip = p.ip, w = p.width, h = p.height
  const narrow = w - 24 < 291, tight = h < 116, smallText = narrow || tight
  const mapW = w / 2
  const leading = narrow ? 7 : 12
  const inner = mapW - leading - (narrow ? 4 : 9)
  const showSub = h >= 106 && APPEARANCE.placeDetail !== false
  const topH = showSub ? 28 : tight ? 29 : 32
  const summaryH = showSub ? 20 : tight ? 22 : 24
  const keyH = showSub ? 36 : tight ? 40 : 44
  const keyW = (inner - 0.5) / 2
  const tag = smallText ? 8.6 : 9.5
  const place = placeLabel(ip)
  const areaTitle = place.split(" · ")[0]
  const city = place.slice(areaTitle.length + 3)
  // 开了城市行时标题只留国家/地区，城市下沉到第二行（照原版 日本 / 東京都）
  const title = showSub ? areaTitle
    : Array.from(place).length <= (narrow || ipStale(ip) ? 7 : 11) ? place : areaTitle
  const stale = ipStale(ip)
  const safe = !stale && ip?.risk === "低风险"
  const badge = safe ? pick({ light: "#E0F5ED", dark: "#173E39" })
    : !stale && ip?.risk === "高风险" ? pick({ light: "#FDE8EB", dark: "#48262E" })
    : !stale && ip?.risk === "中风险" ? pick({ light: "#FFF1E1", dark: "#483226" }) : t.tile
  const text = (s: string, sz: number, c: any = t.ink, bold = false) => (
    <Text font={sz} fontWeight={bold ? "semibold" : "medium"} foregroundStyle={c}
      lineLimit={1} minScaleFactor={0.64}>{s}</Text>
  )
  const ipRow = (
    <HStack spacing={3} frame={{ width: inner, height: topH }}>
      <Text font={narrow ? 16 : 19} fontWeight="bold" foregroundStyle={t.ink}
        lineLimit={1} minScaleFactor={0.55}>{title}</Text>
      <Spacer minLength={0} />
      <HStack spacing={3} padding={{ horizontal: narrow ? 4 : 6, vertical: 3 }}
        background={<Capsule fill={stale ? t.tile : t.soft} />}>
        <Image systemName="arrow.clockwise" font={9} foregroundStyle={stale ? t.amber : t.blue} />
        {text(p.masked && ip?.ip ? maskIp(ip.ip)
          : !hasGeo(ip, !!p.regionOnly) ? "复查 IP ›" : `IP ${hhmm(ip?.ts)}`,
          tag, stale || !hasGeo(ip, !!p.regionOnly) ? t.amber : t.blue, true)}
      </HStack>
    </HStack>
  )
  // 地区行下方补城市 · ASN（照原版「東京都 · AS199524」），城市与标题重复时用运营商
  const ispShort = (() => {
    const m = String(ip?.isp || "").match(/\(([A-Za-z]{2,8})\)/)
    if (m) return m[1].toUpperCase()
    const v = shortISP(ip)
    return v && !/^AS\d+$/.test(v) ? v : ""
  })()
  const subPlace = city && city !== areaTitle.replace(/^\S+\s/, "") ? city
    : ispShort || areaTitle.replace(/^\S+\s/, "")
  const asnText = ip?.asn && ip.asn !== "--" ? String(ip.asn) : ""
  const subLine = [subPlace !== "—" && subPlace !== asnText ? subPlace : "", asnText]
    .filter(Boolean).join(" · ")
  const riskLabel = !ip ? "待检测" : stale ? `历史采样` : ip.risk && ip.risk !== "未知" ? ip.risk : "风险待核"
  const summary = (
    <HStack spacing={3} frame={{ width: inner, height: summaryH }}>
      <HStack spacing={2} padding={{ horizontal: 5, vertical: 2 }}
        background={<Capsule fill={badge} />}>
        {safe ? <Image systemName="checkmark.shield" font={tag} foregroundStyle={riskTint(ip)} /> : null}
        {text(riskLabel, tag + 0.5, stale ? t.amber : riskTint(ip), true)}
      </HStack>
      <Spacer minLength={0} />
      {!validScore(ip)
        ? text("未评分", tag, t.muted)
        : (
          <HStack spacing={4}>
            {text("纯净度", tag + 0.5, t.muted)}
            <Text font={smallText ? 12 : 14} fontWeight="bold" monospacedDigit lineLimit={1}
              minScaleFactor={0.65} foregroundStyle={purityTint(ip.score, stale || !safe)}>
              {String(ip.score)}
            </Text>
          </HStack>
        )}
    </HStack>
  )
  const backdrop = (
    <HStack spacing={0} frame={{ width: w, height: h }} background={panel()}
      clipShape={{ type: "rect", cornerRadius: ui542.radius, style: "continuous" }}>
      <Spacer minLength={0} />
      <GeoMap ip={ip} width={mapW} height={h} half regionOnly={p.regionOnly} caption={city} />
    </HStack>
  )
  return (
    <ZStack alignment="trailing" frame={{ width: w, height: h }}>
      <HStack spacing={0} frame={{ width: w, height: h }} background={backdrop}>
        <RoundedRectangle cornerRadius={0} frame={{ width: leading, height: 1 }} fill="clear" />
        <VStack spacing={tight ? 2 : 3} alignment="leading" frame={{ width: inner }}>
          <Button intent={IPIntent(undefined)} buttonStyle="plain">{ipRow}</Button>
          {showSub && subLine
            ? <Text font={tag + 0.5} fontWeight="medium" foregroundStyle={t.muted}
                lineLimit={1} minScaleFactor={0.64}
                frame={{ width: inner, height: 13, alignment: "leading" }}>{subLine}</Text>
            : null}
          {summary}
          <Capsule frame={{ width: inner, height: 0.6 }} fill={t.line} />
          <HStack spacing={0} frame={{ width: inner, height: keyH }}>
            {measurementTile({ download: false, surge: p.surge, span: keyW, hit: keyH, brief: true })}
            {divider(29)}
            {measurementTile({ download: true, surge: p.surge, span: keyW, hit: keyH, brief: true })}
          </HStack>
        </VStack>
        <Spacer minLength={0} />
      </HStack>
      {/* 点地图直接复查出口 IP（v2.5.0 跟进原版 v8.3.17，省去确认一步） */}
      <Button intent={IPIntent(undefined)} buttonStyle="plain"
        frame={{ width: mapW, height: h }}>
        <RoundedRectangle cornerRadius={0} frame={{ width: mapW, height: h }} fill="clear" />
      </Button>
    </ZStack>
  )
}

// ---------- style=info：overview 卡 + speedRow 三卡 ----------
function gauge(score: any, old = false) {
  const t = T()
  const valid = typeof score === "number" && isFinite(score) && score >= 0 && score <= 100
  const tint = purityTint(valid ? score : null, old)
  const arc = (part: number, color: any) => (
    <PathShape frame={{ width: 59, height: 38 }} fill="clear"
      stroke={{ shapeStyle: color, strokeStyle: { lineWidth: 4.5, lineCap: "round" } }}
      draw={(path: any) => {
        for (let i = 0; i <= 24; i++) {
          const a = Math.PI * part * i / 24
          const pt = { x: 29.5 - 25 * Math.cos(a), y: 29.5 - 25 * Math.sin(a) }
          if (i) path.addLine(pt); else path.move(pt)
        }
      }} />
  )
  return (
    <ZStack frame={{ width: 59, height: 38 }}>
      {valid && score === 100 ? null : arc(1, pick({ light: "#CED8E6", dark: "#566078" }))}
      {valid && score > 0 ? arc(Math.min(1, score / 100), tint) : null}
      <VStack spacing={0} offset={{ x: 0, y: 4 }}>
        <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={tint}>
          {valid ? String(score) : "—"}
        </Text>
        <Text font={8} foregroundStyle={t.muted}>纯净度估算</Text>
      </VStack>
    </ZStack>
  )
}
function samplingCapsule(p: { ip: any; masked?: boolean; short?: boolean }) {
  const t = T(), ip = p.ip, stale = ipStale(ip)
  const label = ip ? "IP 采样" : "测 IP"
  const time = ip ? `${stale ? "旧 " : ""}${hhmm(ip.ts)}` : "检测"
  return (
    <Button intent={IPIntent(undefined)} buttonStyle="plain">
      <HStack spacing={3} padding={{ horizontal: 5 }}
        frame={{ height: p.short ? 17 : 19, maxWidth: "infinity" }}
        background={<Capsule fill={t.lavender} />}>
        <Image systemName="arrow.clockwise" font={8} foregroundStyle={t.purple} />
        <Text font={ui542.caption} fontWeight="medium" lineLimit={1} minScaleFactor={0.65}
          foregroundStyle={t.purple}>{p.masked && ip?.ip ? maskIp(ip.ip) : label}</Text>
        <Text font={9} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.6}
          foregroundStyle={stale && ip ? t.amber : t.purple}>{time}</Text>
      </HStack>
    </Button>
  )
}
export function OverviewCard(p: {
  ip: any; dns: any; width: number; short?: boolean; masked?: boolean
}) {
  const t = T(), ip = p.ip, short = !!p.short
  const available = p.width - 24
  const narrow = available < 291
  const inset = short ? 6 : 8
  const left = Math.floor((available - inset * 2) * 0.406)
  const stale = ipStale(ip)
  const tiny = (s: string, c: any = t.muted, bold = false) => (
    <Text font={ui542.caption} fontWeight={bold ? "semibold" : "medium"} lineLimit={1}
      minScaleFactor={0.64} foregroundStyle={c}>{s}</Text>
  )
  const origin = ip?.source ? `${ip.source} · 采样 ${hhmm(ip.ts)}` : "出口 IP"
  return (
    <HStack spacing={narrow ? 3 : 5}
      frame={{ maxWidth: "infinity", height: short ? 51 : 54 }}
      padding={{ horizontal: inset, vertical: short ? 6 : 7 }} background={panel()}>
      <VStack alignment="leading" spacing={short ? 2 : 3} frame={{ width: left, alignment: "leading" }}>
        <HStack spacing={3} frame={{ height: 16 }}>
          <Text font={narrow ? 11.5 : 13} fontWeight="bold" foregroundStyle={t.ink}
            lineLimit={1} minScaleFactor={0.62}>{placeLabel(ip)}</Text>
          {ip ? (
            <Text font={ui542.caption} lineLimit={1} minScaleFactor={0.68} fontWeight="medium"
              foregroundStyle={t.muted} padding={{ horizontal: 3, vertical: 1 }}
              background={<RoundedRectangle cornerRadius={4} style="continuous" fill={t.tile} />}>
              {ip.kind && ip.kind !== "未知" ? ip.kind : "未分类"}
            </Text>
          ) : null}
        </HStack>
        <HStack spacing={4} frame={{ height: 11 }}>
          {ip ? tiny(ip.asn || shortISP(ip), t.blue, true) : null}
          {tiny(origin)}
        </HStack>
        {samplingCapsule({ ip, masked: p.masked, short })}
      </VStack>
      {divider(short ? 40 : 45)}
      <VStack alignment="leading" spacing={3} frame={flex}>
        <HStack spacing={3} frame={{ height: 14 }}>
          {tiny("估算风险")}
          <Spacer minLength={0} />
          {tiny(ip?.risk || "未知", riskTint(ip), true)}
        </HStack>
        <HStack spacing={3} frame={{ height: 13 }}>
          <Image systemName={/分歧|冲突|待/.test(verifyText(ip))
              ? "exclamationmark.circle" : "checkmark.seal"}
            font={10} foregroundStyle={verifyTint(ip)} />
          {tiny(verifyText(ip), verifyTint(ip), true)}
        </HStack>
        <Text font={9} fontWeight="medium" foregroundStyle={t.muted} lineLimit={1}
          minScaleFactor={0.6} frame={{ height: 13 }}>{dnsText(p.dns)}</Text>
      </VStack>
      {gauge(ip?.score, stale || ip?.risk !== "低风险")}
    </HStack>
  )
}
export function SpeedRow(p: { surge: any; group: string; short?: boolean }) {
  const t = T(), s = p.surge ?? {}
  const node = String(s.node || s.groupSelected || "--")
  return (
    <HStack spacing={4} padding={{ horizontal: 6, vertical: p.short ? 4 : 6 }} background={panel()}>
      <VStack spacing={2} frame={column}>
        <HStack spacing={3} frame={{ height: 16 }}>
          <Image systemName="point.3.connected.trianglepath.dotted" font={10}
            foregroundStyle={t.purple} />
          <Text font={ui542.title} fontWeight="bold" lineLimit={1} minScaleFactor={0.68}
            foregroundStyle={t.ink}>{p.group || "测速策略"}</Text>
        </HStack>
        <Text font={9.5} fontWeight="semibold" lineLimit={1} minScaleFactor={0.68}
          foregroundStyle={t.purple} frame={{ height: 13 }}>{node}</Text>
      </VStack>
      {divider(25)}
      {measurementTile({ download: false, surge: s })}
      {divider(25)}
      {measurementTile({ download: true, surge: s })}
    </HStack>
  )
}

// ---------- style=ip：全幅地图 ----------
export function IpFocus(p: {
  surge: any; ip: any; dns: any; width: number; height: number
  short?: boolean; tall?: boolean; group: string; header: any
  masked?: boolean; regionOnly?: boolean; edge: number; rowGap: number; setupURL?: string
}) {
  const t = T(), ip = p.ip, tall = !!p.tall, short = !!p.short
  const place = placeLabel(ip)
  const stale = ipStale(ip)
  const tiny = (s: string, c: any = t.muted, bold = false) => (
    <Text font={ui542.caption} fontWeight={bold ? "semibold" : "medium"} lineLimit={1}
      minScaleFactor={0.64} foregroundStyle={c}>{s}</Text>
  )
  const network = [ip?.asn, ip?.isp && ip.isp !== "未知" && ip.isp !== ip.asn ? ip.isp : ""]
    .filter(Boolean).join(" · ")
  const entry = geoEntry(ip, !!p.regionOnly)
  return (
    <VStack spacing={p.rowGap} padding={{ horizontal: 12, vertical: p.edge }}
      background={<GeoMap ip={ip} width={p.width} height={p.height} focus
        regionOnly={p.regionOnly} caption={place.replace(/^[^ ]+ /, "")} />}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      {p.header}
      <HStack spacing={6} frame={{ maxWidth: "infinity", height: tall ? 62 : short ? 41 : 50 }}
        padding={{ horizontal: 4 }}>
        <VStack alignment="leading" spacing={tall ? 6 : 3}>
          <Text font={tall ? 25 : short ? 17 : 20} fontWeight="bold" lineLimit={1}
            minScaleFactor={0.64} foregroundStyle={t.ink}>
            {p.masked && ip?.ip ? maskIp(ip.ip) : place}
          </Text>
          <HStack spacing={5}>
            {p.masked && ip?.ip ? tiny(place, t.blue) : null}
            {tiny(ip?.kind && ip.kind !== "未知" ? ip.kind : "未分类", t.blue, true)}
            {tiny(`· ${entry?.level ?? "全球示意"}`)}
          </HStack>
        </VStack>
        <Spacer minLength={0} />
        <VStack alignment="trailing" spacing={2}>
          {tiny("纯净度估算")}
          {tiny(ip?.risk || "未知", riskTint(ip), true)}
        </VStack>
        <Text font={tall ? 33 : 26} fontWeight="bold" monospacedDigit
          foregroundStyle={purityTint(ip?.score, stale)} lineLimit={1}>
          {validScore(ip) ? String(ip.score) : "—"}
        </Text>
      </HStack>
      {/* 点地图中部直接复查出口 IP */}
      <Button intent={IPIntent(undefined)} buttonStyle="plain"
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <RoundedRectangle cornerRadius={0} fill="clear"
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }} />
      </Button>
      <VStack spacing={tall ? 7 : 4} padding={{ horizontal: 4, vertical: short ? 5 : 7 }}>
        <HStack spacing={5}>
          <Text font={11} fontWeight="semibold" lineLimit={1} minScaleFactor={0.62}
            foregroundStyle={t.ink}>{network || "网络信息待核对"}</Text>
          <Spacer minLength={0} />
          <HStack frame={{ width: 101 }}>{samplingCapsule({ ip, masked: p.masked, short })}</HStack>
        </HStack>
        <HStack spacing={4}>
          {tiny(ip?.source ? `${ip.source} · 采样 ${hhmm(ip.ts)}` : "出口 IP")}
          {tiny(verifyText(ip), verifyTint(ip), true)}
          <Spacer minLength={0} />
          {tiny(dnsText(p.dns))}
        </HStack>
      </VStack>
      <SpeedRow surge={p.surge} group={p.group} short={short} />
    </VStack>
  )
}

// ---------- 平台区（流媒体 / AI） ----------
function sectionStatus(results: any[], start: number) {
  let done = 0, failed = 0, review = 0, latest = 0
  for (let i = start; i < start + 6; i++) {
    const r = results?.[i]
    const state = String(r?.state ?? "未测")
    if (!r || state === "未测" || state === "待测" || r.old) continue
    done++
    if (Number(r.ts) > latest) latest = Number(r.ts)
    if (/拒绝|不可用|受限|超时|失败|异常|限流/.test(state)) failed++
    else if (/验证|部分|待|跳转|未知/.test(state)) review++
  }
  return { start, done, failed, review, missing: 6 - done, latest }
}
function platformTile(p: {
  index: number; result: any; wide?: boolean; roomy?: boolean; tileY: number
}) {
  const t = T()
  const site: any = SITES[p.index] ?? { name: "--", icon: "" }
  const { text, color } = platformValue(p.result)
  const iconSize = p.wide ? 20 : ui542.icon
  // 两列等宽 flex + 名字 minScaleFactor 0.7：Perplexity 等长名完整显示不截断
  return (
    <HStack spacing={p.wide ? 5 : p.roomy ? 4 : 3}
      padding={{ vertical: p.tileY, horizontal: p.wide ? 2 : 0 }} frame={flex}>
      <Image filePath={iconPath(site.icon)} resizable
        frame={{ width: iconSize, height: iconSize }}
        clipShape={{ type: "rect", cornerRadius: 4, style: "continuous" }} />
      <VStack alignment="leading" spacing={2} frame={flex}>
        <Text font={p.wide ? 10 : ui542.label} frame={{ height: 12 }} fontWeight="semibold"
          foregroundStyle={t.ink} lineLimit={1} minScaleFactor={0.7}>{site.name}</Text>
        <Text font={ui542.caption} fontWeight="medium" foregroundStyle={color}
          frame={{ height: 10 }} lineLimit={1} minScaleFactor={0.65}>{text}</Text>
      </VStack>
    </HStack>
  )
}
export function PlatformSection(p: {
  start: number; results: any[]; width: number; tall?: boolean; short?: boolean
  tileGap: number; inset: number; tileY: number
}) {
  const t = T()
  const info = sectionStatus(p.results, p.start)
  const wide = !!p.tall && p.width >= 320
  const roomy = p.width >= 340
  const secondary = pick({ light: theme500.muted.light, dark: "#B3C3D8" })
  const color = p.start ? t.purple : t.blue
  const count = (
    <Text font={ui542.caption} monospacedDigit foregroundStyle={secondary} lineLimit={1}
      minScaleFactor={0.72}>{`${wide ? "已测 " : ""}${info.done}/6`}</Text>
  )
  const label = (
    <HStack spacing={wide ? 5 : roomy ? 3 : 2} frame={{ height: p.short ? 15 : 18 }}>
      <Image systemName={p.start ? "sparkles" : "play.rectangle.fill"}
        foregroundStyle={color} font={10} />
      <Text font={ui542.title} fontWeight="bold" foregroundStyle={t.ink} lineLimit={1}
        minScaleFactor={0.78}>{p.start ? "AI 服务" : "流媒体"}</Text>
      {info.missing && !p.tall
        ? <VStack spacing={1}>{count}{bar(info.done / 6, color, 16, 1.5)}</VStack> : count}
      {info.missing && p.tall ? bar(info.done / 6, color, wide ? (p.width >= 360 ? 44 : 30) : 20) : null}
      {info.review && wide
        ? <Text font={ui542.caption} foregroundStyle={t.amber} lineLimit={1}
            minScaleFactor={0.72}>{`含 ${info.review} 项待核`}</Text> : null}
      {info.latest && wide
        ? <Text font={ui542.caption} monospacedDigit foregroundStyle={secondary} lineLimit={1}
            minScaleFactor={0.72}>{hhmm(info.latest)}</Text> : null}
      <Spacer minLength={0} />
      {info.failed
        ? <Text font={ui542.caption} fontWeight="semibold" foregroundStyle={t.red} lineLimit={1}
            minScaleFactor={0.72}>{`异常 ${info.failed}`}</Text> : null}
      {info.missing && (wide || !info.failed)
        ? <Text font={ui542.caption} fontWeight="medium" foregroundStyle={secondary} lineLimit={1}
            minScaleFactor={0.72}>{`待补 ${info.missing}`}</Text> : null}
      {info.review && !wide && !info.failed && !info.missing
        ? <Text font={ui542.caption} fontWeight="medium" foregroundStyle={t.amber} lineLimit={1}
            minScaleFactor={0.72}>{`待核 ${info.review}`}</Text> : null}
      <Text font={ui542.caption} fontWeight="semibold" foregroundStyle={color} lineLimit={1}
        minScaleFactor={0.78} padding={{ horizontal: 4, vertical: 2 }}
        background={<Capsule fill={p.start ? t.lavender : t.soft} />}>↻ 检测</Text>
    </HStack>
  )
  const tile = (i: number) => platformTile({
    index: i, result: p.results?.[i], wide, roomy, tileY: p.tileY,
  })
  const row = (indices: number[]) => (
    <HStack spacing={wide ? 7 : roomy ? 5 : 3}>
      {indices.flatMap((i, k) => k === 0 ? [tile(i)] : [divider(19), tile(i)])}
    </HStack>
  )
  const rows = p.tall
    ? [row([p.start, p.start + 1, p.start + 2]), row([p.start + 3, p.start + 4, p.start + 5])]
    : [row([p.start, p.start + 1]), row([p.start + 2, p.start + 3]), row([p.start + 4, p.start + 5])]
  return (
    <VStack spacing={p.tileGap} padding={p.inset} frame={flex} background={panel()}>
      <Button intent={p.start ? AIIntent(undefined) : MediaIntent(undefined)} buttonStyle="plain">{label}</Button>
      {rows}
    </VStack>
  )
}

// ---------- 节点流量排行（竖屏超大号） ----------
const TONES = [
  { light: "#0DA2B7", dark: "#42D0E7" }, { light: "#495FC5", dark: "#8998FF" },
  { light: "#8562D9", dark: "#B49AFF" }, { light: "#D74F76", dark: "#FF7995" },
  { light: "#13A27A", dark: "#44D1A3" }, { light: "#A26A49", dark: "#E49D73" },
  { light: "#DE8125", dark: "#FFB45A" },
]
const DIRECT_TONE = { light: "#298BE8", dark: "#61AEFF" }
const OTHERS_TONE = { light: "#728AA8", dark: "#94AACA" }
const UNKNOWN_TONE = { light: "#B4C4D9", dark: "#5E7493" }
type FlowRow = { name: string; down: number; up: number; kind?: string }
// 一名一色跨名次稳定：按名哈希取 7 色，撞色顺延空位；DIRECT 蓝、折叠灰
function nodePalette(rows: FlowRow[]): any[] {
  const names = new Map<string, any>(), used = new Set<number>()
  const taken = [...new Set(rows.filter((x) => !x.kind && x.name !== "DIRECT").map((x) => x.name))].sort()
  const pending: string[] = []
  for (const name of taken) {
    let hash = 0
    for (const c of name) hash = (31 * hash + c.codePointAt(0)!) >>> 0
    const n = hash % TONES.length
    if (used.has(n)) { pending.push(name); continue }
    used.add(n); names.set(name, pick(TONES[n]))
  }
  let free = 0
  for (const name of pending) {
    while (used.has(free)) free++
    names.set(name, pick(TONES[free++] ?? theme500.amber))
  }
  const t = T()
  return rows.map((r) => r.kind === "group" ? pick(OTHERS_TONE)
    : r.kind === "residual" ? pick(UNKNOWN_TONE)
    : r.kind ? t.amber
    : r.name === "DIRECT" ? pick(DIRECT_TONE)
    : names.get(r.name) ?? t.blue)
}
export function NodePanel(p: {
  traffic: any; surge: any; width: number; room: number
  classic?: boolean; tint?: boolean; rangeLabel: string; includeDirect?: boolean
}) {
  const t = T()
  const rawRows: any[] = Array.isArray(p.traffic?.rows) && p.traffic.rows.length
    ? p.traffic.rows : (Array.isArray(p.surge?.ranking) ? p.surge.ranking : [])
  const valid = (n: any) => isFinite(Number(n)) && Number(n) >= 0 ? Number(n) : 0
  const all: FlowRow[] = rawRows
    .filter((r) => r && typeof r.name === "string")
    .filter((r) => {
      const n = String(r.name).trim().toUpperCase()
      if (n === "DIRECT") return p.includeDirect === true
      return !(n === "REJECT" || n.startsWith("REJECT-") || n.startsWith("REJECT_"))
    })
    .map((r) => ({ name: r.name, down: valid(r.down), up: valid(r.up), kind: r.kind }))
    .sort((a, b) => (b.down + b.up) - (a.down + a.up))
  const rowsTotal = all.reduce((s, r) => s + r.down + r.up, 0)
  const total = rowsTotal > 0 ? rowsTotal : valid(p.traffic?.total)
  const compact = p.width < 274 || p.room < 211
  const pad = compact ? 6 : 8
  const inner = p.width - 24 - pad * 2
  const space = compact ? 3 : p.room >= 252 ? 5 : 4
  // 行数按真实内容高算（v2.0.7 修重叠）：旧公式 chrome 只算 4 个间隔且 maxRows 多 +1，
  // 342x554 时 room=265 却塞 9 行，内容实高约 286，固定高面板溢出后上下居中，
  // 标题行压住上方五卡、时间行被压半截。现逐项计：上下 pad + 标题 18 + 时间行 11
  // + 总条 + 表头 11 + 折叠分隔 0.5 + 全部 VStack 间隔（行数+5 个，含分隔与 Spacer）。
  const baseSpace = p.classic ? (compact ? 2 : 3) : space
  const barH = p.classic || compact ? 5 : 6.5
  const baseRowH = p.classic ? 23 : compact ? 14 : p.room >= 252 ? 17 : 16
  const chrome = pad * 2 + 18 + 11 + barH + 11 + 0.5 + baseSpace * 5
  const rowUnit = baseRowH + baseSpace
  // v2.4.2 修竖屏留空：原封顶 7 行（照原版竖屏七行），但真机竖屏卡 room 约 288，
  // 7 行内容只占约 242，卡下半截空白。行数改按可用高度算、上限 12 行再折叠；
  // 算完的余高（不足一行或节点少）摊到行高与间距，卡内撑满不溢出。
  const maxRows = Math.max(3, Math.min(12, Math.floor((p.room - chrome) / rowUnit)))
  const shown: FlowRow[] = all.length <= maxRows ? all : [
    ...all.slice(0, maxRows - 1),
    {
      name: `其余 ${all.length - (maxRows - 1)} 个节点`, kind: "group",
      down: all.slice(maxRows - 1).reduce((s, r) => s + r.down, 0),
      up: all.slice(maxRows - 1).reduce((s, r) => s + r.up, 0),
    },
  ]
  const nRows = Math.max(1, shown.length)
  const leftover = Math.max(0, p.room - chrome - nRows * rowUnit)
  // 余高一半给间距（共 nRows+5 个间隔）、一半给行高；封顶后剩余转给另一项，总增量 ≤ leftover
  let growSpace = Math.min(5, (leftover / 2) / (nRows + 5))
  let growRow = Math.min(10, (leftover - growSpace * (nRows + 5)) / nRows)
  growSpace = Math.min(5, (leftover - growRow * nRows) / (nRows + 5))
  const panelSpace = baseSpace + growSpace
  const rowH = baseRowH + growRow
  const colors = nodePalette(shown)
  const header = (
    <HStack spacing={3} frame={{ height: 18 }}>
      <Image systemName="chart.bar.fill" foregroundStyle={t.blue} font={10} />
      <Text font={ui542.title} fontWeight="bold" lineLimit={1} minScaleFactor={0.7}
        foregroundStyle={t.ink}>节点流量</Text>
      <Button intent={RangeIntent(undefined)} buttonStyle="plain">
        <HStack spacing={3} frame={{ height: 18 }} padding={{ horizontal: 5 }}
          background={<Capsule fill={t.soft} />}>
          <Text font={ui542.caption} lineLimit={1} minScaleFactor={0.75} fontWeight="semibold"
            foregroundStyle={t.blue}>{p.rangeLabel}</Text>
          <Image systemName="arrow.left.arrow.right" font={8} foregroundStyle={t.blue} />
        </HStack>
      </Button>
      <Spacer minLength={0} />
      <Text font={compact ? 12 : 14} fontWeight="bold" monospacedDigit lineLimit={1}
        minScaleFactor={0.72} foregroundStyle={t.ink}>{flowBytes(total)}</Text>
      <Button intent={BoardIntent(undefined)} buttonStyle="plain">
        <Text font={ui542.caption} fontWeight="semibold" foregroundStyle={t.blue} lineLimit={1}
          frame={{ height: 18 }} padding={{ horizontal: 6 }}
          background={<Capsule fill={t.soft} />}>↻ 刷新</Text>
      </Button>
    </HStack>
  )
  const note = typeof p.traffic?.note === "string" ? p.traffic.note : ""
  const statusRow = (
    <HStack spacing={4} frame={{ height: 11 }}>
      <Text font={ui542.caption} lineLimit={1} minScaleFactor={0.75} monospacedDigit
        foregroundStyle={t.muted}>
        {p.traffic?.at
          ? `排行 ${hhmm(p.traffic.at)}${p.surge?.ts && Math.abs(p.surge.ts - p.traffic.at) > 60000 ? ` · 主统计 ${hhmm(p.surge.ts)}` : ""}`
          : total ? "" : "暂无流量"}
      </Text>
      <Spacer minLength={0} />
      {note ? (
        <Text font={ui542.caption} fontWeight="medium" lineLimit={1} minScaleFactor={0.72}
          foregroundStyle={t.amber}>{note}</Text>
      ) : null}
    </HStack>
  )
  if (!shown.length) {
    return (
      <VStack spacing={space} padding={pad} frame={{ maxWidth: "infinity", height: p.room }}
        background={panel()}>
        {header}{statusRow}
        <Text font={10} padding={6} foregroundStyle={t.muted}>节点明细待统计</Text>
        <Spacer minLength={0} />
      </VStack>
    )
  }
  if (p.classic) {
    // 双行版：名字行 + 相对流量条（↓蓝 ↑紫，按最大行缩放）
    const shades = ["#145BA1", "#2881CC", "#59A4DB", "#82BFE7", "#A5D4EF", "#C7E4F7"]
    const darkShades = ["#A2D9FF", "#6AB6F0", "#458CCB", "#346C9F", "#305680", "#263F62"]
    const shade = (i: number) => shown[i]?.kind ? t.muted
      : pick({ light: shades[Math.min(i, 5)], dark: darkShades[Math.min(i, 5)] })
    const num = Math.min(compact ? 43 : 50, Math.floor(inner * 0.25))
    const share = Math.min(compact ? 31 : 35, Math.floor(inner * 0.2))
    const bw = Math.max(4, inner - 2 * num - share - 9)
    const scale = Math.max(1, ...shown.map((r) => r.down + r.up))
    const thick = compact ? 4 : 5
    const col = (title: string, width: number, color: any) => (
      <Text font={8} foregroundStyle={color} lineLimit={1} minScaleFactor={0.65}
        frame={{ width, alignment: "trailing" }}>{title}</Text>
    )
    const firstFold = shown.findIndex((x) => !!x.kind)
    return (
      <VStack spacing={panelSpace} padding={pad}
        frame={{ maxWidth: "infinity", height: p.room }} background={panel()}>
        {header}{statusRow}
        <HStack spacing={0} frame={{ width: inner, height: 5 }}>
          {shown.map((r, i) => total > 0 && r.down + r.up > 0 ? (
            <RoundedRectangle key={String(i)} cornerRadius={0} fill={shade(i)}
              frame={{ width: inner * (r.down + r.up) / total, height: 5 }} />
          ) : null)}
        </HStack>
        <HStack spacing={3} frame={{ width: inner, height: 11 }}>
          <Text font={8} foregroundStyle={t.muted} frame={{ width: bw, alignment: "leading" }}
            lineLimit={1} minScaleFactor={0.6}>相对流量</Text>
          {col("占比", share, t.muted)}{col("↓ 下载", num, t.blue)}{col("↑ 上传", num, t.purple)}
        </HStack>
        {shown.flatMap((r, i) => [
          ...(i === firstFold && i > 0
            ? [<Capsule key={`sep${i}`} fill={t.line} frame={{ height: 0.5 }} />] : []),
          <VStack key={String(i)} spacing={0} frame={{ width: inner, height: rowH }}>
            <HStack spacing={3} frame={{ width: inner, height: 12 }}>
              <Text font={compact ? 9 : 10} minScaleFactor={0.8} fontWeight="semibold" lineLimit={1}
                foregroundStyle={r.kind ? t.muted : t.ink}
                frame={{ width: Array.from(r.name).length <= 14 ? inner - 65 : inner, height: 12, alignment: "leading" }}>{r.name}</Text>
              {Array.from(r.name).length <= 14 ? (
                <Text font={8.5} monospacedDigit fontWeight="medium" foregroundStyle={t.muted}
                  frame={{ width: 62, alignment: "trailing" }} lineLimit={1} minScaleFactor={0.7}>
                  {`共 ${flowBytes(r.down + r.up)}`}
                </Text>
              ) : null}
            </HStack>
            <HStack spacing={3} frame={{ width: inner, height: 11 }}>
              <HStack spacing={0} frame={{ width: bw, height: thick, alignment: "leading" }}
                background={<RoundedRectangle cornerRadius={2}
                  fill={pick({ light: "#DCE5F0", dark: "#404958" })} />}>
                {r.down > 0 ? <RoundedRectangle cornerRadius={1}
                  fill={r.kind ? pick({ light: "#567697", dark: "#90A8C1" }) : t.blue}
                  frame={{ width: bw * r.down / scale, height: thick }} /> : null}
                {r.up > 0 ? <RoundedRectangle cornerRadius={1}
                  fill={r.kind ? pick({ light: "#9080AD", dark: "#B9AACC" }) : t.purple}
                  frame={{ width: bw * r.up / scale, height: thick }} /> : null}
              </HStack>
              <Text font={9} monospacedDigit fontWeight="semibold" lineLimit={1} minScaleFactor={0.68}
                foregroundStyle={r.kind ? t.muted : t.ink}
                frame={{ width: share, alignment: "trailing" }}>
                {trafficPercent(r.down + r.up, total)}
              </Text>
              <Text font={9} monospacedDigit foregroundStyle={t.blue}
                frame={{ width: num, alignment: "trailing" }} lineLimit={1} minScaleFactor={0.68}>
                {flowBytes(r.down)}
              </Text>
              <Text font={9} monospacedDigit foregroundStyle={t.purple}
                frame={{ width: num, alignment: "trailing" }} lineLimit={1} minScaleFactor={0.68}>
                {flowBytes(r.up)}
              </Text>
            </HStack>
          </VStack>,
        ])}
        <Spacer minLength={0} />
      </VStack>
    )
  }
  // 分色总条 + 单行排行（默认）
  const amount = Math.min(compact ? 44 : 52, Math.floor(inner * 0.195))
  const share = Math.min(compact ? 32 : 37, Math.floor(inner * 0.135))
  const gutter = compact ? 3 : 4, dot = compact ? 5 : 6
  // v2.4.1 修列错位：节点名原用 maxWidth infinity 弹性占位，Scripting 不撑满，
  // 整行按内容宽在 VStack 里居中漂移。改固定列宽：表头与每行同宽同间隔，
  // 节点列 = 内宽 - 色点 - 占比 - 下载 - 上传 - 4 个间隔，长名只在列内缩放截断。
  const nameW = Math.max(40, inner - dot - share - amount * 2 - gutter * 4)
  const leading = rowH
  const fs = compact ? 9 : 10.25
  const received = pick({ light: "#395D83", dark: "#ADCAE9" })
  const sent = pick({ light: "#625684", dark: "#CAC0E6" })
  const label = (text: string, width: number, color: any) => (
    <Text font={compact ? 8 : 9} fontWeight="semibold" lineLimit={1} minScaleFactor={0.75}
      foregroundStyle={color} frame={{ width, alignment: "trailing" }}>{text}</Text>
  )
  const parts = shown.map((r, i) => ({ i, v: total > 0 ? (r.down + r.up) / total : 0 }))
    .filter((x) => x.v > 0)
  const gap = 0.8
  const usable = inner - Math.max(0, parts.length - 1) * gap
  const firstFold = shown.findIndex((x) => !!x.kind)
  return (
    <VStack spacing={panelSpace} padding={pad} frame={{ maxWidth: "infinity", height: p.room }}
      background={panel()}>
      {header}{statusRow}
      {parts.length ? (
        <HStack spacing={gap} frame={{ width: inner, height: compact ? 5 : 6.5 }}
          clipShape={{ type: "rect", cornerRadius: 3, style: "continuous" }}>
          {parts.map(({ v, i }) => (
            <RoundedRectangle key={String(i)} cornerRadius={0} fill={colors[i]}
              frame={{ width: v * usable, height: compact ? 5 : 6.5 }} />
          ))}
        </HStack>
      ) : null}
      <HStack spacing={gutter} frame={{ width: inner, height: 11 }}>
        <Text font={compact ? 8 : 9} fontWeight="semibold" foregroundStyle={t.muted}
          frame={{ width: dot + gutter + nameW, alignment: "leading" }} lineLimit={1}>节点</Text>
        {label("占比", share, t.muted)}{label("↓ 下载", amount, t.down)}{label("↑ 上传", amount, t.up)}
      </HStack>
      {shown.flatMap((r, i) => {
        const tintWidth = p.tint && !r.kind && total > 0 ? inner * (r.down + r.up) / total : 0
        return [
          ...(i === firstFold && i > 0
            ? [<Capsule key={`sep${i}`} fill={t.line} frame={{ height: 0.5 }} />] : []),
          <HStack key={String(i)} spacing={gutter} frame={{ width: inner, height: leading }}
            background={tintWidth ? (
              <RoundedRectangle cornerRadius={3} fill={colors[i]} opacity={0.11}
                frame={{ width: tintWidth }} offset={{ x: (tintWidth - inner) / 2, y: 0 }} />
            ) : undefined}>
            <Capsule frame={{ width: dot, height: dot }} fill={colors[i]} />
            <Text font={compact ? 9 : 9.5} fontWeight={r.kind ? "medium" : "semibold"}
              foregroundStyle={r.kind ? t.muted : t.ink} lineLimit={1} minScaleFactor={0.7}
              frame={{ width: nameW, height: leading, alignment: "leading" }}>{r.name}</Text>
            <Text font={fs} monospacedDigit lineLimit={1} minScaleFactor={0.7} fontWeight="medium"
              foregroundStyle={r.kind ? t.muted : t.ink}
              frame={{ width: share, alignment: "trailing" }}>
              {trafficPercent(r.down + r.up, total)}
            </Text>
            <Text font={fs} fontWeight="medium" monospacedDigit lineLimit={1} minScaleFactor={0.7}
              foregroundStyle={r.kind ? t.muted : received}
              frame={{ width: amount, alignment: "trailing" }}>{flowBytes(r.down)}</Text>
            <Text font={fs} fontWeight="medium" monospacedDigit lineLimit={1} minScaleFactor={0.7}
              foregroundStyle={r.kind ? t.muted : sent}
              frame={{ width: amount, alignment: "trailing" }}>{flowBytes(r.up)}</Text>
          </HStack>,
        ]
      })}
      <Spacer minLength={0} />
    </VStack>
  )
}
