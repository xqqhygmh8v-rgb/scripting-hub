// UI only: last-resort screen when presenting the app itself fails.

import { Button, Text, VStack } from 'scripting'

export function StartupErrorView(props: {
  message: string
  onExit: () => void
}) {
  return <VStack padding={20}>
    <Text>MANGE 启动失败：{props.message}</Text>
    <Button title="退出" action={props.onExit} />
  </VStack>
}
