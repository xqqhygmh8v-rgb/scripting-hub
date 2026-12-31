// UI only: press feedback wrapper.

import { Button, VStack, useObservable } from "scripting"

export function Pressable({ action, children }: {
  action: () => void
  children: unknown
}) {
  const pressed = useObservable(false)
  return <Button buttonStyle="plain" action={() => {
    pressed.setValue(true)
    setTimeout(() => {
      pressed.setValue(false)
      action()
    }, 120)
  }}>
    <VStack spacing={0}
      background={pressed.value ? "rgba(120,120,128,0.18)" : "rgba(0,0,0,0)"}
      clipShape={{ type: "rect", cornerRadius: 10 }}
      scaleEffect={pressed.value ? 0.97 : 1}
      opacity={pressed.value ? 0.85 : 1}>
      {children as never}
    </VStack>
  </Button>
}

