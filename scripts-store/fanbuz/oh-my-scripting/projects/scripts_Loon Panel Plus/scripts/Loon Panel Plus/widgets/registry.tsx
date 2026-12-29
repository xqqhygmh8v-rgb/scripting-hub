import { Widget } from "scripting"
import { Activity } from "../activity"
import { ActionNote, LoonData } from "../loon"
import { aggregatePlans, PlanView } from "../plans"
import { DEFAULT_WIDGETS, Family, getWidgetDefaults, Look, Prefs, WIDGET_SIZE } from "../settings"
import { paletteOf } from "../theme"
import { DeckLarge, DeckMedium, DeckSmall, Rules } from "./deck"
import { MARGIN, WidgetView } from "./frame"
import { RouteLock, TrafficLock, UsageLock } from "./lock"
import { OverviewLarge, OverviewMedium, OverviewSmall } from "./overview"
import { Nodes, Policies } from "./policies"
import { ModeSmall, RouteLarge, RouteMedium, RouteSmall, TrafficMedium, TrafficSmall } from "./route"
import { PlansMedium, TodaySmall, UsageLarge, UsageMedium, UsageSmall } from "./usage"

export type WidgetKind = {
  id: string
  name: string
  about: string
  needsLoon: boolean
  needsActivity?: boolean
  views: Partial<Record<Family, WidgetView>>
  /** Names from before the redesign, so that widgets already on the Home Screen keep working. */
  formerly: string[]
}

export const KINDS: WidgetKind[] = [
  {
    id: "overview",
    name: "总览",
    about: "延迟和流量，颜色表示线路好坏。轻点延迟重新测速，轻点策略组切换节点。",
    needsLoon: true,
    needsActivity: true,
    views: { systemSmall: OverviewSmall, systemMedium: OverviewMedium, systemLarge: OverviewLarge },
    formerly: [],
  },
  {
    id: "route",
    name: "线路",
    about: "当前节点和延迟。轻点表盘重新测速。",
    needsLoon: true,
    views: { systemSmall: RouteSmall, systemMedium: RouteMedium, systemLarge: RouteLarge, accessoryCircular: RouteLock, accessoryRectangular: RouteLock, accessoryInline: RouteLock },
    formerly: ["telemetry", "引擎四宫格", "pulse", "线路脉搏", "lock_latency", "锁屏延迟", "overview", "lines"],
  },
  {
    id: "deck",
    name: "座舱",
    about: "线路、余量、流量和最近命中的规则，都在一块面板上。",
    needsLoon: true,
    needsActivity: true,
    views: { systemSmall: DeckSmall, systemMedium: DeckMedium, systemLarge: DeckLarge },
    formerly: ["cockpit", "驾驶舱", "command", "全景中枢"],
  },
  {
    id: "rules",
    name: "规则",
    about: "最近的请求命中了哪条规则，走了哪个节点。",
    needsLoon: true,
    needsActivity: true,
    views: { systemSmall: Rules, systemMedium: Rules, systemLarge: Rules },
    formerly: [],
  },
  {
    id: "policies",
    name: "策略组",
    about: "常用策略组。轻点一组，直接在桌面切换节点。",
    needsLoon: true,
    views: { systemMedium: Policies, systemLarge: Policies },
    formerly: ["routes", "策略矩阵", "matrix", "快速切组", "lines"],
  },
  {
    id: "nodes",
    name: "节点",
    about: "测过的节点，由快到慢。轻点即可切换。",
    needsLoon: true,
    views: { systemMedium: Nodes, systemLarge: Nodes },
    formerly: ["ranks", "延迟排行"],
  },
  {
    id: "mode",
    name: "模式",
    about: "在直连、分流和全局代理之间切换。",
    needsLoon: true,
    views: { systemSmall: ModeSmall },
    formerly: ["modes", "模式快切"],
  },
  {
    id: "traffic",
    name: "流量",
    about: "Loon 的下载、上传和内存。",
    needsLoon: true,
    views: { systemSmall: TrafficSmall, systemMedium: TrafficMedium, accessoryCircular: TrafficLock, accessoryRectangular: TrafficLock, accessoryInline: TrafficLock },
    formerly: ["流量引擎", "lock_traffic", "锁屏引擎"],
  },
  {
    id: "usage",
    name: "余量",
    about: "首选订阅还剩多少，够不够用到重置。",
    needsLoon: false,
    views: { systemSmall: UsageSmall, systemMedium: UsageMedium, systemLarge: UsageLarge, accessoryCircular: UsageLock, accessoryRectangular: UsageLock, accessoryInline: UsageLock },
    formerly: ["ring", "用量环", "countdown", "周期倒计时", "trend", "用量趋势", "calendar", "月度热力", "lock_quota", "锁屏综合", "plan", "multi", "多订阅对比"],
  },
  {
    id: "plans",
    name: "订阅",
    about: "并排比较最多三个订阅。",
    needsLoon: false,
    views: { systemMedium: PlansMedium },
    formerly: ["multi", "多订阅对比"],
  },
  {
    id: "today",
    name: "今天",
    about: "今天用了多少，集中在哪几个小时。",
    needsLoon: false,
    views: { systemSmall: TodaySmall },
    formerly: ["今日流速"],
  },
]

export const kindsFor = (family: Family) => KINDS.filter((kind) => kind.views[family])

function findKind(name: string | undefined, family: Family): WidgetKind | undefined {
  // Parameters used to start with the size, such as "中·驾驶舱".
  const key = (name ?? "").trim().replace(/^(锁屏圆|锁屏条|锁屏行|小|中|大)\s*[·.:：-]\s*/, "").toLowerCase()
  if (!key) return undefined
  const kinds = kindsFor(family)
  // The oldest names were shared. Policy groups took "lines" where they have a widget, so later kinds go first.
  return kinds.find((kind) => kind.id === key || kind.name === key) ?? kinds.reverse().find((kind) => kind.formerly.includes(key))
}

/** The kind named in the widget's parameter, or else the default for its size. */
export function resolveKind(parameter: string | undefined, family: Family): WidgetKind {
  return findKind(parameter, family) ?? findKind(getWidgetDefaults()[family], family) ?? findKind(DEFAULT_WIDGETS[family], family)!
}

type RenderOptions = {
  inApp: boolean
  loon: LoonData | null
  loonErr: string
  activity: Activity | null
  plans: PlanView[]
  look: Look
  prefs: Prefs
  note: ActionNote | null
}

export function renderWidget(kind: WidgetKind, family: Family, { look, ...options }: RenderOptions) {
  const isClear = !options.inApp && Boolean(Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground)
  const size = (!options.inApp && Widget.displaySize) || WIDGET_SIZE[family]
  const View = kind.views[family]!
  return <View ctx={{ ...options, family, size, innerHeight: size.height - MARGIN * 2, palette: paletteOf(look, isClear), overview: aggregatePlans(options.plans) }} />
}
