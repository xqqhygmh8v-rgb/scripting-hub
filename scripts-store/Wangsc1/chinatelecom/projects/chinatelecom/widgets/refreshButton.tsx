// widgets/refreshButton.tsx — 小组件顶栏点击刷新按钮

import { Button, HStack, Image, Text } from "scripting"
import { RefreshTelecomIntent } from "../app_intents"
import { SUB } from "../theme"

export function HeaderRefreshButton(props: { time: string; accountId?: string; compact?: boolean; white?: boolean }) {
  const color = props.white ? "white" : SUB
  return (
    <Button
      intent={RefreshTelecomIntent({ accountId: props.accountId ?? "" })}
      buttonStyle="plain"
      contentShape="rect"
    >
      <HStack
        alignment="center"
        spacing={3}
        padding={{ top: 3, bottom: 3, leading: 6, trailing: 2 }}
        fixedSize
      >
        <Image systemName="arrow.clockwise" font={props.compact ? 8.5 : 9.5} foregroundStyle={color} />
        <Text font={props.compact ? 9.5 : 10} monospacedDigit foregroundStyle={color} lineLimit={1}>
          {props.time}
        </Text>
      </HStack>
    </Button>
  )
}
