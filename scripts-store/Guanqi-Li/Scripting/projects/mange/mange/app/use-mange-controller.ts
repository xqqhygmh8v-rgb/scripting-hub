// App layer (调度): owns startup handshake timing, screen state,
// retry attempts, theme sync, and exit / minimize decisions.
// It calls services for capabilities and hands plain props +
// callbacks to the UI. It renders nothing.

import { Script, useEffect, useMemo, useState } from 'scripting'
import type { Screen } from '../domain/types'
import type { DialogLike } from '../platform/runtime'
import { MangeWebViewHost } from '../services/webview-host'
import { html } from '../web-ui'
import type { HostViewProps } from '../ui/HostView'

declare const Dialog: DialogLike

const STARTUP_TIMEOUT_MS = 15000

export function useMangeController(scheme: string): HostViewProps {
  const host = useMemo(() => new MangeWebViewHost(), [])
  const [screen, setScreen] = useState<Screen>('home')
  const [status, setStatus] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    async function initialize() {
      try {
        setStatus(null)
        timer = setTimeout(() => {
          if (active) setStatus('启动超时。请点重试；若仍失败，请将此提示发给开发者。')
        }, STARTUP_TIMEOUT_MS)
        await host.start(html, scheme, {
          onScreen: setScreen,
          onStatus: error => {
            if (timer) clearTimeout(timer)
            setStatus(error ? `启动失败：${error}` : '')
          },
          isActive: () => active,
        })
      } catch (error) {
        if (timer) clearTimeout(timer)
        if (active) setStatus(`启动失败：${String(error)}`)
      }
    }
    initialize()
    return () => { active = false; if (timer) clearTimeout(timer) }
  }, [attempt])

  useEffect(() => () => host.dispose(), [])

  useEffect(() => {
    if (status === '') host.setTheme(scheme)
  }, [scheme, status])

  return {
    scheme,
    screen,
    status,
    controller: host.controller,
    canMinimize: Script.supportsMinimization(),
    onExit: () => Script.exit(),
    onMinimize: async () => {
      try {
        if (await Script.minimize()) return
        await Dialog.alert({ message: '当前环境无法最小化，请稍后重试。' })
      } catch (error) {
        await Dialog.alert({ message: `最小化失败：${String(error)}` })
      }
    },
    onRetry: () => { setScreen('home'); setAttempt(attempt + 1) },
  }
}
