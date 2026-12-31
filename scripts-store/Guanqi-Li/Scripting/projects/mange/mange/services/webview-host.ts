// Service: owns the WebView controller, registers the bridge and
// status message handlers, loads the bundled page with the native
// theme injected, and dispatches replies back into the page.
// Startup timing, retry, and screen state belong to the app layer.

import type { BridgeMessage, Screen } from '../domain/types'
import type { WebController } from '../platform/runtime'
import { handleBridgeMessage } from './host-bridge'

declare const WebViewController: new () => WebController

export type WebViewHostCallbacks = {
  onScreen: (screen: Screen) => void
  onStatus: (error?: string) => void
  isActive: () => boolean
}

export class MangeWebViewHost {
  readonly controller: WebController

  constructor() {
    this.controller = new WebViewController()
  }

  async start(
    html: string,
    scheme: string,
    callbacks: WebViewHostCallbacks,
  ): Promise<void> {
    const { controller } = this
    await controller.addScriptMessageHandler('mange', async (incoming: unknown) => {
      const p = (typeof incoming === 'string' ? JSON.parse(incoming) : incoming) as BridgeMessage
      if (!p || typeof p.id !== 'string') throw new Error('脚本请求缺少编号')
      const result = await handleBridgeMessage(p, callbacks.onScreen)
      if (callbacks.isActive()) {
        try {
          await controller.evaluateJavaScript(`window.__mangeReply(${JSON.stringify(p.id)}, ${JSON.stringify(result)}); return true`)
        } catch (error) {
          console.error('MANGE bridge:', String(error))
        }
      }
      return true
    })
    await controller.addScriptMessageHandler('mangeStatus', (p: { error?: string }) => {
      if (callbacks.isActive()) callbacks.onStatus(p.error)
      return true
    })
    if (!callbacks.isActive()) return
    const themed = html.replace(
      '<html lang="zh-CN">',
      `<html lang="zh-CN" data-native-theme="${scheme}">`,
    )
    if (!await controller.loadHTML(themed)) {
      throw new Error('WebView 未能加载本地界面')
    }
  }

  setTheme(scheme: string): void {
    this.controller.evaluateJavaScript(
      `document.documentElement.dataset.nativeTheme = ${JSON.stringify(scheme)}; return true`,
    ).catch(() => {})
  }

  dispose(): void {
    this.controller.dispose()
  }
}
