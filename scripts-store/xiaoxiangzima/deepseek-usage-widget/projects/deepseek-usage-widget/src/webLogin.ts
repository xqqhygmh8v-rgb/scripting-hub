/**
 * 内嵌网页登录 DeepSeek 开放平台，自动读取 localStorage 中的 userToken 并在线验证。
 * 依据 Scripting 官方文档 WebViewController API：
 * - new WebViewController({ ephemeral: false })（保留站点会话便于后续快速重登，仅存在本机）
 * - loadURL(url) / present({ fullscreen, navigationTitle })（present 的 Promise 在弹窗关闭时 resolve）
 * - evaluateJavaScript("return ...")（官方要求显式 return 返回值）
 * - dismiss() / dispose()（用毕必须 dispose 释放资源）
 *
 * 安全约束：
 * - 只在精确同源 https://platform.deepseek.com（以 / 或字符串结尾为边界）页面上下文读取 localStorage
 * - 读取到的候选 token 仅在内存中暂存，通过官方接口在线验证后才由 deepseek.ts 写入 iOS 钥匙串
 * - 全程不打印 token 明文到日志
 */

import { DeepSeekError, verifyUserToken } from "./deepseek"
import { normalizeUserToken } from "./model"

const LOGIN_URL = "https://platform.deepseek.com/usage"
const OFFICIAL_ORIGIN = "https://platform.deepseek.com"

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function isOfficialPlatformPage(url: string): boolean {
  return url === OFFICIAL_ORIGIN || url.startsWith(`${OFFICIAL_ORIGIN}/`)
}

export interface WebLoginOptions {
  maxWaitMs?: number
  onStatus?: (message: string) => void
}

export async function acquireUserTokenViaWebView(options?: WebLoginOptions): Promise<string> {
  const Ctor = typeof WebViewController !== "undefined" ? WebViewController : null
  if (!Ctor || typeof Ctor !== "function") {
    throw new DeepSeekError(
      "UNSUPPORTED",
      "当前 Scripting 版本不支持内嵌网页登录，请升级 Scripting App 或使用手动粘贴方式",
    )
  }

  const maxWaitMs = options?.maxWaitMs && options.maxWaitMs > 0 ? options.maxWaitMs : 5 * 60 * 1000
  const controller = new Ctor({ ephemeral: false })
  const notify = (msg: string) => {
    try {
      options?.onStatus?.(msg)
    } catch {
      // 忽略状态回调异常
    }
  }

  let modalOpen = true
  let finishedReason: "captured" | "timeout" | "cancelled" = "cancelled"

  try {
    notify("正在打开 DeepSeek 登录页…")
    await controller.loadURL(LOGIN_URL)

    const presentPromise: Promise<void> = controller.present({
      fullscreen: true,
      navigationTitle: "登录 DeepSeek 开放平台",
    })
    // 立即挂接 then/catch，用户手动关闭弹窗时正常结束等待
    presentPromise.then(
      () => {
        modalOpen = false
      },
      () => {
        modalOpen = false
      },
    )

    const deadline = Date.now() + maxWaitMs
    let lastCheckedCandidate = ""

    while (modalOpen && Date.now() < deadline) {
      try {
        if (controller.isDisposed) break
        const pageUrl = typeof controller.url === "string" ? controller.url : ""
        if (!isOfficialPlatformPage(pageUrl)) {
          await sleep(1500)
          continue
        }

        const raw: unknown = await controller.evaluateJavaScript(
          "return (function(){ try { return window.localStorage ? localStorage.getItem('userToken') : null } catch (e) { return null } })()",
        )
        if (!modalOpen || controller.isDisposed) break

        if (typeof raw === "string" && raw.trim()) {
          const candidate = normalizeUserToken(raw)
          if (candidate && candidate !== lastCheckedCandidate) {
            lastCheckedCandidate = candidate
            notify("检测到登录凭证，正在验证…")
            try {
              await verifyUserToken(candidate)
              notify("登录验证成功，正在保存…")
              finishedReason = "captured"
              modalOpen = false
              try {
                controller.dismiss()
              } catch {
                // 弹窗可能已关闭
              }
              await sleep(200)
              return candidate
            } catch {
              notify("凭证暂未通过验证（可继续完成登录或稍等片刻）…")
            }
          }
        }
      } catch {
        // 页面加载跳转期间 evaluateJavaScript 可能短暂失败，下一轮重试
      }
      await sleep(1500)
    }

    if (finishedReason !== "captured" && Date.now() >= deadline && modalOpen) {
      finishedReason = "timeout"
    }

    if (finishedReason === "timeout") {
      try {
        controller.dismiss()
      } catch {
        // 忽略
      }
      throw new DeepSeekError("LOGIN_TIMEOUT", "登录等待超时，请重新尝试网页登录，或改用手动粘贴 userToken")
    }
    throw new DeepSeekError("LOGIN_CANCELLED", "网页已关闭且未获取到有效令牌，可重试或使用下方手动粘贴方式")
  } finally {
    modalOpen = false
    try {
      if (controller && !controller.isDisposed && typeof controller.dismiss === "function") {
        controller.dismiss()
      }
    } catch {
      // 忽略关闭异常
    }
    try {
      if (controller && typeof controller.dispose === "function" && !controller.isDisposed) {
        controller.dispose()
      }
    } catch {
      // 忽略释放异常
    }
  }
}
