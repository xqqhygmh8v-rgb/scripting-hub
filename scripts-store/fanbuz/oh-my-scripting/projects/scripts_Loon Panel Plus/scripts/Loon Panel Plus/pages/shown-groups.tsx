import { Button, EditButton, ForEach, HStack, Image, List, Section, Spacer, Text, Toggle, useState, VStack } from "scripting"
import { nodeName } from "../widgets/frame"
import { KINDS } from "../widgets/registry"
import { AppState, Preview } from "./shared"

const OVERVIEW = KINDS.find((kind) => kind.id === "overview")!

/** Which policy groups the widgets show, and in what order. These are the favorites of the policy groups page. */
export function ShownGroupsPage({ app }: { app: AppState }) {
  const { prefs, loon } = app
  const [query, setQuery] = useState("")
  const term = query.trim().toLowerCase()
  const chosen = prefs.groups
  const groups = loon?.groups ?? []
  const others = groups.filter((group) => !chosen.includes(group.name) && group.name.toLowerCase().includes(term))
  const nodeOf = (name: string) => groups.find((group) => group.name === name)?.leaf

  function choose(names: string[]) {
    HapticFeedback.selection()
    app.updatePrefs({ groups: names })
  }

  function move(from: number[], to: number) {
    const moved = from.map((index) => chosen[index])
    const stays = (name: string) => !moved.includes(name)
    choose([...chosen.slice(0, to).filter(stays), ...moved, ...chosen.slice(to).filter(stays)])
  }

  function row(name: string, isChosen: boolean) {
    const node = nodeOf(name)
    return (
      <HStack key={name} spacing={12}>
        <Button buttonStyle="plain" accessibilityLabel={`${isChosen ? "移除" : "添加"} ${name}`} action={() => choose(isChosen ? chosen.filter((item) => item !== name) : [...chosen, name])}>
          <Image systemName={isChosen ? "minus.circle.fill" : "plus.circle.fill"} font="title3" foregroundStyle={isChosen ? "systemRed" : "systemGreen"} contentShape="rect" />
        </Button>
        <Text lineLimit={1}>{name}</Text>
        <Spacer />
        <Text foregroundStyle="secondaryLabel" lineLimit={1}>
          {/* A group may be gone after switching to another profile. */}
          {node ? nodeName(node) : "当前配置中没有"}
        </Text>
      </HStack>
    )
  }

  return (
    <List
      navigationTitle="显示的策略组"
      navigationBarTitleDisplayMode="inline"
      searchable={groups.length > 10 ? { value: query, onChanged: setQuery, prompt: "策略组" } : undefined}
      toolbar={{ primaryAction: chosen.length > 1 ? <EditButton /> : undefined }}
    >
      {term ? null : (
        <Section>
          <VStack frame={{ maxWidth: "infinity" }} listRowBackground={<VStack />} listRowInsets={{ top: 0, bottom: 0, leading: 0, trailing: 0 }}>
            <Preview app={app} kind={OVERVIEW} family="systemMedium" />
          </VStack>
        </Section>
      )}
      {term ? null : (
        <Section header={<Text>已选</Text>} footer={<Text>{`中号总览最多显示 4 个，大号 6 到 8 个。${prefs.fillGroups ? "空位会显示最近在用的策略组，这需要 Loon 开放请求记录。" : ""}`}</Text>}>
          <ForEach
            count={chosen.length}
            itemBuilder={(index: number) => row(chosen[index], true)}
            onMove={move}
            onDelete={(indices: number[]) => choose(chosen.filter((_, index) => !indices.includes(index)))}
          />
          <Toggle title="自动补满空位" value={prefs.fillGroups} onChanged={(fillGroups: boolean) => app.updatePrefs({ fillGroups })} />
        </Section>
      )}
      {others.length ? <Section header={<Text>{term ? "搜索结果" : "可添加"}</Text>}>{others.map((group) => row(group.name, false))}</Section> : null}
    </List>
  )
}
