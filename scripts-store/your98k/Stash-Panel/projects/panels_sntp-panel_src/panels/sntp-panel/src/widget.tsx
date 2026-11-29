import { Script, Widget } from 'scripting'
import { loadSubscription } from './api'
import { getSettings, getSnapshot } from './store'
import type { SntpSnapshot, WidgetFamilyName } from './types'
import { SntpWidgetView } from './ui'

const WIDGET_TIMEOUT_MS = 8500

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms)
      }),
    ])
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function main() {
  const settings = getSettings()
  const family = (Widget.family ?? 'systemMedium') as WidgetFamilyName
  const cached = getSnapshot()

  let snapshot: SntpSnapshot | null = cached
  try {
    const fresh = await withTimeout(loadSubscription(false), WIDGET_TIMEOUT_MS)
    if (fresh) {
      snapshot = fresh
    }
  } catch {
    // 异常时回退本地缓存，避免小组件白屏
  }

  Widget.present(
    <SntpWidgetView snapshot={snapshot} settings={settings} family={family} />,
    {
      policy: 'after',
      date: new Date(Date.now() + settings.refreshMinutes * 60_000),
    } as any
  )
  Script.exit()
}

main()
