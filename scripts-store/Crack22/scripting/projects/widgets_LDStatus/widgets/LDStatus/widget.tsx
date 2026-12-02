import { HStack, Image, Script, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { SITES, fmtAgo, fmtNum, gaps, metCount, overallPct, PRIORITY_METRICS } from "./lib/model"
import type { SiteConfig, Snapshot } from "./lib/model"
import { loadHistory, loadPrefs, loadSnapshot } from "./lib/store"
import { BG, C, LevelChip, MetricBlock, MetricLine, Ring } from "./lib/ui"

function resolveSite(): SiteConfig {
  const prefs = loadPrefs()
  const param = (Widget.parameter || "").trim().toLowerCase()
  if (param === "idcflare.com" || param === "idcflare" || param === "if") {
    return SITES[1]
  }
  if (param === "linux.do" || param === "linuxdo" || param === "ld") {
    return SITES[0]
  }
  return prefs.site === "idcflare.com" ? SITES[1] : SITES[0]
}

function EmptyView(props: { site: SiteConfig; compact?: boolean }) {
  return (
    <VStack spacing={props.compact ? 6 : 10} alignment="center">
      <Image
        systemName="shield.lefthalf.filled"
        resizable
        scaleToFit
        frame={{ width: props.compact ? 22 : 30, height: props.compact ? 22 : 30 }}
        foregroundStyle={C.accent}
      />
      <Text
        font={props.compact ? 11 : 13}
        fontWeight="semibold"
        foregroundStyle={C.text}
      >
        还没有 {props.site.short} 数据
      </Text>
      <Text
        font={props.compact ? 9 : 11}
        foregroundStyle={C.muted}
        multilineTextAlignment="center"
      >
        打开 LDStatus 脚本，登录后点「同步」
      </Text>
    </VStack>
  )
}

function SmallWidget(props: { snap: Snapshot; site: SiteConfig }) {
  const { snap, site } = props
  const pct = overallPct(snap.reqs)
  const met = metCount(snap.reqs)
  const left = snap.reqs.length - met
  return (
    <VStack spacing={0} alignment="center" padding={12} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
        <LevelChip level={snap.level} short={site.short} font={8} />
        <Spacer />
        <Text font={7.5} foregroundStyle={C.faint}>
          {fmtAgo(snap.fetchedAt)}
        </Text>
      </HStack>
      <Spacer />
      <Ring
        pct={pct}
        size={78}
        top={`TL${snap.level}`}
        bottom={`${Math.round(pct * 100)}%`}
        color={snap.allMet ? C.ok : C.accent}
      />
      <Spacer />
      <Text font={10} fontWeight="semibold" foregroundStyle={C.text} lineLimit={1}>
        {snap.username ? `@${snap.username}` : "未知账号"}
      </Text>
      <Text font={8} foregroundStyle={left > 0 ? C.muted : C.ok}>
        {left > 0 ? `${met}/${snap.reqs.length} 已达成 · 差 ${left} 项` : "全部要求已达成"}
      </Text>
    </VStack>
  )
}

function MediumWidget(props: { snap: Snapshot; site: SiteConfig; width: number }) {
  const { snap, site, width } = props
  const prefs = loadPrefs()
  const pct = overallPct(snap.reqs)
  const met = metCount(snap.reqs)

  const wanted = prefs.mediumMetrics.length ? prefs.mediumMetrics : PRIORITY_METRICS
  const ordered = [
    ...snap.reqs.filter(r => wanted.includes(r.name)).sort((a, b) => wanted.indexOf(a.name) - wanted.indexOf(b.name)),
    ...snap.reqs.filter(r => !wanted.includes(r.name)),
  ].slice(0, 6)

  const leftWidth = 96
  const rightWidth = width - leftWidth - 12

  return (
    <HStack spacing={12} alignment="center" padding={13} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <VStack spacing={6} alignment="center" frame={{ width: leftWidth }}>
        <LevelChip level={snap.level} short={site.short} font={8.5} />
        <Ring pct={pct} size={70} top={`${Math.round(pct * 100)}%`} bottom={`${met}/${snap.reqs.length}`} color={snap.allMet ? C.ok : C.accent} />
        <Text font={9.5} fontWeight="medium" foregroundStyle={C.text} lineLimit={1}>
          {snap.username ? `@${snap.username}` : "未知账号"}
        </Text>
      </VStack>
      <VStack spacing={7} alignment="leading" frame={{ width: rightWidth }}>
        {ordered.map(r => (
          <MetricLine r={r} width={rightWidth} font={9.5} />
        ))}
      </VStack>
    </HStack>
  )
}

function TrendStrip(props: { points: { d: string; pct: number }[] }) {
  const list = props.points.slice(-7)
  if (list.length < 3) return <Spacer />
  const values = list.map(p => p.pct)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(0.02, max - min)
  return (
    <HStack spacing={3} alignment="bottom">
      {list.map(p => {
        const h = 6 + 12 * ((p.pct - min) / span)
        return (
          <VStack spacing={0} alignment="center">
            <HStack
              frame={{ width: 5, height: Math.max(3, h) }}
              background={p.pct >= 0.999 ? C.ok : C.accent}
              opacity={p.d === list[list.length - 1].d ? 1 : 0.55}
              cornerRadius={2}
            />
          </VStack>
        )
      })}
    </HStack>
  )
}

function LargeWidget(props: { snap: Snapshot; site: SiteConfig; width: number }) {
  const { snap, site } = props
  const prefs = loadPrefs()
  const history = loadHistory(site.id)
  const pct = overallPct(snap.reqs)
  const met = metCount(snap.reqs)
  const left = snap.reqs.length - met
  const colWidth = (props.width - 14) / 2

  const half = Math.ceil(snap.reqs.length / 2)
  const colA = snap.reqs.slice(0, half)
  const colB = snap.reqs.slice(half)
  const topGaps = gaps(snap.reqs, 2)

  return (
    <VStack spacing={9} alignment="leading" padding={16} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack spacing={8} alignment="center">
        <VStack spacing={1} alignment="leading">
          <Text font={13} fontWeight="semibold" foregroundStyle={C.text} lineLimit={1}>
            {snap.username ? `@${snap.username}` : "未知账号"}
          </Text>
          <Text font={8.5} foregroundStyle={C.faint}>
            {`${site.label} · ${fmtAgo(snap.fetchedAt)}同步`}
          </Text>
        </VStack>
        <Spacer />
        <LevelChip level={snap.level} short={site.short} font={9} />
      </HStack>

      <HStack spacing={14} alignment="center">
        <Ring pct={pct} size={86} top={`${Math.round(pct * 100)}%`} bottom={`TL${snap.level}`} color={snap.allMet ? C.ok : C.accent} fontTop={20} fontBottom={9} />
        <VStack spacing={5} alignment="leading" frame={{ width: colWidth }}>
          <HStack spacing={6}>
            <Text font={10.5} foregroundStyle={C.muted}>已达成</Text>
            <Text font={12} fontWeight="semibold" fontDesign="rounded" foregroundStyle={C.ok}>
              {`${met}/${snap.reqs.length}`}
            </Text>
          </HStack>
          <HStack spacing={6}>
            <Text font={10.5} foregroundStyle={C.muted}>待补齐</Text>
            <Text font={12} fontWeight="semibold" fontDesign="rounded" foregroundStyle={left > 0 ? C.text : C.ok}>
              {`${left} 项`}
            </Text>
          </HStack>
          {topGaps.map(r => (
            <Text font={9} foregroundStyle={C.faint} lineLimit={1}>
              {`${r.name} ${fmtNum(r.current)}/${fmtNum(r.required)}`}
            </Text>
          ))}
          {snap.window ? (
            <Text font={8} foregroundStyle={C.faint} lineLimit={1}>
              {snap.window}
            </Text>
          ) : null}
        </VStack>
      </HStack>

      <HStack
        spacing={0}
        frame={{ width: props.width, height: 1 }}
        background={C.line}
      />

      <HStack spacing={14} alignment="top">
        <VStack spacing={8} alignment="leading" frame={{ width: colWidth }}>
          {colA.map(r => (
            <MetricBlock r={r} barWidth={colWidth} font={9.5} spacing={3} />
          ))}
        </VStack>
        <VStack spacing={8} alignment="leading" frame={{ width: colWidth }}>
          {colB.map(r => (
            <MetricBlock r={r} barWidth={colWidth} font={9.5} spacing={3} />
          ))}
        </VStack>
      </HStack>

      <Spacer />

      <HStack spacing={6} alignment="center">
        {prefs.showTrend && history.length >= 3 ? <TrendStrip points={history} /> : null}
        <Spacer />
        <Text font={7.5} foregroundStyle={C.faint}>
          LDStatus · {site.short}
        </Text>
      </HStack>
    </VStack>
  )
}

function AccessoryView(props: { snap: Snapshot; site: SiteConfig }) {
  const pct = Math.round(overallPct(props.snap.reqs) * 100)
  return (
    <HStack spacing={6} alignment="center">
      <Image
        systemName="shield.lefthalf.filled"
        resizable
        scaleToFit
        frame={{ width: 12, height: 12 }}
        foregroundStyle={C.accent}
      />
      <VStack spacing={0} alignment="leading">
        <Text font={11} fontWeight="semibold">
          {`TL${props.snap.level} · ${pct}%`}
        </Text>
        <Text font={9}>{props.snap.username ? `@${props.snap.username}` : props.site.label}</Text>
      </VStack>
      <Spacer />
    </HStack>
  )
}

function Root() {
  const site = resolveSite()
  const snap = loadSnapshot(site.id)
  const family = Widget.family
  const size = Widget.displaySize
  const width = Math.max(140, (size?.width || 338) - 0)
  const isAccessory = family === "accessoryRectangular" || family === "accessoryCircular"

  if (!snap) {
    return (
      <VStack
        spacing={0}
        padding={isAccessory ? 0 : 14}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}
        widgetBackground={isAccessory ? undefined : BG}
      >
        <EmptyView site={site} compact={family === "systemSmall"} />
      </VStack>
    )
  }

  let content = <SmallWidget snap={snap} site={site} />
  if (family === "systemMedium") content = <MediumWidget snap={snap} site={site} width={width - 26} />
  else if (family === "systemLarge") content = <LargeWidget snap={snap} site={site} width={width - 32} />
  else if (isAccessory) content = <AccessoryView snap={snap} site={site} />

  return (
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}
      widgetBackground={isAccessory ? undefined : BG}
    >
      {content}
    </VStack>
  )
}

Widget.present(<Root />, {
  policy: "after",
  date: new Date(Date.now() + 20 * 60 * 1000),
})

Script.exit()
