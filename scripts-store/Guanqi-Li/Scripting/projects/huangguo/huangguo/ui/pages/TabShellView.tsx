// UI only: per-tab navigation shell with the top logo bar.
// Page content and push state arrive as props/elements.

import {
  Button, GeometryReader, HStack, Image, NavigationStack, Rectangle,
  Spacer, Text, VStack, ZStack,
} from "scripting"
import { PAGE_BACKGROUND } from "../../design"

export type TabShellViewProps = {
  content: unknown
  pushPresented: boolean
  pushContent: unknown
  onPushPresentedChange: (presented: boolean) => void
  onExit: () => void
  // 首页顶栏不要渐变模糊，改回一条纯黑；其他 tab 用渐变液化。
  plainTopBar?: boolean
}

export function TabShellView(props: TabShellViewProps) {
  // 顶栏画到屏幕最顶（所有 tab 一致）：ZStack 忽略顶部安全区，
  // logo 行按真实状态栏高度下避，内容整体下移同样的高度，
  // 位置和之前一致，只是背景/渐变延伸到顶。
  return <NavigationStack preferredColorScheme="dark">
    <GeometryReader>{(proxy: any) => {
      const topInset = typeof proxy?.safeAreaInsets?.top === "number"
        ? proxy.safeAreaInsets.top : 54
      const barHeight = topInset + 50
      return <ZStack alignment="topLeading"
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      ignoresSafeArea={{ regions: "container", edges: "top" }}
      background={PAGE_BACKGROUND}
      navigationBarVisibility="hidden"
      navigationDestination={{
        isPresented: props.pushPresented,
        onChanged: props.onPushPresentedChange,
        content: props.pushContent,
      }}>
      <VStack spacing={0} padding={{ top: topInset }}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {props.content as never}
      </VStack>
      {/* 渐变的液化效果：液态玻璃/材质模糊层用渐变遮罩，
          顶部最实、往下渐变到 100% 透明；再叠一层黑色
          渐变压暗。不是整块玻璃背板，也不是单纯渐变。 */}
      <ZStack alignment="top"
          frame={{ maxWidth: "infinity", alignment: "top" }}>
        {props.plainTopBar ? null : <Rectangle
          frame={{ maxWidth: "infinity", height: barHeight }}
          fill="ultraThinMaterial"
          mask={<Rectangle
            frame={{ maxWidth: "infinity", height: barHeight }}
            fill={{
              gradient: [
                { color: "rgba(255,255,255,1)", location: 0 },
                { color: "rgba(255,255,255,0.92)", location: 0.35 },
                { color: "rgba(255,255,255,0.68)", location: 0.58 },
                { color: "rgba(255,255,255,0.38)", location: 0.78 },
                { color: "rgba(255,255,255,0.12)", location: 0.92 },
                { color: "rgba(255,255,255,0)", location: 1 },
              ],
              startPoint: { x: 0.5, y: 0 },
              endPoint: { x: 0.5, y: 1 },
            }} />} />}
        {props.plainTopBar ? null : <Rectangle
          frame={{ maxWidth: "infinity", height: barHeight }}
          fill={{
            gradient: [
              { color: "rgba(0,0,0,0.72)", location: 0 },
              { color: "rgba(0,0,0,0.62)", location: 0.35 },
              { color: "rgba(0,0,0,0.42)", location: 0.58 },
              { color: "rgba(0,0,0,0.20)", location: 0.78 },
              { color: "rgba(0,0,0,0.05)", location: 0.92 },
              { color: "rgba(0,0,0,0)", location: 1 },
            ],
            startPoint: { x: 0.5, y: 0 },
            endPoint: { x: 0.5, y: 1 },
          }} />}
        <HStack spacing={8}
          padding={{ leading: 16, trailing: 16, top: topInset + 4, bottom: 8 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Image
            imageUrl="https://huangguoai.com/static/web/images/logo-huangguo.png?v=20261226001"
            resizable frame={{ width: 92, height: 34 }} />
          <Spacer />
          <Button buttonStyle="plain"
            action={props.onExit}
            accessibilityLabel="退出">
            <Text font="subheadline" fontWeight="semibold"
              foregroundStyle="white"
              padding={{ horizontal: 16, vertical: 9 }}
              glassEffect
              contentShape="capsule">退出</Text>
          </Button>
        </HStack>
      </ZStack>
    </ZStack>
    }}</GeometryReader>
  </NavigationStack>
}
