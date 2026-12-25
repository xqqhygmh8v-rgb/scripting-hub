// ui.tsx — 液态玻璃视觉组件（小组件与 App 内详情页共用）
// 参考 liquidglass.onemorethink.dev 的玻璃语言：蓝色渐变底 + 磨砂玻璃面板 + 高光描边 + 柔和投影 + 胶囊徽标。
import { HStack, VStack, ZStack, Text, Spacer, Rectangle, RoundedRectangle, Capsule, Circle, Path2D, PathShape, Image, Button, GeometryReader } from "scripting"

export type Tone = "up" | "down" | "flat"

// A 股配色：红涨绿跌
export const TONE: Record<Tone, { text: any; pill: any; soft: any; rgb: string; line: any }> = {
  up: {
    text: { light: "#E0352B", dark: "#FF6259" },
    pill: { light: "rgba(224,53,43,0.10)", dark: "rgba(255,98,89,0.18)" },
    soft: { light: "rgba(224,53,43,0.08)", dark: "rgba(255,98,89,0.13)" },
    rgb: "255,92,82",
    line: { light: "#E0352B", dark: "#FF6259" },
  },
  down: {
    text: { light: "#0E9F6E", dark: "#30D158" },
    pill: { light: "rgba(14,159,110,0.10)", dark: "rgba(48,209,88,0.18)" },
    soft: { light: "rgba(14,159,110,0.08)", dark: "rgba(48,209,88,0.13)" },
    rgb: "48,209,120",
    line: { light: "#0E9F6E", dark: "#30D158" },
  },
  flat: {
    text: { light: "#6E6E73", dark: "#A1A1A8" },
    pill: { light: "rgba(110,110,115,0.10)", dark: "rgba(161,161,168,0.16)" },
    soft: { light: "rgba(110,110,115,0.08)", dark: "rgba(161,161,168,0.12)" },
    rgb: "142,142,147",
    line: { light: "#8E8E93", dark: "#98989F" },
  },
}

// 玻璃材质参数（浅色 66% 白 / 深色 56% 深蓝灰，高光描边 + 柔和投影）
export const GLASS_FILL = { light: "rgba(255,255,255,0.58)", dark: "rgba(22,38,72,0.56)" }
export const GLASS_SOFT = { light: "rgba(255,255,255,0.46)", dark: "rgba(34,54,96,0.50)" }
export const GLASS_BLUR_FILL = { light: "rgba(255,255,255,0.30)", dark: "rgba(16,30,58,0.42)" }
export const GLASS_BLUR_SOFT = { light: "rgba(255,255,255,0.22)", dark: "rgba(26,44,80,0.46)" }

export const GLASS_RIM = {
  gradient: [
    { color: "rgba(255,255,255,0.88)", location: 0 },
    { color: "rgba(255,255,255,0.30)", location: 0.5 },
    { color: "rgba(255,255,255,0.10)", location: 1 },
  ],
  startPoint: { x: 0.1, y: 0 },
  endPoint: { x: 0.9, y: 1 },
}

export const SHADOW = { color: "rgba(9,24,58,0.18)", radius: 10, x: 0, y: 4 }
export const SHADOW_SOFT = { color: "rgba(9,24,58,0.12)", radius: 6, x: 0, y: 2 }
export const SHADOW_NONE = { color: "rgba(0,0,0,0)", radius: 0, x: 0, y: 0 }

export const HAIRLINE = { light: "rgba(30,64,120,0.12)", dark: "rgba(255,255,255,0.12)" }
export const BACKDROP_BASE = { light: "#E4F0FF", dark: "#0A1D3E" }
export const INK = { light: "#1C1C1E", dark: "#F5F5F7" }
export const INK_INVERSE = { light: "#FFFFFF", dark: "#111114" }

// 运行期主题：是否由系统绘制模糊/透明背景（Scripting「模糊背景小组件」「透明背景小组件」）
export const THEME: { systemBackdrop: boolean; fill: any; soft: any } = {
  systemBackdrop: false,
  fill: GLASS_FILL,
  soft: GLASS_SOFT,
}

// ---------------------------------------------------------------- 玻璃面板

export function Glass({ radius = 16, padding, spacing = 0, alignment = "leading", fill, shadow, children }: {
  radius?: number
  padding?: any
  spacing?: number
  alignment?: any
  fill?: any
  shadow?: any
  children?: any
}) {
  return <VStack
    alignment={alignment}
    spacing={spacing}
    padding={padding}
    frame={{ maxWidth: "infinity" }}
    background={{ style: fill || THEME.fill, shape: { type: "rect", cornerRadius: radius, style: "continuous" } }}
    overlay={<RoundedRectangle cornerRadius={radius} style="continuous" stroke={{ shapeStyle: GLASS_RIM, strokeStyle: { lineWidth: 1 } }} />}
    shadow={shadow || SHADOW}
  >{children}</VStack>
}

// ---------------------------------------------------------------- 蓝色渐变背景（液态玻璃质感）
// 全部用「动态颜色 + 半透明叠加」实现，深浅色由 SwiftUI 按当前渲染环境自动解析（不依赖 Device.colorScheme），
// 这样系统深色 / 预览里手动切深色都能得到正确的深蓝底 + 白字，不会出现白字压在浅蓝底上的撞色。

export const BLUE_BACKDROP = {
  base: { light: "#EAF4FF", dark: "#0A1B3A" },
  stops: [
    { color: "rgba(40,110,255,0.05)", location: 0 },
    { color: "rgba(40,110,255,0.40)", location: 0.52 },
    { color: "rgba(40,110,255,0.14)", location: 1 },
  ],
  glowA: { light: "rgba(255,255,255,0.55)", dark: "rgba(110,170,255,0.20)" },
  glowB: { light: "rgba(40,110,255,0.42)", dark: "rgba(48,108,255,0.38)" },
  glowC: { light: "rgba(90,185,255,0.42)", dark: "rgba(34,88,208,0.38)" },
  glowD: { light: "rgba(255,255,255,0.26)", dark: "rgba(130,190,255,0.16)" },
  sheen: [
    { color: "rgba(255,255,255,0.18)", location: 0 },
    { color: "rgba(255,255,255,0.05)", location: 0.4 },
    { color: "rgba(255,255,255,0.0)", location: 1 },
  ],
}

// App 全屏页的兜底底色：同时用作根视图 background 与 presentationBackground。
// 即使渐变层在个别机型/系统版本上没有铺满，露出的也只会是这个蓝色，而不是系统白色。
export const PAGE_BOTTOM = { light: "#B9D2FF", dark: "#12306B" }

// 注意：小组件里背景仍通过 background={{ content: <BackdropFill /> }} 挂载，不参与布局测量；
// BackdropFill 用 GeometryReader 取真实区域尺寸，避免 displaySize 与实际绘制区域不一致时露出底色。
// fadeBottom：在底部压一层模糊的 PAGE_BOTTOM 色，让背景底边成为统一颜色，与 presentationBackground 衔接。
//
// v2.7 底部露白根因：App 页把 BackdropFill 挂在根 ZStack 的 background 修饰符里。
// background 内容的尺寸被父视图（安全区内的 frame）约束，GeometryReader 上的
// ignoresSafeArea 只把绘制原点移到屏幕左上角，proxy.size 仍是安全区高度，
// 于是渐变底边停在「屏幕高 - 顶部安全区 - 底部安全区」处，下方露出系统白色。
// 修复见下方 PageBackdrop：背景改为 ZStack 的同级全屏层并向下过绘。
export function Backdrop({ bw, bh, fadeBottom = false }: { bw: number; bh: number; fadeBottom?: boolean }) {
  const d = Math.max(bw, bh)
  const p = BLUE_BACKDROP
  return <ZStack alignment="topLeading" frame={{ width: bw, height: bh, alignment: "topLeading" }} clipped>
    <Rectangle fill={p.base} frame={{ width: bw, height: bh }} />
    <Rectangle
      fill={{ gradient: p.stops, startPoint: { x: 0.05, y: 0 }, endPoint: { x: 0.95, y: 1 } }}
      frame={{ width: bw, height: bh }}
    />
    {/* 折射光斑：右上蓝、左下青、左上高光、中部柔光 */}
    <Circle fill={p.glowB} frame={{ width: d * 1.0, height: d * 1.0 }} offset={{ x: bw - d * 0.56, y: -d * 0.36 }} blur={46} />
    <Circle fill={p.glowC} frame={{ width: d * 0.92, height: d * 0.92 }} offset={{ x: -d * 0.36, y: bh - d * 0.54 }} blur={48} />
    <Circle fill={p.glowA} frame={{ width: d * 0.58, height: d * 0.58 }} offset={{ x: -d * 0.22, y: -d * 0.34 }} blur={38} />
    <Circle fill={p.glowD} frame={{ width: d * 0.32, height: d * 0.32 }} offset={{ x: bw * 0.54, y: bh * 0.18 }} blur={30} />
    {/* 斜向玻璃高光 */}
    <Rectangle
      fill={{ gradient: p.sheen, startPoint: { x: 0, y: 0 }, endPoint: { x: 0.85, y: 1 } }}
      frame={{ width: bw, height: bh }}
    />
    {fadeBottom
      ? <Rectangle
          fill={PAGE_BOTTOM}
          frame={{ width: bw + 60, height: 84 }}
          offset={{ x: -30, y: bh - 58 }}
          blur={16}
        />
      : null}
  </ZStack>
}

export function BackdropFill({ fadeBottom = false }: { fadeBottom?: boolean }) {
  return <GeometryReader ignoresSafeArea>
    {(proxy: any) => {
      const s = proxy && proxy.size ? proxy.size : null
      const bw = s && s.width > 0 ? s.width : 393
      const bh = s && s.height > 0 ? s.height : 852
      return <Backdrop bw={bw} bh={bh} fadeBottom={fadeBottom} />
    }}
  </GeometryReader>
}

// App 全屏页背景层（v2.7）：作为根 ZStack 的第一个子视图与 ScrollView 同级，
// 而不是挂在 background 修饰符里，避免被父视图安全区 frame 裁掉底部。
// ignoresSafeArea 让它延伸到状态栏与 Home Indicator 区域（官方 Safe Area 文档：
// 背景层正是 ignoresSafeArea 的推荐用途）；高度再向下过绘 180pt，
// 覆盖 proxy.size 只报安全区高度时缺失的上下安全区之和，多出部分被屏幕裁掉，
// 渐变只是被轻微拉伸，不影响观感。配合根视图 background / presentationBackground
// 的 PAGE_BOTTOM 兜底与 ScrollView 的 scrollContentBackground="hidden"，
// 滚动到底部也不会再露出白色。
export function PageBackdrop() {
  return <GeometryReader ignoresSafeArea accessibilityHidden>
    {(proxy: any) => {
      const s = proxy && proxy.size ? proxy.size : null
      const bw = s && s.width > 0 ? s.width : 393
      const bh = s && s.height > 0 ? s.height : 852
      return <Backdrop bw={bw} bh={bh + 180} fadeBottom />
    }}
  </GeometryReader>
}

// 左上角关闭按钮（v2.8）：原生 iOS 26/27 Liquid Glass 按钮样式 + 可见兜底。
// v2.7 真机上按钮完全消失：glassEffect 挂在 ZStack 上疑似让内容尺寸塌陷为 0
// （标题直接顶到左边缘），且 role="close" / UIGlass 导入都增加了不确定性。
// v2.8 改用官方文档的 buttonStyle="glass"（系统 Liquid Glass 材质 + 按压动效），
// 同时给标签一个写死的 44x44 尺寸、明确的半透明白底、描边和深色图标：
// 即使某个 Scripting 版本不认 glass 样式，按钮也一定看得见、点得到。
export function CloseButton({ action }: { action: () => void }) {
  return <Button
    action={action}
    buttonStyle="glass"
    accessibilityLabel="关闭"
    frame={{ width: 44, height: 44 }}
  >
    <HStack
      spacing={0}
      alignment="center"
      frame={{ width: 44, height: 44 }}
      background={{ style: { light: "rgba(255,255,255,0.72)", dark: "rgba(40,60,105,0.72)" }, shape: "circle" }}
      overlay={<Circle stroke={{ shapeStyle: GLASS_RIM, strokeStyle: { lineWidth: 1 } }} />}
      shadow={SHADOW_SOFT}
    >
      <Image systemName="xmark" resizable scaleToFit frame={{ width: 16, height: 16 }} fontWeight="bold" foregroundStyle="label" />
    </HStack>
  </Button>
}

// ---------------------------------------------------------------- 迷你走势图（原生矢量：渐变面积 + 平滑曲线 + 虚线基准 + 端点光点）
// width / height 都可省略：传数字 = 固定；不传 = 自适应父容器（用 draw 回调里的真实尺寸计算路径）。

export function Sparkline({ values, tone, width, height, lineWidth = 1.8, baseline = false, dot = true, area = true }: {
  values: number[]
  tone: Tone
  width?: number
  height?: number
  lineWidth?: number
  baseline?: boolean
  dot?: boolean
  area?: boolean
}) {
  const vals: number[] = []
  for (const v of values || []) if (Number.isFinite(v) && v > 0) vals.push(v)
  const fixedW = typeof width === "number" && (width as number) > 0
  const fixedH = typeof height === "number" && (height as number) > 0
  const sparkFrame: any = fixedW && fixedH
    ? { width: width as number, height: height as number }
    : fixedW
      ? { width: width as number, maxHeight: "infinity" }
      : fixedH
        ? { maxWidth: "infinity", height: height as number }
        : { maxWidth: "infinity", maxHeight: "infinity" }
  if (vals.length < 2 || (fixedH && (height as number) < 6) || (fixedW && (width as number) < 8)) {
    return <VStack frame={sparkFrame} />
  }
  const pad = 3
  let low = vals[0]
  let high = vals[0]
  for (const v of vals) {
    if (v < low) low = v
    if (v > high) high = v
  }
  const span = high - low
  const rgb = TONE[tone].rgb
  const line = TONE[tone].line
  const dotSize = Math.max(4, lineWidth * 2.5)

  const geom = (w: number, h: number): { x: number; y: number }[] => {
    const innerW = Math.max(1, w - pad * 2)
    const innerH = Math.max(1, h - pad * 2)
    const pts: { x: number; y: number }[] = []
    for (let i = 0; i < vals.length; i++) {
      const x = pad + (i * innerW) / (vals.length - 1)
      const y = span > 0 ? pad + (1 - (vals[i] - low) / span) * innerH : pad + innerH / 2
      pts.push({ x, y })
    }
    return pts
  }
  const sizeOf = (size: any): { w: number; h: number } => {
    const w = size && Number.isFinite(size.width) && size.width > 0 ? size.width : (fixedW ? (width as number) : 0)
    const h = size && Number.isFinite(size.height) && size.height > 0 ? size.height : (fixedH ? (height as number) : 0)
    return { w, h }
  }
  const trace = (p: Path2D, pts: { x: number; y: number }[]) => {
    p.move(pts[0])
    if (pts.length === 2) {
      p.addLine(pts[1])
      return
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const cur = pts[i]
      const next = pts[i + 1]
      p.addQuadCurve({ x: (cur.x + next.x) / 2, y: (cur.y + next.y) / 2 }, cur)
    }
    p.addQuadCurve(pts[pts.length - 1], pts[pts.length - 2])
  }

  return <ZStack alignment="topLeading" frame={sparkFrame}>
    {area ? <PathShape
      frame={sparkFrame}
      fill={{
        gradient: [
          { color: `rgba(${rgb},0.36)`, location: 0 },
          { color: `rgba(${rgb},0.02)`, location: 1 },
        ],
        startPoint: { x: 0.5, y: 0 },
        endPoint: { x: 0.5, y: 1 },
      }}
      draw={(p: Path2D, size: any) => {
        const { w, h } = sizeOf(size)
        const pts = geom(w, h)
        const first = pts[0]
        const last = pts[pts.length - 1]
        p.move({ x: first.x, y: h })
        p.addLine(first)
        if (pts.length === 2) {
          p.addLine(last)
        } else {
          for (let i = 1; i < pts.length - 1; i++) {
            const cur = pts[i]
            const next = pts[i + 1]
            p.addQuadCurve({ x: (cur.x + next.x) / 2, y: (cur.y + next.y) / 2 }, cur)
          }
          p.addQuadCurve(last, pts[pts.length - 2])
        }
        p.addLine({ x: last.x, y: h })
        p.closeSubpath()
      }}
    /> : null}
    {baseline ? <PathShape
      frame={sparkFrame}
      stroke={{
        shapeStyle: { light: "rgba(60,60,67,0.26)", dark: "rgba(235,235,245,0.24)" },
        strokeStyle: { lineWidth: 1, dash: [2, 3] },
      }}
      draw={(p: Path2D, size: any) => {
        const { w, h } = sizeOf(size)
        const pts = geom(w, h)
        p.move({ x: pad, y: pts[0].y })
        p.addLine({ x: w - pad, y: pts[0].y })
      }}
    /> : null}
    <PathShape
      frame={sparkFrame}
      stroke={{ shapeStyle: line, strokeStyle: { lineWidth, lineCap: "round", lineJoin: "round" } }}
      draw={(p: Path2D, size: any) => { const { w, h } = sizeOf(size); trace(p, geom(w, h)) }}
    />
    {dot ? <PathShape
      frame={sparkFrame}
      fill={line}
      stroke={{ shapeStyle: "rgba(255,255,255,0.92)", strokeStyle: { lineWidth: 1.2 } }}
      draw={(p: Path2D, size: any) => {
        const { w, h } = sizeOf(size)
        const pts = geom(w, h)
        const last = pts[pts.length - 1]
        const r = Math.max(1.4, dotSize / 2 - 0.6)
        p.addEllipse({ x: last.x - r, y: last.y - r, width: r * 2, height: r * 2 })
      }}
    /> : null}
  </ZStack>
}

// ---------------------------------------------------------------- 小部件

export function PctPill({ text, tone, font = 10, padX = 6, padY = 2 }: {
  text: string
  tone: Tone
  font?: number
  padX?: number
  padY?: number
}) {
  return <HStack
    spacing={0}
    padding={{ top: padY, bottom: padY, leading: padX, trailing: padX }}
    background={{ style: TONE[tone].pill, shape: "capsule" }}
  >
    <Text font={font} fontWeight="bold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{text}</Text>
  </HStack>
}

export function StatusPill({ model, compact = false }: { model: any; compact?: boolean }) {
  const offline = model.status === "数据暂不可用"
  const cached = model.status === "缓存数据"
  const partial = !offline && !cached && model.rows.some((r: any) => r.stale && r.quote)
  const live = !!model.market.live && !offline && !cached
  const dot = offline ? "#FF453A" : cached || partial ? "#FF9F0A" : live ? "#0A84FF" : "#8E8E93"
  const label = offline ? "离线" : cached ? "缓存" : compact ? model.market.short : model.market.label
  return <HStack
    spacing={3}
    padding={{ top: 2, bottom: 2, leading: 5, trailing: 6 }}
    background={{ style: THEME.soft, shape: "capsule" }}
  >
    <Circle fill={dot} frame={{ width: 5, height: 5 }} />
    <Text font={compact ? 8 : 9} fontWeight="semibold" lineLimit={1} foregroundStyle={live ? "label" : "secondaryLabel"}>{label}</Text>
  </HStack>
}

export function IconButton({ icon, intent, action, size = 22, iconRatio = 0.46, disabled = false }: {
  icon: string
  intent?: any
  action?: any
  size?: number
  iconRatio?: number
  disabled?: boolean
}) {
  const glyph = size * iconRatio
  const inner = <ZStack
    alignment="center"
    frame={{ width: size, height: size }}
    background={{ style: THEME.soft, shape: "circle" }}
    overlay={<Circle stroke={{ shapeStyle: GLASS_RIM, strokeStyle: { lineWidth: 1 } }} />}
  >
    <Image systemName={icon} resizable scaleToFit frame={{ width: glyph, height: glyph }} foregroundStyle="label" />
  </ZStack>
  if (intent) {
    return <Button intent={intent} buttonStyle="plain">{inner}</Button>
  }
  return <Button action={action} buttonStyle="plain" disabled={disabled}>{inner}</Button>
}
