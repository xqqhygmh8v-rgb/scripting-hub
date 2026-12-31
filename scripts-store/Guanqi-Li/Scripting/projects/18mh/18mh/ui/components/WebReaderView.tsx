// UI only: hosts the reader WebView. The bridge behind the
// controller lives in services/reader-bridge.

import { WebView } from "scripting"
import type { WebController } from "../../platform/runtime"

export function WebReaderView({ controller }: { controller: WebController }) {
  return <WebView controller={controller} background="#ffffff"
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }} />
}
