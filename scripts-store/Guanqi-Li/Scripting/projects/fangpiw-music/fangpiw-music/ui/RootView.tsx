// UI composition only: lays out the pages, the player bar, and the
// (usually hidden) WebView used for verification. All state and
// decisions arrive as props from the app layer.

import {
  Button, NavigationStack, Text, VStack, WebView, ZStack,
} from "scripting"
import type { WebController } from "../platform/runtime"
import { PlayerBar, type PlayerBarProps } from "./components/PlayerBar"
import { DownloadsPage, type DownloadsPageProps } from "./pages/DownloadsPage"
import { SearchPage, type SearchPageProps } from "./pages/SearchPage"
import { ACCENT, PAGE_BACKGROUND } from "./theme"

export type RootViewProps = {
  search: Omit<SearchPageProps, "downloadsPage">
  downloads: DownloadsPageProps
  player: PlayerBarProps
  webController: WebController | null
  showWeb: boolean
  onFinishVerification: () => void
}

export function RootView(props: RootViewProps) {
  return <NavigationStack>
  <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    background={PAGE_BACKGROUND} navigationBarVisibility="hidden">
    <SearchPage {...props.search}
      downloadsPage={<DownloadsPage {...props.downloads} />} />
    <PlayerBar {...props.player} />
    {props.webController
      ? <WebView controller={props.webController}
          frame={props.showWeb
            ? { maxWidth: "infinity", maxHeight: "infinity" }
            : { width: 1, height: 1 }}
          opacity={props.showWeb ? 1 : 0} />
      : null}
    {props.showWeb
      ? <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity",
            alignment: "bottom" }} padding={{ bottom: 30 }}>
          <Button buttonStyle="plain" action={props.onFinishVerification}>
            <Text font="body" fontWeight="semibold" foregroundStyle="white"
              padding={{ horizontal: 24, vertical: 12 }} background={ACCENT}
              clipShape={{ type: "rect", cornerRadius: 999,
                style: "continuous" }}>
              验证完成，返回
            </Text>
          </Button>
        </VStack>
      : null}
  </ZStack>
  </NavigationStack>
}
