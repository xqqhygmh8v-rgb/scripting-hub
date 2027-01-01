// ui/chrome.tsx — UI 层：根页面外壳与顶部渐变。
// 双层错位材质：整段 ultraThinMaterial 轻度虚化，上半段叠 regularMaterial
// 深度虚化，各自平滑透明遮罩，形成「清晰 → 轻模糊 → 重模糊」渐进感；
// 底色遮罩浓度低，只保证状态栏清晰，不遮死毛玻璃。
// 大标题靠左纯文字，× 退出靠右玻璃圆钮。内容从栏下面滑过。

import {
  Button,
  HStack,
  Image,
  Rectangle,
  Script,
  Spacer,
  Text,
  VStack,
  ZStack,
  useColorScheme,
} from "scripting"

export const ROOT_TOP_INSET = 112
const BAR_HEIGHT = 104
const BLUR_HEIGHT = 148

function makeSmoothMask() {
  return Array.from({ length: 25 }, (_, i) => {
    const x = i / 24
    return {
      color: `rgba(255,255,255,${(1 - x * x * (3 - 2 * x)).toFixed(3)})`,
      location: x,
    }
  })
}

export function TopGradient({
  height = BLUR_HEIGHT,
  grouped = false,
}: {
  height?: number
  grouped?: boolean
}) {
  const dark = useColorScheme() === "dark"
  // grouped 匹配详情页 systemGroupedBackground（浅 #F2F2F7 / 深 #000000）
  const base = dark ? "0,0,0" : grouped ? "242,242,247" : "255,255,255"
  const softMask = makeSmoothMask()
  const strongMask = makeSmoothMask()
  const strongHeight = Math.round(height * 0.78)
  const gradient = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24
    const x = Math.min(1, Math.max(0, (t - 0.3) / 0.7))
    const alpha = 0.6 * (1 - x * x * (3 - 2 * x))
    return { color: `rgba(${base},${alpha.toFixed(3)})`, location: t }
  })
  return (
    <ZStack
      alignment="topLeading"
      frame={{ maxWidth: "infinity", height }}
      ignoresSafeArea={{ regions: "container", edges: "top" }}
      allowsHitTesting={false}
    >
      <Rectangle
        frame={{ maxWidth: "infinity", height }}
        fill="ultraThinMaterial"
        mask={
          <Rectangle
            frame={{ maxWidth: "infinity", height }}
            fill={{
              gradient: softMask,
              startPoint: { x: 0.5, y: 0 },
              endPoint: { x: 0.5, y: 1 },
            }}
          />
        }
        allowsHitTesting={false}
      />
      <Rectangle
        frame={{ maxWidth: "infinity", height: strongHeight }}
        fill="regularMaterial"
        mask={
          <Rectangle
            frame={{ maxWidth: "infinity", height: strongHeight }}
            fill={{
              gradient: strongMask,
              startPoint: { x: 0.5, y: 0 },
              endPoint: { x: 0.5, y: 1 },
            }}
          />
        }
        allowsHitTesting={false}
      />
      <Rectangle
        frame={{ maxWidth: "infinity", height }}
        fill={{
          gradient,
          startPoint: { x: 0.5, y: 0 },
          endPoint: { x: 0.5, y: 1 },
        }}
        allowsHitTesting={false}
      />
    </ZStack>
  )
}

export function RootShell({
  title,
  trailing,
  children,
}: {
  title: string
  trailing?: JSX.Element
  children: JSX.Element
}) {
  return (
    <ZStack
      alignment="topLeading"
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      ignoresSafeArea={{ regions: "container", edges: "top" }}
      background="systemBackground"
      navigationBarVisibility="hidden"
    >
      {children}
      <ZStack
        alignment="topLeading"
        frame={{ maxWidth: "infinity", height: BLUR_HEIGHT }}
        ignoresSafeArea={{ regions: "container", edges: "top" }}
      >
        <TopGradient height={BLUR_HEIGHT} />
        <VStack spacing={0} frame={{ maxWidth: "infinity", height: BAR_HEIGHT }}>
          <Spacer />
          <HStack
            spacing={16}
            padding={{ horizontal: 16, bottom: 10 }}
            frame={{ maxWidth: "infinity" }}
          >
            <Text font={28} fontWeight="bold">
              {title}
            </Text>
            <Spacer />
            {trailing}
            <Button
              accessibilityLabel="退出"
              buttonStyle="plain"
              action={() => Script.exit()}
            >
              <Image
                systemName="xmark"
                font="subheadline"
                frame={{ width: 38, height: 38 }}
                glassEffect
              />
            </Button>
          </HStack>
        </VStack>
      </ZStack>
    </ZStack>
  )
}
