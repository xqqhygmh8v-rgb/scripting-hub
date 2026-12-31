// UI layer: pushed list-page shell (title bar + navigation
// destination assembled from app-provided push state), or the bare
// embedded variant used inside a tab.

import { VStack } from "scripting"
import { BG } from "../theme"

export function ListShellView({ title, embedded, pushPresented,
  onPushPresentedChange, pushContent, children }: {
  title: string
  embedded?: boolean
  pushPresented: boolean
  onPushPresentedChange: (presented: boolean) => void
  pushContent: unknown
  children: unknown
}) {
  const destination = {
    isPresented: pushPresented,
    onChanged: onPushPresentedChange,
    content: pushContent,
  }
  if (embedded) {
    return <VStack spacing={0}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        navigationDestination={destination}>
      {children as never}
    </VStack>
  }
  return <VStack spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={BG} navigationContainerBackground={BG}
      tabBarVisibility="hidden"
      navigationTitle={title}
      navigationBarTitleDisplayMode="inline"
      navigationDestination={destination}>
    {children as never}
  </VStack>
}
