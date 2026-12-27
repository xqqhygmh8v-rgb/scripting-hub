import type { CompanionSettings, TireState, VehicleSnapshot } from "./domain"
import { batteryPercentOf, consumptionDisplay, displaySafety, lockInfo, primaryEnergyPercent } from "./formatters"
import { widgetUpdateTime } from "./widget-time"

function validReading(value?: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
}

function pressure(tire?: TireState): string {
  return validReading(tire?.pressureBar) ? tire.pressureBar.toFixed(1) : "—"
}

function consumptionText(snapshot: VehicleSnapshot, settings: CompanionSettings): string {
  const text = consumptionDisplay(snapshot, settings.fuelConsumptionMode)?.text.trim()
  if (text) return text
  // 旧快照只有单项能耗。保留原单位和混动双读数，不从续航推算。
  const { consumption, consumptionUnit } = snapshot.energy
  if (typeof consumption === "string") return consumption.trim() || "—"
  const unit = consumptionUnit?.trim()
  return validReading(consumption) && unit ? `${consumption} ${unit}` : "—"
}

// 传入组件已经按车辆应用自定义名称、能源类型后的快照。
export function labValues(snapshot: VehicleSnapshot, settings: CompanionSettings, failed: boolean) {
  const now = Date.now()
  const interval = settings.refreshIntervalMinutes ?? 30
  const unavailable = snapshot.source === "unavailable"
  const safety = displaySafety(snapshot, interval, failed, now)
  // 车端上报和服务器同步各有自己的时钟。状态只取统一车况结论。
  const good = safety.safe
  const warning = safety.warning === true
  const locked = !failed && !unavailable && !safety.pending && lockInfo(snapshot).locked
  const badge = good ? "ALL GOOD" : warning ? "请留意" : failed ? "同步失败"
    : unavailable ? "暂无数据" : snapshot.driving ? "行驶中" : safety.pending ? "上次记录" : "信息不全"
  let status = safety.text
  if (failed) status = "上次记录"
  else if (unavailable) status = "数据不可用"
  else if (good && locked) status = "已上锁 · 门窗已关"
  else if (safety.pending) status = "待同步"
  else if (status.length > 12 && status.includes("车门") && status.includes("车窗")) {
    status = "车门和车窗未关闭"
  }

  // 更新标签始终使用上一次成功获取数据的时间。车辆上报时间只用于单独标注的车辆记录。
  const stamp = widgetUpdateTime(snapshot, now).text

  const energy = snapshot.energy
  const value = primaryEnergyPercent(snapshot)
  const ev = energy.type === "electric" || (energy.type !== "fuel" && batteryPercentOf(snapshot) != null)
  const pct = !unavailable && validReading(value) && value <= 100 ? Math.round(value) : null
  const range = !unavailable && validReading(energy.rangeKm) ? Math.round(energy.rangeKm) : null
  const mileage = !unavailable && validReading(snapshot.mileageKm)
    ? `${snapshot.mileageKm.toLocaleString()} km` : "—"
  const consumption = unavailable ? "—" : consumptionText(snapshot, settings)
  const t = unavailable ? undefined : snapshot.tires
  const tires: [string, string, string, string] = [
    pressure(t?.frontLeft), pressure(t?.frontRight), pressure(t?.rearLeft), pressure(t?.rearRight),
  ]
  const car = snapshot.identity.displayName.trim() || snapshot.identity.model?.trim() || "—"
  return { car, ev, pct, range, mileage, consumption, status, good, warning, badge, stamp, tires, locked }
}
