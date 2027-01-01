// Superseded in v1.8.9: user chose the native Menu popup for
// speed; kept only because snapshot pushes cannot delete files.
// UI only: playback speed panel. Own panel instead of system
// Menu so opening it pauses the controls auto-hide (panelOpen)
// until the user picks or dismisses it — the system Menu has
// no open/close callbacks, so controls hid after 3s while the
// user was still choosing (真机反馈).

import { Button, HStack, Image, Spacer, Text, VStack } from "scripting"
import type { PlayerSessionContract } from "../../../domain/player"
import { useSession } from "./use-session"

export function SpeedPanel({ session, side, onClose }: {
  session: PlayerSessionContract
  side?: boolean
  onClose: () => void
}) {
  useSession(session)
  return <VStack alignment="leading" spacing={8}
      frame={side
        ? { width: 376, maxHeight: "infinity", alignment: "topLeading" }
        : { maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      padding={{ top: 20, leading: 16, trailing: 16, bottom: 24 }}
      glassEffect={{ type: "rect", cornerRadius: 28 }}
      presentationDetents={side ? undefined : ["medium"]}
      presentationDragIndicator={side ? undefined : "visible"}
      preferredColorScheme="dark">
    <Text font="title3" fontWeight="bold" foregroundStyle="white">
      播放速度
    </Text>
    {[0.5, 1, 2, 3].map(value =>
      <Button key={value} buttonStyle="plain" action={() => {
        session.setSpeed(value)
        onClose()
      }}>
        <HStack spacing={8} alignment="center"
            padding={{ horizontal: 16, vertical: 13 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            background={session.speed === value
              ? "rgba(255,46,77,0.85)" : "rgba(255,255,255,0.14)"}
            clipShape="capsule" contentShape="capsule">
          <Text font="subheadline" fontWeight="semibold"
            foregroundStyle="white">
            {value + " 倍速"}
          </Text>
          <Spacer />
          {session.speed === value
            ? <Image systemName="checkmark" font={14}
                foregroundStyle="white" />
            : null}
        </HStack>
      </Button>)}
    <Spacer />
  </VStack>
}
