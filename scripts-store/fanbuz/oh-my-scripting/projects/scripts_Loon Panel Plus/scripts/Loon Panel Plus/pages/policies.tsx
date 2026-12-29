import { Button, ContentUnavailableView, EditButton, ForEach, HStack, Image, List, Menu, NavigationLink, ProgressView, Section, Spacer, Text, useEffect, useState, VStack } from "scripting"
import { Group, LoonData, measurable, NodeResult } from "../loon"
import { fmtAgo } from "../settings"
import { APP_PALETTE, latencyPaint } from "../theme"
import { historyNote, LatencyHistory, latencyText, ValueRow } from "../kit"
import { nodeName } from "../widgets/frame"
import { AppState, toastOf } from "./shared"

const SYSTEM_INK = { ...APP_PALETTE, primary: "secondaryLabel" } as const

export function PoliciesPage({ app, initialGroup }: { app: AppState; initialGroup?: string }) {
  const { loon, prefs, busy } = app
  const [query, setQuery] = useState("")
  // A widget can open a group directly.
  const [opened, setOpened] = useState(initialGroup)

  const groups = loon?.groups ?? []
  const term = query.trim().toLowerCase()
  const found = groups.filter((group) => [group.name, group.now, group.leaf].some((text) => text.toLowerCase().includes(term)))
  const favorites = prefs.groups.flatMap((name) => groups.find((group) => group.name === name) ?? [])
  const others = groups.filter((group) => !prefs.groups.includes(group.name))

  const setFavorites = (names: string[]) => app.updatePrefs({ groups: names })

  function row(group: Group) {
    const isFavorite = prefs.groups.includes(group.name)
    return (
      <NavigationLink
        key={group.name}
        destination={<GroupPage app={app} name={group.name} />}
        leadingSwipeActions={{
          actions: [
            <Button
              title={isFavorite ? "移出常用" : "常用"}
              systemImage={isFavorite ? "star.slash" : "star"}
              tint="systemOrange"
              action={() => setFavorites(isFavorite ? prefs.groups.filter((name) => name !== group.name) : [...prefs.groups, group.name])}
            />,
          ],
        }}
      >
        <GroupRow group={group} result={loon?.nodes[group.leaf]} />
      </NavigationLink>
    )
  }

  function move(from: number[], to: number) {
    const moved = from.map((index) => favorites[index].name)
    const names = favorites.map((group) => group.name)
    const before = names.slice(0, to).filter((name) => !moved.includes(name))
    const after = names.slice(to).filter((name) => !moved.includes(name))
    setFavorites([...before, ...moved, ...after])
  }

  const overlay = groups.length ? (
    term && !found.length ? <ContentUnavailableView title="没有结果" systemImage="magnifyingglass" /> : undefined
  ) : busy ? (
    <ProgressView />
  ) : (
    <ContentUnavailableView title="没有策略组" systemImage="arrow.triangle.branch" description={loon ? "Loon 没有返回策略组。" : "先在「概览」中连接 Loon。"} />
  )

  return (
    <List
      navigationTitle="策略组"
      searchable={{ value: query, onChanged: setQuery, prompt: "策略组或节点" }}
      toolbar={{ cancellationAction: app.closeButton, primaryAction: favorites.length > 1 && !term ? <EditButton /> : undefined }}
      toast={toastOf(app)}
      refreshable={() => app.reload()}
      overlay={overlay}
      navigationDestination={{
        isPresented: Boolean(opened),
        onChanged: (isPresented: boolean) => {
          if (!isPresented) setOpened(undefined)
        },
        content: opened ? <GroupPage app={app} name={opened} /> : <Text> </Text>,
      }}
    >
      {term ? (
        found.length ? <Section>{found.map(row)}</Section> : null
      ) : (
        <>
          {favorites.length ? (
            <Section header={<Text>常用</Text>} footer={<Text>小组件按这里的顺序显示。</Text>}>
              <ForEach
                count={favorites.length}
                itemBuilder={(index: number) => row(favorites[index])}
                onMove={move}
                onDelete={(indices: number[]) => setFavorites(favorites.filter((_, index) => !indices.includes(index)).map((group) => group.name))}
              />
            </Section>
          ) : null}
          {others.length ? (
            <Section header={favorites.length ? <Text>其他</Text> : undefined} footer={favorites.length ? undefined : <Text>向右轻扫可以加入常用，小组件会优先显示常用的策略组。</Text>}>
              {others.map(row)}
            </Section>
          ) : null}
        </>
      )}
    </List>
  )
}

function Latency({ result }: { result?: NodeResult }) {
  if (!result) return null
  return (
    <Text foregroundStyle={latencyPaint(result, SYSTEM_INK)} monospacedDigit layoutPriority={1}>
      {latencyText(result)}
    </Text>
  )
}

function GroupRow({ group, result }: { group: Group; result?: NodeResult }) {
  return (
    <HStack spacing={12} accessibilityElement="combine">
      <VStack alignment="leading" spacing={2}>
        <Text lineLimit={1}>{group.name}</Text>
        <Text font="subheadline" foregroundStyle={group.gone ? APP_PALETTE.warning : "secondaryLabel"} lineLimit={1}>
          {group.gone ? "节点已失效" : nodeName(group.leaf)}
        </Text>
      </VStack>
      <Spacer />
      <Latency result={result} />
    </HStack>
  )
}

export function GroupPage({ app, name }: { app: AppState; name: string }) {
  const { loon, prefs, busy } = app
  const [query, setQuery] = useState("")
  const group = loon?.groups.find((item) => item.name === name)

  useEffect(() => {
    if (group && !group.subs.length && !busy) void app.reload({ group: name })
  }, [name])

  const isFavorite = prefs.groups.includes(name)
  const isMain = prefs.main === name
  const isMonitored = prefs.monitor === name
  const menu = (
    <Menu title="更多" systemImage="ellipsis">
      <Button
        title={isFavorite ? "移出常用" : "加入常用"}
        systemImage={isFavorite ? "star.slash" : "star"}
        action={() => app.updatePrefs({ groups: isFavorite ? prefs.groups.filter((item) => item !== name) : [...prefs.groups, name] })}
      />
      <Button title={isMain ? "不再作为主策略组" : "设为主策略组"} systemImage={isMain ? "pin.slash" : "pin"} action={() => app.updatePrefs({ main: isMain ? "" : name })} />
      <Button
        title={isMonitored ? "停止单独统计" : "单独统计流量"}
        systemImage="arrow.up.arrow.down"
        action={() => {
          app.updatePrefs({ monitor: isMonitored ? "" : name })
          void app.reload({ group: name })
        }}
      />
    </Menu>
  )

  const overlay = group?.subs.length ? undefined : busy ? (
    <ProgressView />
  ) : (
    <ContentUnavailableView title={group ? "没有成员" : "找不到这个策略组"} systemImage="arrow.triangle.branch" description="下拉以重新读取。" />
  )

  return (
    <List
      navigationTitle={name}
      navigationBarTitleDisplayMode="inline"
      searchable={(group?.subs.length ?? 0) > 10 ? { value: query, onChanged: setQuery, prompt: "节点" } : undefined}
      toolbar={{ primaryAction: menu }}
      toast={toastOf(app)}
      refreshable={() => app.reload({ group: name })}
      overlay={overlay}
    >
      {loon && group?.subs.length ? memberSections(app, loon, group, query.trim().toLowerCase()) : null}
    </List>
  )
}

function memberSections(app: AppState, loon: LoonData, group: Group, term: string) {
  const members = group.subs.filter((member) => member.toLowerCase().includes(term))
  const nested = members.flatMap((member) => loon.groups.find((item) => item.name === member) ?? [])
  const result = loon.nodes[group.leaf]
  const canSwitch = group.selectable && loon.canSelect && !loon.stale
  const note = !group.selectable ? "这是自动策略组，由 Loon 选择节点。" : loon.stale ? "" : !loon.canSelect ? "Loon 没有开放节点切换。" : ""

  return (
    <>
      {!term && result ? (
        <Section>
          <VStack alignment="leading" spacing={8} padding={{ vertical: 6 }}>
            <HStack alignment="firstTextBaseline">
              <Text font="title2" fontWeight="semibold" lineLimit={2}>
                {nodeName(group.leaf)}
              </Text>
              <Spacer />
              <Text font="title2" fontWeight="semibold" monospacedDigit foregroundStyle={latencyPaint(result, { ...APP_PALETTE, primary: "label" })} layoutPriority={1}>
                {latencyText(result)}
              </Text>
            </HStack>
            <LatencyHistory result={result} palette={APP_PALETTE} height={48} />
            <Text font="footnote" foregroundStyle="secondaryLabel" monospacedDigit>
              {`${historyNote(result.h)} · ${fmtAgo(result.t)}`}
            </Text>
          </VStack>
        </Section>
      ) : null}

      {members.length ? (
        <Section header={<Text>{`${members.length} 个成员`}</Text>} footer={note ? <Text>{note}</Text> : undefined}>
          {members.map((member) => (
            <MemberRow key={member} app={app} loon={loon} group={group} member={member} canSwitch={canSwitch} />
          ))}
        </Section>
      ) : null}

      {nested.length ? (
        <Section header={<Text>其中的策略组</Text>}>
          {nested.map((item) => (
            <NavigationLink key={item.name} destination={<GroupPage app={app} name={item.name} />}>
              <ValueRow title={item.name} value={nodeName(item.leaf)} />
            </NavigationLink>
          ))}
        </Section>
      ) : null}
    </>
  )
}

function MemberRow({ app, loon, group, member, canSwitch }: { app: AppState; loon: LoonData; group: Group; member: string; canSwitch: boolean }) {
  const nested = loon.groups.find((item) => item.name === member)
  const node = nested?.leaf ?? member
  const result = loon.nodes[node]
  const isOn = member === group.now
  const canTest = loon.canTest && !loon.stale && measurable(node)
  return (
    <HStack spacing={8}>
      <Button
        buttonStyle="plain"
        disabled={app.busy || isOn || !canSwitch}
        frame={{ maxWidth: "infinity" }}
        accessibilityAddTraits={isOn ? "isSelected" : undefined}
        action={() => {
          HapticFeedback.selection()
          void app.switchMember(group.name, member)
        }}
      >
        <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
          <Image systemName="checkmark" fontWeight="semibold" foregroundStyle="accentColor" opacity={isOn ? 1 : 0} frame={{ width: 20 }} accessibilityHidden />
          <VStack alignment="leading" spacing={2}>
            <Text foregroundStyle="label" lineLimit={2}>
              {member === "DIRECT" ? "直连" : member}
            </Text>
            {nested ? (
              <Text font="subheadline" foregroundStyle="secondaryLabel" lineLimit={1}>
                {nodeName(nested.leaf)}
              </Text>
            ) : null}
          </VStack>
        </HStack>
      </Button>
      {canTest ? (
        <Button
          buttonStyle="borderless"
          disabled={app.busy}
          accessibilityLabel={`测速 ${member}`}
          action={() => {
            HapticFeedback.selection()
            void app.test(node)
          }}
        >
          <HStack frame={{ minWidth: 44, minHeight: 32, alignment: "trailing" }} contentShape="rect">
            {result ? <Latency result={result} /> : <Image systemName="speedometer" />}
          </HStack>
        </Button>
      ) : (
        <Latency result={result} />
      )}
    </HStack>
  )
}
