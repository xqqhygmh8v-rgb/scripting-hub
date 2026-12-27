import type { CompanionSettings, KnownState, TireState, VehicleSnapshot } from "./domain"
import {
  batteryPercentOf, consumptionDisplay, displaySafety, doorWindowDetails, formatSyncTime,
  formatUpdatedTime, fuelPercentOf, lockInfo,
} from "./formatters"
import { scriptKeyNamespace } from "./storage"

export type HomeStyle = "A" | "B" | "C"
const key = () => "linker.dashboard.v1." + scriptKeyNamespace()
const shared = { shared: true }

export function homeStyle(): HomeStyle {
  try {
    const style = Storage.get<string>(key(), shared)
    return style === "B" || style === "C" ? style : "A"
  } catch { return "A" }
}

export function setHomeStyle(style: string): boolean {
  if (style !== "A" && style !== "B" && style !== "C") return false
  try {
    return Storage.set(key(), style, shared) !== false && homeStyle() === style
  } catch { return false }
}

const reading = (n?: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0
const percentage = (n?: number) => reading(n) && n <= 100 ? Math.round(n) : undefined
const bar = (t?: TireState) => reading(t?.pressureBar) ? t.pressureBar.toFixed(1) : undefined

function energyOf(s: VehicleSnapshot) {
  const e = s.energy
  const battery = e.type !== "fuel" ? percentage(batteryPercentOf(s)) : undefined
  const fuel = e.type !== "electric" ? percentage(fuelPercentOf(s)) : undefined
  const liters = e.type !== "electric" && reading(e.remainingLiters) ? Math.round(e.remainingLiters * 10) / 10 : undefined
  const level = battery ?? fuel
  const oil = fuel != null ? fuel + "%" : liters != null ? liters + " L" : ""
  return {
    electric: battery != null || e.type === "electric",
    amount: battery != null ? battery + "%" : oil,
    secondaryOil: battery != null ? oil : "",
    level,
    range: reading(e.rangeKm) ? Math.round(e.rangeKm) : undefined,
  }
}

function metricsOf(s: VehicleSnapshot, settings: CompanionSettings) {
  const rows: Array<{label: string; value: string; unit: string}> = []
  if (reading(s.mileageKm)) rows.push({ label: "总里程", value: s.mileageKm.toLocaleString(), unit: "km" })
  const e = s.energy
  const selected = consumptionDisplay(s, settings.fuelConsumptionMode)
  const raw = selected?.text?.trim() || (typeof e.consumption === "string" ? e.consumption.trim()
    : reading(e.consumption) && e.consumptionUnit?.trim() ? e.consumption + " " + e.consumptionUnit : "")
  if (raw && !/^(?:—|--|未知|暂无数据|NaN)$/i.test(raw)) {
    const split = /^(\d+(?:\.\d+)?)\s*((?:L|kWh)\s*\/\s*100\s*km)$/i.exec(raw)
    const suffix = e.type === "fuel" ? "油耗" : e.type === "electric" ? "电耗" : "能耗"
    rows.push({ label: (selected?.label ?? "") + suffix, value: split?.[1] ?? raw, unit: split?.[2] ?? "" })
  }
  return rows
}

export type DashboardData = ReturnType<typeof dashboardData>
export function dashboardData(s: VehicleSnapshot, settings: CompanionSettings, failed: boolean, now = Date.now()) {
  const unavailable = s.source === "unavailable"
  const clock = (iso?: string) => !unavailable && iso && Date.parse(iso) <= now
    ? formatSyncTime(iso, new Date(now)).replace(/更新$/, "") : ""
  const report = clock(s.vehicleObservedAt)
  const sync = clock(s.fetchedAt) ? formatUpdatedTime(s.fetchedAt, now).replace(/更新$/, "同步") : ""
  const location = !unavailable && !settings.privacyMode && s.location &&
    Number.isFinite(s.location.latitude) && Math.abs(s.location.latitude) <= 90 &&
    Number.isFinite(s.location.longitude) && Math.abs(s.location.longitude) <= 180 ? s.location : undefined
  const info = energyOf(s)
  const metrics = unavailable ? [] : metricsOf(s, settings)
  const t = unavailable ? undefined : s.tires
  const wheels = [t?.frontLeft, t?.frontRight, t?.rearLeft, t?.rearRight]
  const pressure = wheels.map(bar)
  const values = pressure.filter((p): p is string => p != null).map(Number)
  const tireAlert = wheels.some(w => w?.status === "warning")
  const showTires = tireAlert || values.length > 0
  const lo = Math.min(...values), hi = Math.max(...values)
  const tireLabel = tireAlert ? "胎压异常" : !showTires ? "" : values.length < 4 ? "部分胎压未知"
    : (lo === hi ? lo.toFixed(1) : lo.toFixed(1) + " – " + hi.toFixed(1)) + " bar"
  const checks = unavailable ? [] : s.checks.slice().sort((a,b) => {
    const rank = {critical:0, warning:1, info:2}
    return rank[a.severity] - rank[b.severity]
  })

  // 安全结论以共享判定为准。同步失败只保留有时间标记的上次告警，绝不把缓存锁态当作当前锁态。
  const minutes = settings.refreshIntervalMinutes ?? 30
  const safety = displaySafety(s, minutes, failed, now)
  const previous = failed ? displaySafety(s, minutes, false, now) : safety
  const current = !unavailable && !failed && !safety.pending && !s.driving
  const locked = current && lockInfo(s).locked
  const safe = current && safety.safe
  const issue = !unavailable && previous.warning ? previous.text : ""
  const { doors, windows } = doorWindowDetails(s)
  const panels = [["天窗",s.access.roof],["引擎盖",s.access.hood],["后备箱",s.access.trunk]] as const
  const hasAccess = !!s.driving || s.access.lock !== "unknown" || doors.state !== "unknown" ||
    windows.state !== "unknown" || !!doors.parts || !!windows.parts || panels.some(([,state])=>state==="closed"||state==="open")
  const showStatus = !unavailable && (hasAccess || !!issue || !!s.charging && s.charging.state !== "unknown")
  const complete = safe && panels.every(([,state]) => state === "closed")
  const headline = !showStatus ? "" : failed ? "上次记录" : s.driving ? "行驶中"
    : safety.pending ? "数据待更新" : issue ? "查看告警详情"
    : complete ? "无告警" : safe ? "门窗已关" : "部分状态未知"
  const lockLabel = !current ? "" : complete ? "已上锁 · 门窗已关" : locked ? "已上锁" : ""
  const expanded: { label: string; value: string; warning: boolean }[] = []
  if (current && hasAccess) {
    if (s.access.lock !== "unknown") expanded.push({ label:"车锁", value:lockInfo(s).text, warning:!locked })
    function entry(label: string, state: KnownState, message?: string|null) {
      const named = message && /^(左前|左后|右前|右后)/.test(message)
      expanded.push({ label: named ? message!.replace(/未关闭$/, "") : label,
        value:state==="open" ? "未关闭" : state==="closed" ? "已关闭" : "未知", warning:state==="open" })
    }
    entry("车门",doors.state,doors.message)
    entry("车窗",windows.state,windows.message)
    for (const [label,state] of panels) if (state === "closed" || state === "open") entry(label,state)
  }
  const noReadings = unavailable || (info.range == null && !info.amount && !metrics.length && !showTires &&
    !showStatus && !location && !checks.length)
  const fallback = !noReadings ? "" : unavailable ? "暂无车况数据"
    : sync ? "本次仅收到同步时间" : "暂无车况数据"
  const plate = settings.showPlate !== false && !unavailable ? s.identity.plate || s.identity.plateMasked || "" : ""
  return { ...info, range:unavailable?undefined:info.range, amount:unavailable?"":info.amount,
    level:unavailable?undefined:info.level, secondaryOil:unavailable?"":info.secondaryOil,
    metrics, report, sync, location, locationTime: clock(location?.observedAt), plate,
    unavailable, fallback, safe, locked, lockLabel, complete, issue, headline, expanded, checks, showStatus,
    pressure, wheels, showTires, tireLabel, tireAlert, current,
    pending: !unavailable && !!safety.pending, failed,
  }
}
