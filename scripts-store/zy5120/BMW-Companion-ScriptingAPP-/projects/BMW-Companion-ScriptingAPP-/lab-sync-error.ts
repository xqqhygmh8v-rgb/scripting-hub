// 刷新失败的用户可见说明：登录过期 → 引导重新登录；否则优先显示宝马返回的原因
export function describeRefreshFailure(error: unknown): { text: string; needsLogin: boolean } {
  const code = error instanceof Error ? error.message : String(error)
  if (code === "SESSION_EXPIRED" || code === "SESSION_MISSING") {
    return { text: "登录已过期，请重新登录后再刷新。", needsLogin: true }
  }
  if (code === "VEHICLE_NOT_FOUND") {
    return { text: "未找到当前选择的车辆，请到「设置 → 车辆与账号」重新选择车辆。", needsLogin: false }
  }
  if (code === "WIDGET_SNAPSHOT_WRITE_FAILED" || code === "WIDGET_RELOAD_FAILED") {
    return { text: "车况已获取，未能同步到小组件。请到「设置 → 小组件问题反馈」重新提交。", needsLogin: false }
  }
  if (code === "LOCAL_SNAPSHOT_WRITE_FAILED") return { text: "未能保存车况，请检查可用存储空间。", needsLogin: false }
  const serverMessage = (error as { serverMessage?: unknown } | null)?.serverMessage
  if (typeof serverMessage === "string" && serverMessage) {
    return { text: serverMessage, needsLogin: false }
  }
  return { text: "刷新失败，请稍后重试。", needsLogin: false }
}
