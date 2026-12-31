// Composition root: root controller (调度) + tab containers,
// handed to the root view (UI) as elements.

import { SECTIONS } from "../domain/sections"
import { RootView } from "../ui/RootView"
import { DecryptorHost, TabPage } from "./pages"
import { useRootController } from "./use-root-controller"

export function App() {
  const root = useRootController()
  return <RootView
    selection={root.selection}
    decryptorHosts={<><DecryptorHost /><DecryptorHost /></>}
    tabs={SECTIONS.map((section, index) => ({
      section,
      content: <TabPage section={section}
        active={root.selection.value === index}
        notice={root.notice}
        onSettings={root.openSettings} />,
    }))}
  />
}
