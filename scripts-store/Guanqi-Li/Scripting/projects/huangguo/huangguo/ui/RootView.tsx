// UI only: root tab bar composition. Decryptor hosts and tab
// shells arrive as elements from the app container.

import { Tab as NativeTab, TabView, ZStack } from "scripting"
import { ACCENT } from "../design"
import { BOTTOM_TABS } from "../domain/catalog"
import type { Observable } from "../platform/runtime"

export type RootViewProps = {
  selection: Observable<number>
  decryptorHosts: unknown
  shells: unknown[]
}

export function RootView(props: RootViewProps) {
  return <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    preferredColorScheme="dark">
    {props.decryptorHosts as never}
    <TabView selection={props.selection} tint={ACCENT}>
      {BOTTOM_TABS.map((tab, index) =>
        <NativeTab key={tab.title} title={tab.title}
          systemImage={tab.icon} value={index}
          role={index === 4 ? "search" : undefined}>
          {props.shells[index] as never}
        </NativeTab>)}
    </TabView>
  </ZStack>
}
