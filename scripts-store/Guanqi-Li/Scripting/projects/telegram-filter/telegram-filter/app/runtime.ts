// App layer: mutable runtime shared for the life of the script.
// Long tasks register their AbortControllers here so closing the
// script can stop them and disconnect cleanly.

import type { Operation } from "../domain/types"
import type { Telegram } from "../telegram"

export type Runtime = {
  client?: Telegram
  work?: AbortController
  channelsWork?: AbortController
  operation?: Operation
  closing: boolean
}

export const OPERATION_LABEL: Record<Operation, string> = {
  login: "登录", channels: "读取频道", export: "导出", save: "保存文件",
  settings: "处理设置", signout: "退出登录", erase: "清除进度",
}

export const CANCELLED = "AUTH_USER_CANCEL"

export async function closeClient(runtime: Runtime) {
  const client = runtime.client
  delete runtime.client
  if (client) await client.close().catch(() => {})
}
