import { WebView } from "scripting"
import type { WebController } from "../../platform/runtime"

/** Invisible 1x1 WebView host for a decryptor controller. */
export function HiddenWebView({ controller }: {
  controller: WebController | null
}) {
  if (!controller) return null
  return <WebView controller={controller} opacity={0}
    frame={{ width: 1, height: 1 }} />
}
