// widget.tsx — 中国电信桌面小组件入口

import { Widget } from "scripting"
import { loadChinaTelecomSettings, pickUiSettings, resolveRefreshInterval } from "./settings"
import { errToString } from "./storage"
import { loadCarrierData } from "./telecomApi"
import { WidgetRoot, WidgetStatusCard } from "./widgets/root"

async function render() {
  const settings = loadChinaTelecomSettings()
  const ui = pickUiSettings(settings)
  const refreshMinutes = resolveRefreshInterval(settings.refreshInterval, 180)
  const reloadPolicy = {
    policy: "after" as const,
    date: new Date(Date.now() + refreshMinutes * 60 * 1000),
  }

  try {
    const result = await loadCarrierData()
    if (result.data) {
      Widget.present(<WidgetRoot data={result.data} ui={ui} />, { reloadPolicy })
      return
    }
    Widget.present(
      <WidgetStatusCard
        title={result.unconfigured ? "尚未配置账号" : "数据暂不可用"}
        message={result.error || "请打开脚本完成中国电信账号配置后刷新"}
        isError={!result.unconfigured}
      />,
      { reloadPolicy },
    )
  } catch (e) {
    Widget.present(
      <WidgetStatusCard title="渲染异常" message={errToString(e)} isError />,
      { reloadPolicy },
    )
  }
}

render()
