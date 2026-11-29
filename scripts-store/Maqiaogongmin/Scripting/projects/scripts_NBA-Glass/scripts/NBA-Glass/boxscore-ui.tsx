import { GeometryReader, HStack, List, Section, Text, VStack, type VirtualNode } from "scripting"
import { statColumns, type BoxScore } from "./runtime/boxscore"
import { PlayerButton, type PlayerIdentity } from "./player-ui"
import { colors, Surface } from "./ui"

export function StatsTable({ box, teamId, onPlayer, header }: { box: BoxScore | null; teamId: string; onPlayer: (player: PlayerIdentity) => void; header?: VirtualNode }) {
  const c = colors()
  const team = box?.teams.find(item => item.id === teamId)
  const minimumWidth = 160 + statColumns.reduce((n, column) => n + column.width, 0)
  return <GeometryReader frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>{proxy => {
    const width = Math.max(0, proxy.size.width - 40)
    const wide = width >= minimumWidth
    const columnWidth = (original: number) => original * (width - 160) / (minimumWidth - 160)
    const count = [6, 4, 3, 2, 1].find(columns => columns * 86 - 8 <= width - 28) ?? 1
    function value(values: Record<string, string>, key: string, dnp: boolean) {
      return dnp ? (key === "mins" ? "未上场" : "—") : values[key]
    }
    function cells(values: Record<string, string>, dnp = false, bold = false) {
      return statColumns.map(column => <Text key={column.key} font="caption" fontWeight={bold ? "semibold" : "regular"} monospacedDigit foregroundStyle={column.key === "pts" ? c.accent : c.primary} lineLimit={1} frame={{ width: columnWidth(column.width), alignment: "center" }}>{value(values, column.key, dnp)}</Text>)
    }
    function metrics(values: Record<string, string>, dnp = false) {
      return <VStack spacing={12}>{Array.from({ length: Math.ceil(statColumns.length / count) }, (_, row) => <HStack key={row} alignment="top" spacing={8}>
        {statColumns.slice(row * count, (row + 1) * count).map(column => <VStack key={column.key} alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="caption2" foregroundStyle={c.secondary}>{column.title}</Text>
          <Text font="subheadline" fontWeight="semibold" monospacedDigit foregroundStyle={column.key === "pts" ? c.accent : c.primary} fixedSize={{ horizontal: false, vertical: true }}>{value(values, column.key, dnp)}</Text>
        </VStack>)}
      </HStack>)}</VStack>
    }
    const tableHeader = wide ? <HStack spacing={0}>
      <Text font="caption2" foregroundStyle={c.secondary} frame={{ width: 160, alignment: "leading" }}>球员</Text>
      {statColumns.map(column => <Text key={column.key} font="caption2" foregroundStyle={c.secondary} frame={{ width: columnWidth(column.width) }}>{column.title}</Text>)}
    </HStack> : undefined
    return <List key={teamId} listStyle="plain" scrollContentBackground="hidden" listRowInsets={{ leading: 20, trailing: 20, top: 8, bottom: 8 }} frame={{ width: proxy.size.width, height: proxy.size.height }}>
      {header}
      {team?.players.length ? <Section header={tableHeader}>
        {team.players.map((player, i) => wide ? <HStack key={player.id} spacing={0} frame={{ minHeight: 56 }} background={i % 2 === 0 ? c.surface : c.background}>
          <VStack alignment="leading" frame={{ width: 160, alignment: "leading" }}><PlayerButton player={player} compact onOpen={onPlayer} subtitle={`#${player.number}${player.starter ? " · 先发" : ""}`} /></VStack>
          {cells(player.values, player.dnp)}
        </HStack> : <VStack key={player.id}><Surface>
          <PlayerButton player={player} onOpen={onPlayer} subtitle={`#${player.number}${player.starter ? " · 先发" : ""}`} />
          {metrics(player.values, player.dnp)}
        </Surface></VStack>)}
        {wide ? <HStack spacing={0} frame={{ minHeight: 56 }} background={c.surface}>
          <Text font="caption" fontWeight="semibold" foregroundStyle={c.primary} frame={{ width: 160, alignment: "leading" }}>{team.totalsLabel}</Text>
          {cells(team.totals, false, true)}
        </HStack> : <VStack><Surface><Text font="headline" foregroundStyle={c.primary}>{team.totalsLabel}</Text>{metrics(team.totals)}</Surface></VStack>}
      </Section> : box ? <Text foregroundStyle={c.secondary}>暂无技术统计</Text> : null}
    </List>
  }}</GeometryReader>
}
