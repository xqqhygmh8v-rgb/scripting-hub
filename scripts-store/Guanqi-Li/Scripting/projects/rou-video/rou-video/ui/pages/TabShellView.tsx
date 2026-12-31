// UI layer: one tab's navigation stack shell （标题 + 左上角退出）.

import { Button, NavigationStack, ZStack } from "scripting"
import { BG } from "../theme"

export function TabShellView({ onExit, children }: {
  onExit: () => void
  children: unknown
}) {
  return <NavigationStack>
    <ZStack alignment="bottom"
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={BG} navigationContainerBackground={BG}
      navigationTitle="肉视频"
      navigationBarTitleDisplayMode="inline"
      toolbar={{
        cancellationAction: <Button title="退出" action={onExit} />,
      }}>
      {children as never}
    </ZStack>
  </NavigationStack>
}
