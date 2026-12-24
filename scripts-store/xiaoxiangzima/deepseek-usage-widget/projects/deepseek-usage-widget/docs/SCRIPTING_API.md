# Scripting SDK 速查（给 AI 用的真实签名）

> 源自 Scripting 应用内真实类型声明（scripting_reference），不要凭 SwiftUI / React 记忆猜。
> 更完整文档：本机「Scripting Documentation」脚本项目（views/ view_modifiers/ widget/ 等目录，zh.md）。

## 0. 验证命令（写完必跑）

- 类型检查：`get_typescript_diagnostics`（script_name = 项目名）→ 必须 0 错误。
- 页面运行：`scripting-ts project "<脚本名>"`。
- 小组件预览+截图：`scripting-ts widget "<脚本名>" --family systemMedium --screenshot`。
- 改完小组件后桌面生效：`Widget.reloadAll()`（或桌面删掉重加 / 点组件刷新按钮）。

## 1. 常用组件与 props

所有组件的通用视图属性（来自 CommonViewProps 的各 mixin）：
`padding`、`frame`、`background`、`foregroundStyle`、`border`、`ignoresSafeArea`、`safeAreaPadding`、
`clipped`、`clipShape`、`overlay`、`opacity`、`shadow`、`disabled`、`onTapGesture`、`widgetBackground`、`widgetURL`、`widgetAccentable` 等。
`navigationTitle`、`toolbar`、`listStyle`、`navigationBarTitleDisplayMode` 用于 List/NavigationStack 等。

### VStack / HStack / ZStack
```ts
type VStackProps = {
  alignment?: "leading" | "center" | "trailing" | ...;  // VStack 用 HorizontalAlignment，HStack 用 VerticalAlignment
  spacing?: number;
  children?: ...;
}
```
（HStack 用 `alignment?: VerticalAlignment`，ZStack 用 `alignment?: Alignment`）

### Text
```ts
const Text: FunctionComponent<TextProps & TextViewProps & ...>
// 简写：<Text>字符串</Text>
// TextViewProps 常用：
font?: number | Font | { name: string; size: number }
bold?: boolean; italic?: boolean;
fontWeight?: FontWeight; fontDesign?: FontDesign;
monospacedDigit?: boolean; monospaced?: boolean;
lineLimit?: number | { min?: number; max: number; reservesSpace?: boolean };
minScaleFactor?: number;              // 0~1，允许缩小的最小比例
multilineTextAlignment?: TextAlignment;
foregroundStyle?: ShapeStyle | DynamicShapeStyle | { primary; secondary; tertiary? };
```

### Button
```ts
type ButtonProps = (
  { title: string; systemImage?: string; children?: never }
  | { children: VirtualNode; title?: never; systemImage?: never }
) & { role?: ButtonRole } & (
  { action: () => void }
  | { intent: AppIntent<any, AppIntentProtocol> }   // 仅 Widget / LiveActivity
  | { shortcutIndex: number }                        // iOS 27+ widget
)
// 另有 buttonStyle?: "plain" | "bordered" | "borderedProminent" | ...，以及 padding/frame 等通用属性
```

### Image
```ts
<Image image={uiImage} | systemName="arrow.clockwise" | filePath="..." | imageUrl="https://..."
       resizable scaleToFit scaleToFill recordingMode="original" ... />
// ImageViewProps: scaleToFit?, scaleToFill?, aspectRatio?, imageScale?
// 通用：frame, foregroundStyle, interpolation, clipShape, ...
```

### LabeledContent（易错）
```ts
type LabeledContentProps =
  | { title: string }        // 字符串标签
  | { label: VirtualNode }   // 自定义视图标签，如 <Text>…</Text>
  & (
    | { value: string }      // 字符串值简写
    | { children: VirtualNode }
  )
// ✅ <LabeledContent title="可用总余额" value="¥12.34" />
// ❌ <LabeledContent label="可用总余额" value="..." />  ← label 不接受字符串，会白屏
```

### Section
```ts
type SectionProps = { children?: ... } & (
  | { header?: VirtualNode; footer?: VirtualNode; title?: never }
  | { title?: string; header?: never; footer?: never }
) & ({ isExpanded?: boolean; onChanged?: (v: boolean) => void } | { isExpanded?: Observable<boolean> })
// header/footer 是视图：<Section header={<Text>标题</Text>} footer={<Text>说明</Text>}>
```

### List / NavigationStack / 页面结构
```tsx
const dismiss = Navigation.useDismiss()
<NavigationStack>
  <List
    navigationTitle="标题"
    navigationBarTitleDisplayMode="inline"
    listStyle="insetGroup"
    toolbar={{ cancellationAction: <Button title="关闭" action={dismiss} /> }}
  >
    <Section title="...">...</Section>
  </List>
</NavigationStack>

await Navigation.present({ element: <Page /> })   // 或 Navigation.present(<Page />)
Script.exit()                                      // 页面关闭后调用
```

### Link / Toggle / SecureField / TextField
- `<Link url={url} buttonStyle="plain">{children}</Link>`
- `<Toggle title="xxx" value={bool} onChanged={v => ...} />`
- `<SecureField title="xxx" value={s} onChanged={setS} textInputAutocapitalization="never" autocorrectionDisabled />`
- `<TextField title="xxx" value={s} onChanged={setS} />`

### Widget（小组件环境）
```ts
Widget.present(<WidgetView />, { policy: "after", date: new Date(...) })
Widget.reloadAll()
Widget.family            // "systemSmall" | "systemMedium" | "systemLarge" | "accessoryCircular" | ...
Widget.displaySize       // { width, height }
Widget.isTransparentMode / isBlurMode / isTransparentBackground  // boolean
```

## 2. 修饰符结构

### frame（FrameSizeProps）
```ts
frame={{ width: 100, height: 40, alignment: "center" }}
frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}  // alignment 必需？不必需
```

### padding（PaddingAndBorderProps）
```ts
padding={11}
padding={{ horizontal: 10, vertical: 6 }}
padding={{ leading: 8, trailing: 8, top: 4, bottom: 4 }}
```

### background / widgetBackground（ForeAndBackgroundProps）
```ts
type BackgroundValue =
  | ShapeStyle | DynamicShapeStyle                     // 颜色字符串 / {light,dark} / 渐变对象
  | { style: ShapeStyle | DynamicShapeStyle; shape: Shape }   // 带形状
  | VirtualNode                                        // 如 <RoundedRectangle cornerRadius={12} fill="..." />
  | { content: VirtualNode; alignment: Alignment }

background="rgba(0,0,0,0.05)"
background={{ style: fill, shape: "capsule" }}                  // ✅ 字符串简写
background={{ style: fill, shape: { type: "capsule", style: "circular" } }}  // ✅ 对象必须带 style
background={{ style: fill, shape: { type: "rect", cornerRadius: 12, style: "continuous" } }}
background={<RoundedRectangle cornerRadius={12} fill={CARD} />}
background={{ content: <Rectangle fill="..." ignoresSafeArea />, alignment: "center" }}
```
`widgetBackground` 接受与 `background` 相同但**不含 VirtualNode** 的值：`ShapeStyle | DynamicShapeStyle | { style, shape }`。
（`widgetBackground` 在透明/模糊/模拟透明/accents 模式自动不绘制。）

### Shape（形状）
```ts
type Shape = "rect" | "circle" | "capsule" | "ellipse" | "buttonBorder" | "containerRelative"
  | { type: "capsule"; style: "circular" | "continuous" }
  | { type: "rect"; cornerRadius: number; style?: "circular" | "continuous" }
  | { type: "rect"; cornerSize: ... } | { type: "rect"; cornerRadii: ... } | PathShape
```

### 颜色 / ShapeStyle
- 颜色字符串：`"#4D6BFE"`、`"rgba(255,255,255,0.9)"`、`"systemBlue"`、`"label"`、`"secondaryLabel"`。
- 动态色：`{ light: "#FFFFFF", dark: "#000000" }`（DynamicShapeStyle）。
- 渐变（ShapeStyle）：
```ts
const GRAD: ShapeStyle = {
  gradient: [{ color: "#EAF4FF", location: 0 }, { color: "#F9FCFF", location: 1 }],
  startPoint: { x: 0, y: 0 },
  endPoint: { x: 1, y: 1 },
}
```
- 类型引用：`import type { Color, Shape, ShapeStyle, DynamicShapeStyle, VirtualNode, CommonViewProps } from "scripting"`。
- 颜色常量要标 `Color` 类型（`const BRAND: Color = "#4D6BFE"`），否则被推断成 string 传给 `foregroundStyle` 会报错。

### ignoresSafeArea
```ts
ignoresSafeArea  // 或 ignoresSafeArea={{ edges: "all", regions: ... }}
```
常用于 `background={<Rectangle fill="..." ignoresSafeArea />}` 让背景铺满页面/容器。

## 3. 小组件铁律

1. 根视图用**无 padding** 的 `ZStack` 承载 `widgetBackground`，padding 放内层：
```tsx
<ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={bg}>
  <VStack spacing={6} padding={11} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
    {children}
  </VStack>
</ZStack>
```
2. **自定义组件的 prop 名不要叫 `padding` / `frame` / `toolbar`**——Scripting 会把同名 prop 当视图修饰符再套一次到组件根上，导致背景被内缩（角变样/铺不满）。用 `pad` 之类。
3. 透明/模糊小组件模式：外层保持透明，内层垫半透明磨砂圆角卡。
4. 小组件组件 children 类型：`VirtualNode | Array<VirtualNode | null | undefined> | null`（别用 ReadonlyArray）。

## 4. 其他已知坑

- 视图类 prop（`header`/`footer`/`toolbar`/子节点）只接受 VirtualNode，字符串要用 `<Text>` 包。
- 渲染期访问全局（`fetch`/`UIImage`/`Widget`/`Storage`/`Keychain`）用 `(globalThis as any).xxx` + 判空 + try/catch。
- hooks 只能在组件函数顶层。
- `Section` 的 `header`/`footer` + `title` 是互斥的合并类型，别混用。
- 应用内预览小组件时用 `background` 代替 `widgetBackground`（`widgetBackground` 只在 WidgetKit 环境生效）。
