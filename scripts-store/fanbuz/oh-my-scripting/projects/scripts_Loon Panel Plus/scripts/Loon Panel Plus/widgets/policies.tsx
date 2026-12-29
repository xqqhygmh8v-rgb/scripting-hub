import { HStack, Image, Rectangle, RoundedRectangle, Spacer, Text, VStack } from "scripting"
import { SwitchRouteIntent, WidgetNavIntent } from "../app_intents"
import { activeGroup, getPickerPage, getWidgetFocus, Group, LoonData, pathToNode, rankedNodes, shownGroups } from "../loon"
import { chunk } from "../settings"
import { latencyPaint } from "../theme"
import { latencyText, Meter, onScale } from "../kit"
import { Canvas, FILL, isLive, linkTo, nodeName, NotConnected, Notice, OpenLink, Tap, WidgetCtx } from "./frame"

const pad = <T,>(row: T[], columns: number): (T | null)[] => [...row, ...Array(columns - row.length).fill(null)]

/** Groups that can be switched open their members in the widget, the others open the app. */
function OpenGroup({ ctx, loon, group, children }: { ctx: WidgetCtx; loon: LoonData; group: Group; children?: any }) {
  if (isLive(ctx) && loon.canSelect && group.selectable && group.subs.length) {
    return (
      <Tap ctx={ctx} intent={WidgetNavIntent({ op: "open", group: group.name, size: ctx.family })}>
        {children}
      </Tap>
    )
  }
  return (
    <OpenLink ctx={ctx} url={linkTo("policies", group.name)}>
      {children}
    </OpenLink>
  )
}

function GroupCell({ ctx, loon, group, isWide }: { ctx: WidgetCtx; loon: LoonData; group: Group; isWide?: boolean }) {
  const { palette } = ctx
  const result = group.gone ? undefined : loon.nodes[group.leaf]
  const latency = result ? (
    <Text
      font={isWide ? "subheadline" : "caption"}
      monospacedDigit
      foregroundStyle={latencyPaint(result, { ...palette, primary: palette.secondary })}
      lineLimit={1}
      layoutPriority={1}
    >
      {isWide ? latencyText(result) : result.ok ? String(result.ms) : "超时"}
    </Text>
  ) : null
  const cell = (
    <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect" accessibilityElement="combine">
      <HStack spacing={4}>
        <Text font="caption" foregroundStyle={palette.secondary} lineLimit={1}>
          {group.name}
        </Text>
        <Spacer minLength={0} />
        {isWide ? null : latency}
      </HStack>
      <HStack spacing={8}>
        <Text font={isWide ? "headline" : "subheadline"} fontWeight="semibold" foregroundStyle={group.gone ? palette.warning : palette.primary} lineLimit={1} minScaleFactor={0.8}>
          {group.gone ? "节点已失效" : nodeName(group.leaf)}
        </Text>
        <Spacer minLength={0} />
        {isWide ? latency : null}
      </HStack>
    </VStack>
  )
  return (
    <OpenGroup ctx={ctx} loon={loon} group={group}>
      {cell}
    </OpenGroup>
  )
}

export function GroupGrid({ ctx, loon, rows, columns = 2, groups = shownGroups(loon, ctx.prefs), spacing = 20 }: { ctx: WidgetCtx; loon: LoonData; rows: number; columns?: number; groups?: Group[]; spacing?: number }) {
  const shown = groups.slice(0, rows * columns)
  return (
    <VStack spacing={10} frame={{ maxWidth: "infinity" }} fixedSize={{ horizontal: false, vertical: true }}>
      {chunk(shown, columns).map((row) => (
        <HStack key={row[0].name} spacing={spacing}>
          {pad(row, columns).map((group, index) =>
            group ? <GroupCell key={group.name} ctx={ctx} loon={loon} group={group} /> : <VStack key={`empty-${index}`} frame={{ maxWidth: "infinity" }} />,
          )}
        </HStack>
      ))}
    </VStack>
  )
}

export function Policies({ ctx }: { ctx: WidgetCtx }) {
  const { loon } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  if (!loon.groups.length) return <Notice ctx={ctx} page="connection" icon="arrow.triangle.branch" title="没有策略组" message="轻点以检查连接" />
  if (ctx.family !== "systemLarge") {
    return (
      <Canvas ctx={ctx} page="policies">
        <VStack frame={FILL}>
          <GroupGrid ctx={ctx} loon={loon} rows={3} />
        </VStack>
      </Canvas>
    )
  }
  const groups = shownGroups(loon, ctx.prefs)
  return (
    <Canvas ctx={ctx} page="policies">
      {groups.length > 7 ? (
        <GroupGrid ctx={ctx} loon={loon} rows={7} />
      ) : (
        groups.map((group, index) => (
          <VStack key={group.name} spacing={0} frame={{ ...FILL, maxHeight: 64 }}>
            {index ? <Rectangle fill={ctx.palette.divider} frame={{ maxWidth: "infinity", minHeight: 0.5, maxHeight: 0.5 }} /> : null}
            <VStack frame={FILL}>
              <GroupCell ctx={ctx} loon={loon} group={group} isWide />
            </VStack>
          </VStack>
        ))
      )}
      <Spacer minLength={0} />
    </Canvas>
  )
}

/** The members of the group that was tapped, in place of the widget. */
export function MemberPicker({ ctx }: { ctx: WidgetCtx }) {
  const { palette, loon, family } = ctx
  const focus = ctx.inApp ? null : getWidgetFocus(family)
  if (!loon || !focus) return null
  const group = loon.groups.find((g) => g.name === focus.stack[focus.stack.length - 1])
  if (!group) return null

  const rows = family === "systemLarge" ? 7 : 3
  const pages = Math.max(1, Math.ceil(group.subs.length / (rows * 2)))
  const page = getPickerPage() % pages
  const members = group.subs.slice(page * rows * 2, (page + 1) * rows * 2)
  const parents = focus.stack.slice(0, -1)
  const via = parents.map((parent, index) => ({ group: parent, node: focus.stack[index + 1] }))
  const turnTo = (step: number, icon: string, label: string) => (
    <Tap ctx={ctx} intent={WidgetNavIntent({ op: "pickPage", step })}>
      <Image systemName={icon} font="footnote" fontWeight="semibold" foregroundStyle={palette.primary} frame={{ width: 28, height: 24 }} contentShape="rect" accessibilityLabel={label} />
    </Tap>
  )

  return (
    <Canvas ctx={ctx} page="policies">
      <VStack spacing={8} frame={{ ...FILL, alignment: "top" }}>
        <HStack spacing={4} frame={{ height: 20 }}>
          <Tap ctx={ctx} intent={WidgetNavIntent({ op: parents.length ? "leave" : "close", size: family })}>
            <HStack spacing={6} frame={{ height: 24 }} contentShape="rect" accessibilityLabel="返回">
              <Image systemName="chevron.left" font="footnote" fontWeight="semibold" foregroundStyle={palette.primary} />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle={palette.primary} lineLimit={1}>
                {group.name}
              </Text>
            </HStack>
          </Tap>
          <Spacer minLength={0} />
          {pages > 1 && page > 0 ? turnTo(-1, "chevron.up", "上一页") : null}
          {pages > 1 && page < pages - 1 ? turnTo(1, "chevron.down", "下一页") : null}
        </HStack>
        <VStack spacing={6} frame={{ maxWidth: "infinity" }}>
          {chunk(members, 2).map((row) => (
            <HStack key={row[0]} spacing={6} frame={{ maxWidth: "infinity", minHeight: family === "systemLarge" ? 36 : 28, maxHeight: family === "systemLarge" ? 36 : 28 }}>
              {pad(row, 2).map((member, index) => {
                if (!member) return <VStack key={`empty-${index}`} frame={FILL} />
                const nested = loon.groups.find((g) => g.name === member)
                const result = loon.nodes[nested?.leaf ?? member]
                const isOn = member === group.now
                const canSwitch = isLive(ctx) && loon.canSelect && group.selectable && !isOn
                const intent = nested?.selectable
                  ? WidgetNavIntent({ op: "enter", group: nested.name, size: family })
                  : canSwitch
                    ? SwitchRouteIntent({ group: group.name, node: member, via: via.length ? JSON.stringify(via) : undefined })
                    : undefined
                return (
                  <Tap key={member} ctx={ctx} intent={intent}>
                    <HStack
                      spacing={4}
                      padding={{ horizontal: 10 }}
                      frame={FILL}
                      background={<RoundedRectangle cornerRadius={9} style="continuous" fill={isOn ? palette.accent : palette.control} />}
                      accessibilityElement="combine"
                      accessibilityAddTraits={isOn ? "isSelected" : undefined}
                    >
                      <Text font="footnote" fontWeight="semibold" foregroundStyle={isOn ? palette.onAccent : palette.primary} lineLimit={1} minScaleFactor={0.8}>
                        {nodeName(member)}
                      </Text>
                      <Spacer minLength={0} />
                      {nested?.selectable ? (
                        <Image systemName="chevron.right" font="caption2" fontWeight="semibold" foregroundStyle={isOn ? palette.onAccent : palette.secondary} accessibilityHidden />
                      ) : result ? (
                        <Text font="caption" monospacedDigit foregroundStyle={isOn ? palette.onAccent : latencyPaint(result, palette)} lineLimit={1} layoutPriority={1}>
                          {result.ok ? String(result.ms) : "超时"}
                        </Text>
                      ) : null}
                    </HStack>
                  </Tap>
                )
              })}
            </HStack>
          ))}
        </VStack>
      </VStack>
    </Canvas>
  )
}

/** Tested nodes from the fastest down. Tapping one switches to it. */
export function Nodes({ ctx }: { ctx: WidgetCtx }) {
  const { palette, loon, prefs } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const isLarge = ctx.family === "systemLarge"
  const limit = isLarge ? 7 : 4
  const nodes = rankedNodes(loon, prefs)
    .filter((item) => item.r.ok)
    .sort((a, b) => a.r.ms - b.r.ms)
    .slice(0, limit)
  if (!nodes.length) return <Notice ctx={ctx} page="policies" icon="speedometer" title="还没有测速记录" message="轻点以打开策略组测速" />
  const main = activeGroup(loon, prefs)

  // The groups to switch, from the main one down to the one that has the node.
  function hopsTo(node: string) {
    const hops = main ? pathToNode(loon!, main.name, node) : null
    if (hops) return hops
    const owner = loon!.groups.find((group) => group.selectable && group.subs.includes(node))
    return owner ? [{ group: owner.name, node }] : []
  }

  return (
    <Canvas ctx={ctx} page="policies">
      <VStack spacing={0} frame={{ ...FILL, alignment: "top" }}>
        {nodes.map(({ name, r, current }) => {
          const hops = hopsTo(name)
          const last = hops[hops.length - 1]
          const canSwitch = isLive(ctx) && loon.canSelect && last && !current
          const intent = canSwitch ? SwitchRouteIntent({ ...last, via: hops.length > 1 ? JSON.stringify(hops.slice(0, -1)) : undefined }) : undefined
          return (
            <Tap key={name} ctx={ctx} intent={intent}>
              <VStack spacing={6} frame={{ maxWidth: "infinity", maxHeight: isLarge ? 56 : 40, minHeight: 28 }} contentShape="rect" accessibilityElement="combine">
                <HStack spacing={8}>
                  <Image systemName="checkmark" font="footnote" fontWeight="bold" foregroundStyle={palette.accent} opacity={current ? 1 : 0} frame={{ width: 16 }} accessibilityHidden />
                  <Text font="subheadline" fontWeight="semibold" foregroundStyle={palette.primary} lineLimit={1}>
                    {nodeName(name)}
                  </Text>
                  <Spacer />
                  <Text font="subheadline" monospacedDigit foregroundStyle={current ? latencyPaint(r, palette) : latencyPaint(r, { ...palette, primary: palette.secondary })} lineLimit={1} layoutPriority={1}>
                    {latencyText(r)}
                  </Text>
                </HStack>
                {isLarge ? (
                  <VStack padding={{ leading: 24 }}>
                    <Meter ratio={onScale(r.ms)} color={latencyPaint(r, palette)} track={palette.track} height={6} count={44} />
                  </VStack>
                ) : null}
              </VStack>
            </Tap>
          )
        })}
      </VStack>
    </Canvas>
  )
}
