// UI only: detail page floating top bar. Self-drawn glass
// back/exit buttons only, no background: scrolling text passes
// under the transparent bar without being cut or faded.

import { Button, HStack, Image, Spacer, Text, VStack } from "scripting"

export function DetailTopBar({ onBack, onExit }: {
  onBack: () => void
  onExit: () => void
}) {
  return <VStack spacing={0} alignment="leading"
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <HStack spacing={8}
          padding={{ leading: 16, trailing: 16, top: 62, bottom: 6 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Button buttonStyle="plain" action={onBack} accessibilityLabel="返回">
          <Image systemName="chevron.left" font={16} fontWeight="semibold"
            foregroundStyle="white"
            frame={{ width: 38, height: 38 }}
            glassEffect
            contentShape="circle" />
        </Button>
        <Spacer />
        <Button buttonStyle="plain" action={onExit} accessibilityLabel="退出">
          <Text font="subheadline" fontWeight="semibold"
            foregroundStyle="white"
            padding={{ horizontal: 16, vertical: 9 }}
            glassEffect
            contentShape="capsule">退出</Text>
        </Button>
      </HStack>
    <Spacer />
  </VStack>
}
