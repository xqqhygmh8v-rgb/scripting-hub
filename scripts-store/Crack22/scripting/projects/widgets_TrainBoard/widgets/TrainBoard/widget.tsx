// widget.tsx —— TrainBoard 小组件入口
//
// 小组件是一次性渲染：读偏好 + 快照 → 计算模型 → 一块 Canvas 画完。
// 不做网络请求（主脚本同步时写快照）；无快照时显示 NO DATA 空态。
// Widget.present 之后上下文立即销毁，所以所有逻辑都在 present 之前。
//
// 深浅色：真机上 Device.colorScheme 报过 light（桌面其实是深色），所以默认档「自动」改用
// EnvironmentValuesReader 读 SwiftUI 的真实环境 colorScheme（与系统外观一致）；
// 读不到时退回深色 LED（本组件的「极致」版本），设置里仍可强制 LED / 纸质。

import { EnvironmentValuesReader, Widget } from "scripting"
import { loadPrefs, loadSnapshot } from "./lib/store"
import { buildBoardModel } from "./lib/board"
import { currentScheme } from "./lib/theme"
import { TrainBoardView } from "./lib/view"
import { currentLang } from "./lib/i18n"

function familyOf(): string {
  try {
    const f = (Widget as any).family
    // 只认主屏幕尺寸；锁屏/灵动岛（accessory*）与未知一律按小号渲染
    if (f === "systemSmall" || f === "systemMedium" || f === "systemLarge" || f === "systemExtraLarge" || f === "systemExtraLargePortrait") return f
    return "systemSmall"
  } catch {
    return "systemSmall"
  }
}

function sizeOf(family: string): { width: number; height: number } {
  try {
    const d = (Widget as any).displaySize
    if (d && d.width > 0 && d.height > 0) return { width: d.width, height: d.height }
  } catch { /* ignore */ }
  if (family === "systemMedium") return { width: 329, height: 155 }
  if (family === "systemLarge" || family === "systemExtraLarge" || family === "systemExtraLargePortrait") return { width: 329, height: 345 }
  return { width: 155, height: 155 }
}

function reloadPolicy(now: number): any {
  // 有快照时：5 分钟后整分钟刷新一次（让倒计时/时钟走）
  try {
    const snap = loadSnapshot()
    if (snap) {
      const next = new Date(now + 5 * 60 * 1000)
      next.setSeconds(0, 0)
      return { policy: "after", date: next }
    }
  } catch { /* ignore */ }
  return undefined
}

function render() {
  const now = Date.now()
  const prefs = loadPrefs()
  const snapshot = loadSnapshot()
  const family = familyOf()
  const size = sizeOf(family)
  // 超高容器（systemExtraLargePortrait 等）多给 4 行，避免下半截空白
  const rowCap = Math.min(12, prefs.maxRows + (size.height >= 460 ? 4 : 0))
  const lang = currentLang()
  const model = buildBoardModel(snapshot, now, { maxRows: rowCap, showWaitlist: prefs.showWaitlist }, lang)
  const forced: "dark" | "light" | null = prefs.displayMode === "led" ? "dark" : prefs.displayMode === "paper" ? "light" : null

  let node: any
  if (forced) {
    node = <TrainBoardView model={model} scheme={forced} family={family} size={size} maxRows={rowCap} lang={lang} />
  } else {
    // 自动：读环境的 colorScheme；拿不到时按 Device.colorScheme（再不行默认深色 LED）
    node = (
      <EnvironmentValuesReader keys={["colorScheme"]}>
        {(env: any) => {
          let scheme: "dark" | "light"
          if (env && env.colorScheme === "light") scheme = "light"
          else if (env && env.colorScheme === "dark") scheme = "dark"
          else scheme = currentScheme()
          return <TrainBoardView model={model} scheme={scheme} family={family} size={size} maxRows={rowCap} lang={lang} />
        }}
      </EnvironmentValuesReader>
    )
  }

  const policy = reloadPolicy(now)
  try {
    if (policy) (Widget as any).present(node, policy)
    else Widget.present(node)
  } catch (e) {
    // 极端兜底：policy 传错时不带 policy 再试一次
    Widget.present(node)
  }
}

render()
