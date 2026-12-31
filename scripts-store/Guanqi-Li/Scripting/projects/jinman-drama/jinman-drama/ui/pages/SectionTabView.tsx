// UI only: one tab's navigation shell (title bar, toolbar, notice,
// detail destination). The section list arrives as `content`.

import {
  Button, HStack, Image, NavigationStack, Text, VStack,
} from "scripting"
import { PINK_BG } from "../theme"

export type SectionTabViewProps = {
  notice: string
  detailPresented: boolean
  detailContent: JSX.Element
  onDetailPresentedChange: (presented: boolean) => void
  onExit: () => void
  onSearch: () => void
  onSettings: () => void
  content: JSX.Element
}

export function SectionTabView(props: SectionTabViewProps) {
  return <NavigationStack>
    <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={PINK_BG} navigationContainerBackground={PINK_BG}
      navigationTitle="禁漫短剧"
      navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: props.detailPresented,
        onChanged: props.onDetailPresentedChange,
        content: props.detailContent,
      }}
      toolbar={{
        cancellationAction: <Button title="退出" action={props.onExit} />,
        primaryAction: <HStack spacing={16}>
          <Button accessibilityLabel="搜索" buttonStyle="plain"
            action={props.onSearch}>
            <Image systemName="magnifyingglass" />
          </Button>
          <Button accessibilityLabel="设置" buttonStyle="plain"
            action={props.onSettings}>
            <Image systemName="gearshape" />
          </Button>
        </HStack>,
      }}>
      {props.notice
        ? <Text font="caption" foregroundStyle="secondaryLabel"
            padding={{ horizontal: 12, vertical: 6 }}>{props.notice}</Text>
        : null}
      {props.content}
    </VStack>
  </NavigationStack>
}
