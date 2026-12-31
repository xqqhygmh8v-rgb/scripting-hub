// UI layer: reader directory sheet shell. The directory list itself
// is handed in as an element by the app container.

import { Button, NavigationStack, ScrollView, VStack } from "scripting"

export function ReaderDirectoryView({ position, onClose, directory }: {
  position: { value: number | null }
  onClose: () => void
  directory: JSX.Element
}) {
  return (
    <NavigationStack>
      <ScrollView
        navigationTitle="章节目录"
        navigationBarTitleDisplayMode="inline"
        scrollPosition={{ value: position, anchor: "top" }}
        toolbar={{ cancellationAction: <Button title="关闭" action={onClose} /> }}
      >
        <VStack padding={16}>
          {directory}
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}
