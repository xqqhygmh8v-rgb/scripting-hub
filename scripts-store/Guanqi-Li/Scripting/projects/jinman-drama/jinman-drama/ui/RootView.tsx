// UI composition only: decryptor hosts + bottom tab bar.
// Tab contents arrive as elements from the app layer.

import { Tab as NativeTab, TabView, ZStack } from "scripting"
import type { Observable } from "../platform/runtime"
import type { Section } from "../domain/types"

export type RootViewProps = {
  selection: Observable<number>
  decryptorHosts: JSX.Element
  tabs: { section: Section; content: JSX.Element }[]
}

export function RootView(props: RootViewProps) {
  return <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    {props.decryptorHosts}
    <TabView selection={props.selection}>
      {props.tabs.map(({ section, content }, index) =>
        <NativeTab key={section.id} title={section.title}
          systemImage={section.icon} value={index}>
          {content}
        </NativeTab>)}
    </TabView>
  </ZStack>
}
