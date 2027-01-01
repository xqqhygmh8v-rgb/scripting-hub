// UI only: AirPlay panel. The system route menu itself cannot
// be repositioned, so the entry is our own panel — bottom sheet
// in portrait, right-side half panel in landscape — holding the
// embedded system AirPlayRoutePicker button that opens the
// system destination menu.

import {
  AirPlayRoutePicker, HStack, Spacer, Text, VStack,
} from "scripting"

export function AirPlayPanel({ side }: { side?: boolean }) {
  return <VStack alignment="leading" spacing={16}
      frame={side
        ? { width: 376, maxHeight: "infinity", alignment: "topLeading" }
        : { maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      padding={{ top: 20, leading: 16, trailing: 16, bottom: 24 }}
      // 竖屏底部 sheet 与横屏右侧面板同步：背板都用液态玻璃。
      background={undefined}
      glassEffect={{ type: "rect", cornerRadius: 28 }}
      presentationDetents={side ? undefined : ["medium"]}
      presentationDragIndicator={side ? undefined : "visible"}
      presentationBackground={undefined}
      preferredColorScheme="dark">
    <Text font="title3" fontWeight="bold" foregroundStyle="white">
      投屏
    </Text>
    <HStack spacing={8} alignment="center"
        padding={{ horizontal: 16, vertical: 14 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background="rgba(255,255,255,0.16)" clipShape="capsule"
        contentShape="capsule">
      <AirPlayRoutePicker prioritizesVideoDevices
        tintColor="white" activeTintColor="#FF2E4D"
        accessibilityLabel="选择输出设备"
        frame={{ width: 32, height: 26 }} />
      <Text font="subheadline" foregroundStyle="white">
        点 AirPlay 图标选择输出设备
      </Text>
      <Spacer />
    </HStack>
    <Text font="footnote" foregroundStyle="secondaryLabel">
      电视需支持 AirPlay 且与手机连同一个 Wi-Fi，才会出现在
      系统菜单里。
    </Text>
    <Spacer />
  </VStack>
}
