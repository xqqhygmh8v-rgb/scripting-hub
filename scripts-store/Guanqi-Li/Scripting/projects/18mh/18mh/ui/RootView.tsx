// UI composition only: page shell, glass header, bottom tab bar.
// Tab contents, decryptor hosts, and the detail page arrive as
// elements from the app layer; decisions arrive as callbacks.

import {
  Button, HStack, Image, NavigationStack, Rectangle, Spacer,
  Text, VStack, ZStack,
} from "scripting"
import { TABS } from "../domain/tabs"
import type { TabDef } from "../domain/types"
import { screenWidth } from "../platform/runtime"
import { easeOut } from "./animation"
import { ACCENT } from "./theme"

export type RootViewProps = {
  activeTab: TabDef
  notice: string
  decryptorHosts: JSX.Element
  pageContent: JSX.Element
  detailPresented: boolean
  detailContent: JSX.Element
  onDetailPresentedChange: (presented: boolean) => void
  showBar: boolean
  shownIndex: number
  onExit: () => void
  onResetFilters: () => void
  onSettings: () => void
  onSearch: () => void
  onPickBar: (index: number) => void
  onDragBar: (index: number) => void
  onDragBarEnd: (index: number) => void
}

export function RootView(props: RootViewProps) {
  const tab = props.activeTab
  const barWidth = screenWidth() - 20
  const cellWidth = barWidth / TABS.length
  const barIndex = (x: number) =>
    Math.min(5, Math.max(0, Math.floor(x / cellWidth)))
  return <ZStack alignment="bottom"
    frame={{ width: screenWidth(), maxHeight: "infinity" }}>
    <NavigationStack>
    <ZStack alignment="topLeading"
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      ignoresSafeArea={{ regions: "container", edges: "top" }}
      background="systemBackground" navigationContainerBackground="systemBackground"
      navigationBarVisibility="hidden"
      navigationDestination={{
        isPresented: props.detailPresented,
        onChanged: props.onDetailPresentedChange,
        content: props.detailContent,
      }}>
      <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {props.decryptorHosts}
        {props.notice ? <Text font="caption" foregroundStyle="secondaryLabel"
          padding={{ horizontal: 12, vertical: 6 }}>{props.notice}</Text> : null}
        {props.pageContent}
      </VStack>
      <Rectangle frame={{ maxWidth: "infinity", height: 150 }}
        ignoresSafeArea={{ regions: "container", edges: "top" }}
        fill={{
          gradient: [
            { color: "rgba(255,255,255,0.97)", location: 0 },
            { color: "rgba(255,255,255,0.8)", location: 0.6 },
            { color: "rgba(255,255,255,0)", location: 1 },
          ],
          startPoint: { x: 0.5, y: 0 },
          endPoint: { x: 0.5, y: 1 },
        }} />
      <VStack spacing={0} frame={{ maxWidth: "infinity" }}>
        <HStack spacing={16}
          padding={{ horizontal: 16, top: 64, bottom: 10 }}
          frame={{ maxWidth: "infinity" }}>
          <Button buttonStyle="plain" action={props.onExit}>
            <Text font="subheadline" frame={{ height: 40 }} padding={{ horizontal: 14 }}
              glassEffect>退出</Text>
          </Button>
          <Spacer />
          <Text font="headline">
            {tab.key === "home" ? "禁漫天堂" : tab.title}
          </Text>
          <Spacer />
          <HStack spacing={18} frame={{ height: 40 }} padding={{ horizontal: 16 }}
            glassEffect>
          {tab.key !== "home" ? <Button accessibilityLabel="重置筛选"
            buttonStyle="plain" action={props.onResetFilters}>
            <Image systemName="arrow.counterclockwise" font="title3" foregroundStyle="black" />
          </Button> : null}
          <Button accessibilityLabel="站点域名" buttonStyle="plain"
            action={props.onSettings}>
            <Image systemName="gearshape" font="title3" foregroundStyle="black" />
          </Button>
          <Button accessibilityLabel="搜索" buttonStyle="plain"
            action={props.onSearch}>
            <Image systemName="magnifyingglass" font="title3" foregroundStyle="black" />
          </Button>
          </HStack>
        </HStack>
      </VStack>
    </ZStack>
  </NavigationStack>
    {props.showBar ? <ZStack alignment="leading"
      frame={{ width: barWidth, height: 56 }}
      padding={{ bottom: 6 }}
      background="rgba(255,255,255,0.82)" clipShape="capsule"
      shadow={{ color: "rgba(0,0,0,0.14)", radius: 14, x: 0, y: 5 }}
      onTapGesture={() => {}}
      onDragGesture={{
        minDistance: 0,
        onChanged: (details: { location: { x: number } }) => {
          props.onDragBar(barIndex(details.location.x))
        },
        onEnded: (details: { location: { x: number } }) => {
          props.onDragBarEnd(barIndex(details.location.x))
        },
      }}>
      <Rectangle fill={ACCENT} opacity={0.16}
        frame={{ width: cellWidth - 8, height: 46 }}
        clipShape="capsule"
        offset={{ x: props.shownIndex * cellWidth + 4, y: 0 }}
        animation={{ animation: easeOut(0.18), value: props.shownIndex }} />
      <HStack spacing={0} frame={{ width: barWidth, height: 56 }}>
        {TABS.map((barTab, index) =>
          <Button key={barTab.key} buttonStyle="plain"
            frame={{ width: cellWidth, height: 56 }}
            action={() => props.onPickBar(index)}>
            <VStack spacing={2} frame={{ width: cellWidth, height: 56 }}>
              <Image systemName={barTab.icon} font="body"
                foregroundStyle={props.shownIndex === index ? ACCENT : "secondaryLabel"} />
              <Text font={11}
                foregroundStyle={props.shownIndex === index ? ACCENT : "secondaryLabel"}>
                {barTab.title}
              </Text>
            </VStack>
          </Button>)}
      </HStack>
    </ZStack> : null}
  </ZStack>
}
