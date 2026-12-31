// Composition root for the screen: wire the controller (调度)
// to the native host view (UI). Nothing else belongs here.

import { HostView } from '../ui/HostView'
import { useMangeController } from './use-mange-controller'

export function App({ scheme }: { scheme: string }) {
  const props = useMangeController(scheme)
  return <HostView {...props} />
}
