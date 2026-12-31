// App layer (调度): composition root. Bottom-tab selection,
// the two hidden decryptor hosts, and one shell per tab.

import { useObservable } from "scripting"
import { BOTTOM_TABS } from "../domain/catalog"
import { RootView } from "../ui/RootView"
import { DecryptorHost } from "./containers/DecryptorHost"
import { TabShell } from "./containers/TabShell"

export function App() {
  const selection = useObservable<number>(0)
  return <RootView
    selection={selection}
    decryptorHosts={<>
      <DecryptorHost />
      <DecryptorHost />
    </>}
    shells={BOTTOM_TABS.map((tab, index) =>
      <TabShell key={tab.title} index={index}
        active={selection.value === index} />)}
  />
}
