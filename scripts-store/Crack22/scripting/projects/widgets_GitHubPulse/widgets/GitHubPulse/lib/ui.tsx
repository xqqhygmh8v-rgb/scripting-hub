import { t } from "./i18n"
import { Canvas, HStack, Image, Spacer, Text, VStack } from "scripting"
import { columns, fmtNum, weekday } from "./model"
import type { Day } from "./model"

type Dyn = { light: string; dark: string }

// 中性色阶贴近 GitHub 官方视觉（浅色白底 / 深色 #0D1117）。
// 强调色只出现在小面积上：品牌图标、热力图、连续天数、主数字。
export const C: {
  paper: Dyn; text: Dyn; muted: Dyn; faint: Dyn; track: Dyn; sep: Dyn; border: Dyn;
  accent: Dyn; accentDeep: Dyn; tint: Dyn; ink: Dyn; warn: Dyn; flame: Dyn; heat: Dyn[]
} = {
  paper: { light: "#FFFFFF", dark: "#0D1117" },
  text: { light: "#1F2328", dark: "#E6EDF3" },
  muted: { light: "#59636E", dark: "#9198A1" },
  faint: { light: "#6E7781", dark: "#6E7681" },
  track: { light: "#EFF2F5", dark: "#1B2027" },
  sep: { light: "#E4E8EC", dark: "#30363D" },
  border: { light: "#E4E8EC", dark: "#30363D" },
  accent: { light: "#1F883D", dark: "#3FB950" },
  accentDeep: { light: "#1F883D", dark: "#238636" },
  tint: { light: "#E8F5EC", dark: "#12261A" },
  ink: { light: "#FFFFFF", dark: "#FFFFFF" },
  warn: { light: "#BC4C00", dark: "#FFA657" },
  flame: { light: "#BC4C00", dark: "#F0883E" },
  heat: [
    { light: "#EBEDF0", dark: "#1B2027" },
    { light: "#9BE9A8", dark: "#0E4429" },
    { light: "#40C463", dark: "#006D32" },
    { light: "#30A14E", dark: "#26A641" },
    { light: "#216E39", dark: "#39D353" },
  ],
}

// 三套强调色。热力图色阶随强调色一起换，保证整块图色调统一。
const RAMPS = [
  {
    accent: { light: "#1F883D", dark: "#3FB950" },
    accentDeep: { light: "#1F883D", dark: "#238636" },
    tint: { light: "#E8F5EC", dark: "#12261A" },
    heat: [
      { light: "#EBEDF0", dark: "#1B2027" },
      { light: "#9BE9A8", dark: "#0E4429" },
      { light: "#40C463", dark: "#006D32" },
      { light: "#30A14E", dark: "#26A641" },
      { light: "#216E39", dark: "#39D353" },
    ],
  },
  {
    accent: { light: "#0969DA", dark: "#4493F8" },
    accentDeep: { light: "#0969DA", dark: "#1F6FEB" },
    tint: { light: "#E8F1FC", dark: "#122439" },
    heat: [
      { light: "#EBEDF0", dark: "#1B2027" },
      { light: "#B6E3FF", dark: "#0C3A64" },
      { light: "#54AEFF", dark: "#1158A0" },
      { light: "#3A8EE6", dark: "#1F6FEB" },
      { light: "#0969DA", dark: "#4493F8" },
    ],
  },
  {
    accent: { light: "#57606A", dark: "#B1BAC4" },
    accentDeep: { light: "#57606A", dark: "#6E7681" },
    tint: { light: "#EEF1F4", dark: "#1C2128" },
    heat: [
      { light: "#EBEDF0", dark: "#1B2027" },
      { light: "#D0D7DE", dark: "#2D333B" },
      { light: "#AFB8C1", dark: "#4A5259" },
      { light: "#8C959F", dark: "#6E7681" },
      { light: "#57606A", dark: "#9AA4AF" },
    ],
  },
]

/** 热力图基色（半透明叠加用）：绿 / 蓝 / 石墨，与三套强调色一一对应。 */
const RAMP_RGB: number[][] = [[46, 160, 67], [68, 147, 248], [139, 148, 158]]

export const accentNames = ["accentGreen", "accentBlue", "accentGraphite"] as const

export function rampOf(index: number) {
  return (RAMPS[index] || RAMPS[0]).heat
}

export function applyAccent(index: number) {
  const r = RAMPS[index] || RAMPS[0]
  C.accent = r.accent
  C.accentDeep = r.accentDeep
  C.tint = r.tint
  C.heat = r.heat
  const rgb = RAMP_RGB[index] || RAMP_RGB[0]
  HEAT_RGB.r = rgb[0]
  HEAT_RGB.g = rgb[1]
  HEAT_RGB.b = rgb[2]
}

// 组件的 Canvas 里拿不到可靠的外观信息（Device.colorScheme 在组件进程里会误报），
// 所以热力图改用「半透明色阶」：同一组颜色叠在深色底上偏暗、叠在浅色底上偏浅，
// 深浅两种外观都成立，不需要判断当前模式。
const HEAT_RGB = { r: 46, g: 160, b: 67 }
const HEAT_ALPHA = [0, 0.36, 0.56, 0.76, 1]

export function heatFill(lv: number): string {
  const n = Math.max(0, Math.min(4, Math.floor(lv || 0)))
  if (n === 0) return "rgba(139,148,158,0.18)"
  return `rgba(${HEAT_RGB.r},${HEAT_RGB.g},${HEAT_RGB.b},${HEAT_ALPHA[n]})`
}

/** Canvas 里的次要文字（月份 / 星期）：半透明灰，两种外观都读得清。 */
export const LABEL_FILL = "rgba(139,148,158,0.95)"

/** 定宽的一列：内容用 Spacer 顶到左边。
 *  必须这么做——直接给容器定宽时 Scripting 会把内容居中，行首就会参差不齐。 */
export function col(w: number, align: "top" | "center" | "bottom", inner: any) {
  return <HStack spacing={0} alignment={align} frame={{ width: w }}>
    {inner}
    <Spacer minLength={0} />
  </HStack>
}

/** 把一行精确切成若干等宽列（余数分摊到前几列），总宽刚好等于 w。
 *  只要留有空隙，整行就会被居中，出现行首对不齐的问题。 */
export function columnsOf(w: number, n: number, gap: number): number[] {
  const base = Math.floor((w - gap * (n - 1)) / n)
  const extra = w - gap * (n - 1) - base * n
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0))
}

/** 语言小圆点：用 GitHub 官方语言配色，一眼就能认出仓库都是什么语言。 */
const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178C6", JavaScript: "#F1E05A", Python: "#3572A5", Go: "#00ADD8",
  Rust: "#DEA584", C: "#555555", "C++": "#F34B7D", "C#": "#178600", Java: "#B07219",
  PHP: "#4F5D95", Ruby: "#701516", Swift: "#F05138", Kotlin: "#A97BFF", Shell: "#89E051",
  HTML: "#E34C26", CSS: "#563D7C", Vue: "#41B883", Dart: "#00B4AB", "Jupyter Notebook": "#DA5B0B",
  Lua: "#000080", Zig: "#EC915C", SCSS: "#C6538C", Dockerfile: "#384D54", Makefile: "#427819",
  Nix: "#7E7EFF", Perl: "#0298C3", R: "#198CE7", TeX: "#3D6117", MDX: "#FCB32C",
  "Objective-C": "#438EFF", Assembly: "#6E4C13", Haskell: "#5E5086", Elixir: "#6E4A7E",
  Clojure: "#DB5855", Scala: "#C22D40", Svelte: "#FF3E00", Astro: "#FF5A03", CoffeeScript: "#244776",
}

export function langColor(name: string): string {
  return LANG_COLORS[name] || "#8C959F"
}

/** 语言圆点 + 名称。 */
export function LangDot({ name, small = false }: { name: string; small?: boolean }) {
  const s = small ? 5.5 : 6.5
  return <HStack spacing={small ? 3 : 4} alignment="center">
    <HStack frame={{ width: s, height: s }} background={langColor(name)} cornerRadius={s / 2} />
    <Text font={small ? 8.5 : 9.5} lineLimit={1} minScaleFactor={0.75} foregroundStyle={C.muted}>{name}</Text>
  </HStack>
}

// 头像来源：github = 用同步时落盘的头像；icon = 用默认图标。组件只渲染一次，用模块变量传递即可。
let AVATAR_MODE: "github" | "icon" = "github"
export function applyAvatarMode(mode: string) {
  AVATAR_MODE = mode === "icon" ? "icon" : "github"
}

/** 头像：圆形。优先用同步时落盘的 GitHub 头像，没有或用户选了图标就退回图标（不铺底色）。 */
declare const FileManager: any

/** 头像文件放在 App Group 目录里：主应用写、小组件读，两边才看得见。 */
function avatarDir(): string {
  try {
    if (typeof FileManager === "undefined" || !FileManager) return ""
    return (typeof FileManager.appGroupDocumentsDirectory === "string" && FileManager.appGroupDocumentsDirectory)
      || FileManager.documentsDirectory || ""
  } catch (e) {
    return ""
  }
}

export function Avatar({ snap, size = 19 }: { snap: { avatar?: string; avatarUrl?: string; login: string }; size?: number }) {
  if (AVATAR_MODE === "github") {
    const round = { type: "rect", cornerRadius: size / 2 } as any
    // 本机文件最稳；万一没下到，用远程地址让系统缓存兜一次
    if (snap.avatar) {
      const dir = avatarDir()
      const file = snap.avatar.startsWith("/") || !dir ? snap.avatar : `${dir}/${snap.avatar}`
      return <Image filePath={file} resizable scaleToFit frame={{ width: size, height: size }} clipShape={round} />
    }
    if (snap.avatarUrl) {
      return <Image imageUrl={snap.avatarUrl} resizable scaleToFit frame={{ width: size, height: size }} clipShape={round} />
    }
  }
  return <Image
    systemName="chart.line.uptrend.xyaxis"
    resizable
    scaleToFit
    frame={{ width: size * 0.92, height: size * 0.92 }}
    foregroundStyle={C.accent}
  />
}

/** 品牌标记（无头像时用）：只有图标，没有背景色块。 */
export function Brand({ small = false }: { small?: boolean }) {
  const s = small ? 17 : 20
  return <Avatar snap={{ login: "" }} size={s} />
}

/** 一行身份：头像 + @登录名。所有行的左边缘都与它对齐。 */
export function Identity({ snap, small = false }: { snap: { avatar?: string; login: string }; small?: boolean }) {
  return <HStack spacing={small ? 5 : 6} alignment="center">
    <Avatar snap={snap} size={small ? 16 : 19} />
    <Text
      font={small ? 11 : 12.5}
      fontWeight="semibold"
      lineLimit={1}
      minScaleFactor={0.72}
      foregroundStyle={C.text}
    >{`@${snap.login}`}</Text>
  </HStack>
}

/** 主数字：今日提交数。整块组件里最大的一级，用强调色把视线钉在这里。 */
export function Hero({ n, small = false, width }: { n: number; small?: boolean; width?: number }) {
  // 与 Stat 用同一个数值框高度：四个统计项的标签因此严格对齐在同一基线。
  const vh = small ? 30 : 34
  const inner = <VStack spacing={small ? 0.5 : 1} alignment="leading" frame={{ maxWidth: "infinity" }}>
    <Text
      font={small ? 27 : 31}
      fontWeight="bold"
      fontDesign="rounded"
      lineLimit={1}
      minScaleFactor={0.55}
      frame={{ height: vh, maxWidth: "infinity", alignment: "leading" }}
      foregroundStyle={n > 0 ? C.accent : C.muted}
    >{`${n}`}</Text>
    <Text font={small ? 8 : 8.5} lineLimit={1} minScaleFactor={0.7} foregroundStyle={C.faint}>{t("today")}</Text>
  </VStack>
  return width ? col(width, "center", inner) : inner
}

/** 单个统计项：数字比主数字小一档，退到次要位置。 */
export function Stat({ value, label, small = false, width, strong = false }: { value: string; label: string; small?: boolean; width?: number; strong?: boolean }) {
  const inner = <VStack spacing={small ? 0 : 1} alignment="leading">
    <Text
      font={small ? 13.5 : 16}
      fontWeight="semibold"
      fontDesign="rounded"
      lineLimit={1}
      minScaleFactor={0.6}
      frame={{ height: small ? 30 : 34, maxWidth: "infinity", alignment: "leading" }}
      foregroundStyle={strong ? C.text : C.muted}
    >{value}</Text>
    <Text font={small ? 8 : 8.5} lineLimit={1} minScaleFactor={0.7} foregroundStyle={C.faint}>{label}</Text>
  </VStack>
  return width ? col(width, "center", inner) : inner
}

/** 细竖线，用于把统计项分隔成仪表盘式的若干格。 */
export function Sep({ h = 22, w = 1 }: { h?: number; w?: number }) {
  return <HStack frame={{ width: w, height: h }} background={C.sep} cornerRadius={0.5} />
}

/** 细横线，用于分区。现在很少用——改用留白本身分区。 */
export function Rule() {
  return <HStack frame={{ maxWidth: "infinity", height: 1 }} background={C.sep} cornerRadius={0.5} />
}

/** 分组面板：用极浅的底色块把一组信息圈在一起，替代原来的一堆分隔线。 */
// 半透明中性底：深色底上只是轻轻一提，浅色底上是很浅的灰，都不会突然冒出蓝调
const CARD_FILL = "rgba(139,148,158,0.07)"

export function Card(props: { pad?: number; children?: any }, ...kids: any[]) {
  const pad = props.pad ?? 7
  // 子节点两种约定都兜住：React 风格在 props.children，脚本运行时也可能按位置传入。
  const children = props.children ?? (kids.length === 1 ? kids[0] : kids.length ? kids : null)
  return <VStack
    spacing={0}
    alignment="leading"
    padding={pad}
    background={CARD_FILL}
    cornerRadius={10}
    frame={{ maxWidth: "infinity" }}
  >{children}</VStack>
}

/** 连击天数：火焰 + 天数，是所有组件里唯一允许出现的暖色。 */
export function Streak({ n, small = false, unit = true }: { n: number; small?: boolean; unit?: boolean }) {
  const on = n > 0
  return <HStack spacing={small ? 3 : 3.5} alignment="center">
    <Image
      systemName="flame.fill"
      resizable
      scaleToFit
      frame={{ width: small ? 9 : 10.5, height: small ? 9 : 10.5 }}
      foregroundStyle={on ? C.flame : C.faint}
    />
    <Text
      font={small ? 10.5 : 12}
      fontWeight="semibold"
      fontDesign="rounded"
      lineLimit={1}
      minScaleFactor={0.7}
      foregroundStyle={on ? C.text : C.muted}
    >{unit ? `${n}${t("days")}` : `${n}`}</Text>
  </HStack>
}

const MONTH_TAGS: Record<number, string> = { 0: "zh-Hans", 1: "zh-Hans", 2: "zh-Hant", 3: "en", 4: "ja" }

/** 月份短名。Intl 在 iOS 的 JavaScriptCore 里可用；万一不可用就退回数字。 */
export function monthLetters(langIndex: number): string[] {
  const tag = MONTH_TAGS[langIndex] || "en"
  const out: string[] = []
  try {
    for (let m = 0; m < 12; m++) {
      out.push(new Intl.DateTimeFormat(tag, { month: "short" }).format(new Date(2024, m, 1)))
    }
  } catch (e) {
    for (let m = 0; m < 12; m++) out.push(String(m + 1))
  }
  return out
}

function monthGroups(grid: (Day | null)[][]) {
  const out: { key: string; cols: number }[] = []
  grid.forEach(week => {
    const d = week.find(Boolean) as Day | undefined
    if (!d) return
    const key = d.d.slice(0, 7)
    const last = out[out.length - 1]
    if (last && last.key === key) last.cols++
    else out.push({ key, cols: 1 })
  })
  return out
}

/**
 * 贡献热力图。列数与宽度由调用方给定，格子尺寸由宽度精确反推，
 * 因此整块图始终刚好填满 width，不会溢出、也不会被布局居中。
 *
 * 整块图（格子 + 星期标签 + 月份标签）由**一个 Canvas** 画完：
 * 370 个格子若各自成为一个视图，会超出 SwiftUI 单次渲染的视图上限 ——
 * 小号（196 格）能显示、中号和大号会整块空白。Canvas 只占 1 个视图，
 * 格数再多也只是绘制指令。标签与格子共享同一坐标系，天然对齐。
 *
 * mode: plain 只有格子 / weekday 带星期标签 / full 再带月份标签（GitHub 原生观感）。
 */
export function Heat({ days, cols, width, gap = 1.3, radius = 1.3, mode = "plain", langIndex = 3 }: {
  days: Day[]; cols: number; width: number; gap?: number; radius?: number;
  mode?: "plain" | "weekday" | "full"; langIndex?: number
}) {
  const n = Math.max(1, Math.floor(cols))
  const grid = columns(days, n)
  if (!grid.length) return <HStack frame={{ maxWidth: "infinity", height: 16 }} background={C.track} cornerRadius={3} />

  const gauge = mode !== "plain"
  const months = mode === "full"
  const gutter = gauge ? 14 : 0
  const gridW = Math.max(20, width - gutter)
  const cell = Math.max(1.5, Math.floor(((gridW - gap * Math.max(0, n - 1)) / n) * 10) / 10)
  const gridH = cell * 7 + gap * 6
  const monthH = months ? 10 : 0
  const pad = months ? 3.5 : 0
  const height = monthH + pad + gridH

  const letters = monthLetters(langIndex)
  const groups = monthGroups(grid)
  const marks = ["", t("mon"), "", t("wed"), "", t("fri"), ""]
  const radius2 = radius > 0.6 && cell >= 3 ? Math.min(radius, cell / 2) : 0

  const draw = (ctx: any) => {
    // 绘制里任何异常都不该让整个组件空白，所以整块兜住。
    try {
      drawImpl(ctx)
    } catch (e) { /* 忽略：宁可不画热力图，也不要整块空白 */ }
  }

  const drawImpl = (ctx: any) => {
    const top = monthH + pad

    if (months) {
      ctx.font = 7.5
      ctx.fillStyle = LABEL_FILL
      ctx.textBaseline = "top"
      ctx.textAlign = "left"
      let at = 0
      for (const g of groups) {
        if (g.cols >= 3) ctx.fillText(letters[Number(g.key.slice(5, 7)) - 1], gutter + at * (cell + gap), 0)
        at += g.cols
      }
    }

    if (gauge) {
      ctx.font = 7
      ctx.fillStyle = LABEL_FILL
      ctx.textBaseline = "top"
      ctx.textAlign = "right"
      marks.forEach((m, j) => {
        if (m) ctx.fillText(m, gutter - 3, top + j * (cell + gap))
      })
    }

    for (let i = 0; i < grid.length; i++) {
      const week = grid[i]
      for (let j = 0; j < week.length; j++) {
        const d = week[j]
        ctx.fillStyle = heatFill(d ? (d.lv ?? 0) : 0)
        const x = gutter + i * (cell + gap), y = top + j * (cell + gap)
        if (!radius2 || typeof ctx.arcTo !== "function") { ctx.fillRect(x, y, cell, cell); continue }
        const r = radius2
        ctx.beginPath()
        ctx.moveTo(x + r, y)
        ctx.arcTo(x + cell, y, x + cell, y + cell, r)
        ctx.arcTo(x + cell, y + cell, x, y + cell, r)
        ctx.arcTo(x, y + cell, x, y, r)
        ctx.arcTo(x, y, x + cell, y, r)
        ctx.closePath()
        ctx.fill()
      }
    }
  }

  // opaque 默认是 true：组件里会铺一层不透明的黑底，浅色外观下就是一整块黑板。
  // 必须显式关掉，让格子和标签直接叠在组件背景上。
  return <HStack spacing={0} alignment="top" frame={{ maxWidth: "infinity" }}>
    <Canvas frame={{ width, height }} draw={draw} opaque={false} />
  </HStack>
}

export function Legend({ small = false }: { small?: boolean }) {
  return <HStack spacing={small ? 2.5 : 3} alignment="center">
    <Text font={small ? 8 : 8.5} lineLimit={1} foregroundStyle={C.faint}>{t("less")}</Text>
    {[0, 1, 2, 3, 4].map(i => (
      <HStack key={i} frame={{ width: small ? 5.5 : 6.5, height: small ? 5.5 : 6.5 }} background={heatFill(i)} cornerRadius={1.2} />
    ))}
    <Text font={small ? 8 : 8.5} lineLimit={1} foregroundStyle={C.faint}>{t("more")}</Text>
  </HStack>
}

/** 把一行的总宽按权重精确切开（余数分摊），保证求和刚好等于 w。 */
export function splitWidths(w: number, weights: number[], gap: number): number[] {
  const avail = w - gap * (weights.length - 1)
  const sum = weights.reduce((a, b) => a + b, 0)
  const out = weights.map(x => Math.floor(avail * x / sum))
  let rest = avail - out.reduce((a, b) => a + b, 0)
  let i = 0
  while (rest > 0) { out[i % out.length]++; rest--; i++ }
  return out
}

/** 仓库一行：仓库名 | 语言圆点 | 星标数。三列定宽，多行之间严格对齐。 */
export function RepoRow({ name, lang, stars, width, small = false }: { name: string; lang?: string; stars: number; width: number; small?: boolean }) {
  const gap = 6
  const [wName, wLang, wStar] = splitWidths(width, [58, 24, 18], gap)
  const nameCol = col(wName, "center", <Text
    font={small ? 9.5 : 10.5}
    fontWeight="semibold"
    lineLimit={1}
    minScaleFactor={0.7}
    foregroundStyle={C.text}
  >{name}</Text>)
  const langCol = <HStack spacing={0} frame={{ width: wLang }} alignment="center">
    {lang ? <LangDot name={lang} small={small} /> : null}
    <Spacer minLength={0} />
  </HStack>
  const starCol = <HStack spacing={0} frame={{ width: wStar }} alignment="center">
    <Spacer minLength={0} />
    <HStack spacing={3} alignment="center">
      <Image systemName="star.fill" resizable scaleToFit frame={{ width: small ? 7 : 8, height: small ? 7 : 8 }} foregroundStyle={C.faint} />
      <Text font={small ? 8.5 : 9.5} fontDesign="rounded" lineLimit={1} foregroundStyle={C.muted}>{fmtNum(stars)}</Text>
    </HStack>
  </HStack>
  return <HStack spacing={gap} alignment="center" frame={{ maxWidth: "infinity", alignment: "leading" }}>
    {nameCol}
    {langCol}
    {starCol}
  </HStack>
}

/** 「少 ▫▫▫▫▫ 多」之外的一行脚注：同步时间 + 一句状态。 */
export function Foot({ time, note }: { time: string; note?: string }) {
  return <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
    <Image systemName="arrow.clockwise" resizable scaleToFit frame={{ width: 8, height: 8 }} foregroundStyle={C.faint} />
    <Text font={9} lineLimit={1} foregroundStyle={C.faint}>{time}</Text>
    {note ? <Text font={9} lineLimit={1} minScaleFactor={0.8} foregroundStyle={C.faint}>{`· ${note}`}</Text> : null}
    <Spacer minLength={0} />
  </HStack>
}

/**
 * 统计条：今日（主数字）+ 三项次要指标，用细竖线分成四格。
 * 四格宽度按权重精确切分——加上 6 个间距与 3 条竖线刚好等于 width，
 * 这一行既不会溢出、也不会留空隙，因此行首行尾在任何布局策略下都对齐。
 */
export function StatRow({ snap, width = 330, small = false }: {
  snap: { today: number; total: number; best: number; stars: number }; width?: number; small?: boolean
}) {
  const gap = small ? 7 : 10
  const sep = 1
  const inner = Math.max(60, width - gap * 6 - sep * 3)
  const w = splitWidths(inner, [30, 24, 23, 23], 0)
  const sepH = small ? 18 : 24
  return <HStack spacing={gap} alignment="bottom" frame={{ maxWidth: "infinity" }}>
    <Hero n={snap.today} small={small} width={w[0]} />
    <Sep h={sepH} />
    <Stat value={fmtNum(snap.total)} label={t("contribShort")} small={small} width={w[1]} />
    <Sep h={sepH} />
    <Stat value={`${snap.best}`} label={t("best")} small={small} width={w[2]} />
    <Sep h={sepH} />
    <Stat value={fmtNum(snap.stars)} label={t("stars")} small={small} width={w[3]} />
  </HStack>
}
