import { Text, type Color, type DynamicShapeStyle } from "scripting"
import type { VehicleSnapshot } from "./domain"
import { formatSyncTime } from "./formatters"

const minute = 60_000
const relativeWindow = 30 * minute

type UpdateTime = {
  text: string
  changeAt?: number
}

// 手动刷新和组件自动拉取都在成功后写入 fetchedAt。读缓存、车端上报和重绘都不重置这个时间。
export function widgetUpdateTime(snapshot: VehicleSnapshot, now = Date.now()): UpdateTime {
  const fetched = Date.parse(snapshot.fetchedAt)
  const age = now - fetched
  if (snapshot.source === "unavailable" || !Number.isFinite(age) || age < 0) {
    return { text: "更新时间未知" }
  }
  if (age < minute) return { text: "刚刚更新", changeAt: fetched + minute }
  // 只在系统重绘时计算整分钟。下一个显示节点与车辆数据的请求间隔彼此独立。
  if (age <= relativeWindow) {
    const elapsed = Math.floor(age / minute)
    return {
      text: elapsed + "分钟前",
      changeAt: fetched + Math.min((elapsed + 1) * minute, relativeWindow + 1000),
    }
  }
  return { text: formatSyncTime(snapshot.fetchedAt, new Date(now)).replace(/更新$/, " 更新") }
}

export function WidgetTimeLabel({ time, size, color, lock = false }: {
  time: UpdateTime; size: number; color?: Color | DynamicShapeStyle; lock?: boolean
}) {
  return (
    <Text font={size} foregroundStyle={color} opacity={lock ? 0.85 : 1} layoutPriority={lock ? 1 : 0}
      lineLimit={1} minScaleFactor={0.66} monospacedDigit>{time.text}</Text>
  )
}
