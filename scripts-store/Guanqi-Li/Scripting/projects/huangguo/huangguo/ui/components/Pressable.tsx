// UI only: press feedback wrapper.

import { Button, VStack, useObservable } from "scripting"

export function Pressable({ action, children, frame, sheet, cornerRadius }: {
  action: () => void
  children: unknown
  frame?: unknown
  sheet?: unknown
  cornerRadius?: number
}) {
  const pressed = useObservable(false)
  return <Button buttonStyle="plain" frame={frame as never}
      sheet={sheet as never} action={() => {
    pressed.setValue(true)
    setTimeout(() => {
      pressed.setValue(false)
      action()
    }, 120)
  }}>
    <VStack spacing={0}
      background={pressed.value ? "rgba(120,120,128,0.18)" : "rgba(0,0,0,0)"}
      clipShape={{ type: "rect", cornerRadius: cornerRadius ?? 10 }}
      scaleEffect={pressed.value ? 0.97 : 1}
      opacity={pressed.value ? 0.85 : 1}>
      {children as never}
    </VStack>
  </Button>
}

