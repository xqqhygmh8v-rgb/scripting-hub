// App container: one hidden WebView decryptor; root mounts two.

import { useEffect, useMemo } from "scripting"
import {
  createDecryptorController, registerDecryptor, unregisterDecryptor,
} from "../../services/image-loader"
import { HiddenWebView } from "../../ui/components/HiddenWebView"

export function DecryptorHost() {
  const controller = useMemo(() => createDecryptorController(), [])
  useEffect(() => {
    if (!controller) return
    void registerDecryptor(controller)
    return () => unregisterDecryptor(controller)
  }, [])
  return <HiddenWebView controller={controller} />
}
