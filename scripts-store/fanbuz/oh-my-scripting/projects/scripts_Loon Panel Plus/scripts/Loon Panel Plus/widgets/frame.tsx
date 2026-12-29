import { Button, Image, Link, Rectangle, Script, Spacer, Text, VStack, ZStack } from "scripting"
import { Activity, activeGroups } from "../activity"
import { readBackdrop } from "../backdrop"
import { ActionNote, activeGroup, Group, LoonData, modeLabel, NodeResult, shownGroups } from "../loon"
import { PlansOverview, PlanView } from "../plans"
import { cleanNodeName, Family, fmtTime, Prefs } from "../settings"
import { Paint, Palette } from "../theme"

export type WidgetCtx = {
  palette: Palette
  family: Family
  size: { width: number; height: number }
  /** Between the margins. */
  innerHeight: number
  /** Shown as a preview in the app, where nothing can be tapped. */
  inApp: boolean
  loon: LoonData | null
  loonErr: string
  /** Only for the kinds that ask for it. */
  activity: Activity | null
  plans: PlanView[]
  overview: PlansOverview
  prefs: Prefs
  note: ActionNote | null
}

export type WidgetView = (props: { ctx: WidgetCtx }) => any

export type Page = "home" | "activity" | "policies" | "usage" | "connection"

export const linkTo = (page: Page, group?: string) => Script.createRunURLScheme(Script.name, group ? { page, group } : { page })

export const MARGIN = 16

export const FILL = { maxWidth: "infinity", maxHeight: "infinity" } as const

/** A dial with text beside it fills a medium widget and heads a large one. */
export const clusterHeight = ({ family, innerHeight }: WidgetCtx) => (family === "systemLarge" ? 126 : innerHeight)

/** Buttons in widgets only work with a live connection. */
export const isLive = ({ inApp, loon }: WidgetCtx) => Boolean(!inApp && loon && !loon.stale && !loon.demo)

export function Tap({ ctx, intent, children }: { ctx: WidgetCtx; intent?: any; children?: any }) {
  if (ctx.inApp || !intent) return children
  return (
    <Button intent={intent} buttonStyle="plain">
      {children}
    </Button>
  )
}

export function OpenLink({ ctx, url, children }: { ctx: WidgetCtx; url: string; children?: any }) {
  return ctx.inApp ? children : <Link url={url}>{children}</Link>
}

function Photo({ path, blur, dim, size }: NonNullable<Palette["photo"]> & { size: WidgetCtx["size"] }) {
  const image = readBackdrop(path, size, blur)
  if (!image) return null
  return (
    <ZStack frame={size} clipped accessibilityHidden>
      <Image image={image} resizable scaleToFill frame={size} widgetAccentedRenderingMode="fullColor" />
      <Rectangle fill={`rgba(0, 0, 0, ${dim})`} />
    </ZStack>
  )
}

/** `isBleed` is for content that reaches the edges and sets its own margins. */
export function Canvas({ ctx, page, isBleed, children }: { ctx: WidgetCtx; page: Page; isBleed?: boolean; children?: any }) {
  const { background, photo } = ctx.palette
  const content = (
    <VStack spacing={0} padding={isBleed ? 0 : MARGIN} frame={FILL}>
      {children}
    </VStack>
  )
  const layers = photo ? <ZStack frame={FILL}><Photo {...photo} size={ctx.size} />{content}</ZStack> : content
  if (ctx.inApp) {
    return (
      <VStack frame={FILL} background={background ?? undefined} clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}>
        {layers}
      </VStack>
    )
  }
  return (
    <VStack frame={FILL} widgetBackground={background ?? undefined} widgetURL={linkTo(page)}>
      {layers}
    </VStack>
  )
}

/** A label above its value. */
export function Readout({ ctx, label, value, font = "headline", color }: { ctx: WidgetCtx; label: string; value: string; font?: "headline" | "title2" | "title"; color?: Paint }) {
  const { palette } = ctx
  return (
    <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }} accessibilityElement="combine">
      <Text font="caption" foregroundStyle={palette.secondary} lineLimit={1} minScaleFactor={0.8}>
        {label}
      </Text>
      <Text font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color ?? palette.primary} lineLimit={1} minScaleFactor={0.6}>
        {value}
      </Text>
    </VStack>
  )
}

export function Notice({ ctx, page, icon, title, message }: { ctx: WidgetCtx; page: Page; icon: string; title: string; message: string }) {
  const { palette } = ctx
  return (
    <Canvas ctx={ctx} page={page}>
      <VStack alignment="leading" spacing={2} frame={{ ...FILL, alignment: "leading" }}>
        <Image systemName={icon} font="title2" foregroundStyle={palette.secondary} accessibilityHidden />
        <Spacer />
        <Text font="headline" foregroundStyle={palette.primary} lineLimit={2}>
          {title}
        </Text>
        <Text font="caption" foregroundStyle={palette.secondary} lineLimit={2}>
          {message}
        </Text>
      </VStack>
    </Canvas>
  )
}

export const NotConnected = ({ ctx }: { ctx: WidgetCtx }) => <Notice ctx={ctx} page="connection" icon="bolt.slash" title="未连接 Loon" message={ctx.loonErr || "轻点以设置连接"} />
export const NoPlans = ({ ctx }: { ctx: WidgetCtx }) => <Notice ctx={ctx} page="usage" icon="fuelpump" title="没有订阅" message="轻点以添加订阅" />

export type Route = { group: string; node: string; result?: NodeResult; isDirect: boolean }

export function currentRoute({ loon, prefs }: { loon: LoonData | null; prefs: Prefs }): Route | undefined {
  if (!loon) return undefined
  if (loon.mode === 0) return { group: "", node: modeLabel(0), isDirect: true }
  const group = activeGroup(loon, prefs)
  if (!group) return undefined
  if (group.leaf === "DIRECT") return { group: group.name, node: "DIRECT", isDirect: true }
  return { group: group.name, node: group.leaf, result: group.gone ? undefined : loon.nodes[group.leaf], isDirect: false }
}

export const nodeName = (name: string) => (name === "DIRECT" ? "直连" : cleanNodeName(name))

/** Favorites first. There are usually too many groups to show, so the ones in use lately fill the rest. The main one is left out, as its node is shown on its own. */
export function groupsInUse({ loon, prefs, activity }: WidgetCtx, count: number): Group[] {
  if (!loon) return []
  const main = activeGroup(loon, prefs)?.name
  const others = [
    ...activeGroups(
      activity?.hits ?? [],
      loon.groups.map((group) => group.name),
    ),
    ...shownGroups(loon, prefs).map((group) => group.name),
  ]
  const names = prefs.fillGroups ? [...prefs.groups, ...others.filter((name) => name !== main)] : prefs.groups
  return [...new Set(names)].flatMap((name) => loon.groups.find((group) => group.name === name && group.leaf !== "—") ?? []).slice(0, count)
}

/** What just happened, or how old the data is, or else what `usual` says. */
export function statusLine({ loon, note }: WidgetCtx, usual: string): string {
  if (note) return note.text
  if (loon?.stale) return `${fmtTime(loon.t)} 的数据`
  return usual
}

export const statusPaint = ({ note, palette }: WidgetCtx) => (note && !note.ok ? palette.warning : palette.secondary)

export const routeCaption = (route: Route, loon: LoonData) => (route.group ? `${route.group} · ${modeLabel(loon.mode)}` : route.isDirect ? "不经过代理" : modeLabel(loon.mode))
