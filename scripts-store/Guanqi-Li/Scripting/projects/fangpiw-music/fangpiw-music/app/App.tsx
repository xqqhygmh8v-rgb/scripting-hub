// Composition root for the screen: wire the controller (调度)
// to the view (UI). Nothing else belongs here.

import { RootView } from "../ui/RootView"
import { useFangpiwController } from "./use-fangpiw-controller"

export function App() {
  const props = useFangpiwController()
  return <RootView {...props} />
}
