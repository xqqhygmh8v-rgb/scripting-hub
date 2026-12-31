// Composition root for the screen: wire the controller (调度)
// to the view (UI). Nothing else belongs here.

import type { SavedLogin } from "../telegram"
import { RootView } from "../ui/RootView"
import type { Runtime } from "./runtime"
import { useExporterController } from "./use-exporter-controller"

export function App(props: {
  runtime: Runtime; saved: SavedLogin | null; startupError?: string
}) {
  const viewProps = useExporterController(props)
  return <RootView {...viewProps} />
}
