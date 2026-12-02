import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Script,
  Section,
  Spacer,
  Text,
  Toggle,
  VStack,
  Widget,
  useState,
} from "scripting"
import { SITES, fmtAgo, fmtNum, gaps, metCount, overallPct, ratioOf } from "./lib/model"
import type { HistoryPoint, Requirement, Snapshot } from "./lib/model"
import {
  clearSite,
  loadHistory,
  loadPrefs,
  loadSnapshot,
  savePrefs,
  saveSnapshot,
} from "./lib/store"
import { scrape } from "./lib/scrape"
import { C, LevelChip, MetricBlock, Ring } from "./lib/ui"

declare const Dialog: any

function siteOf(id: string) {
  return SITES.find(s => s.id === id) ?? SITES[0]
}

function Header(props: { snap: Snapshot; siteId: string }) {
  const { snap } = props
  const site = siteOf(props.siteId)
  const pct = overallPct(snap.reqs)
  const met = metCount(snap.reqs)
  const left = snap.reqs.length - met
  return (
    <VStack spacing={10} padding={{ vertical: 6 }}>
      <HStack spacing={14} alignment="center">
        <Ring
          pct={pct}
          size={84}
          top={`${Math.round(pct * 100)}%`}
          bottom={`TL${snap.level}`}
          color={snap.allMet ? C.ok : C.accent}
          fontTop={20}
          fontBottom={9}
        />
        <VStack spacing={5} alignment="leading">
          <Text font={17} fontWeight="semibold" lineLimit={1}>
            {snap.username ? `@${snap.username}` : "未知账号"}
          </Text>
          <LevelChip level={snap.level} short={site.short} font={9.5} />
          <Text font={12} foregroundStyle={C.muted}>
            {left > 0 ? `已达成 ${met}/${snap.reqs.length} · 还差 ${left} 项` : "全部要求已达成 🎉"}
          </Text>
          <Text font={11} foregroundStyle={C.faint}>
            {`${fmtAgo(snap.fetchedAt)}同步`}
          </Text>
        </VStack>
      </HStack>
    </VStack>
  )
}

function ReqRow(props: { r: Requirement }) {
  const r = props.r
  return (
    <VStack spacing={2} padding={{ vertical: 3 }}>
      <MetricBlock r={r} barWidth={244} font={12} spacing={5} />
      <Text font={10} foregroundStyle={C.faint} lineLimit={1}>
        {r.reverse
          ? `上限 ${fmtNum(r.required)}，当前 ${fmtNum(r.current)}`
          : r.required > 0
            ? `完成度 ${Math.round(ratioOf(r) * 100)}%`
            : "无固定目标"}
      </Text>
    </VStack>
  )
}

function EmptyCard() {
  return (
    <VStack
      spacing={8}
      padding={{ vertical: 18 }}
      alignment="center"
      frame={{ maxWidth: "infinity", alignment: "center" }}
    >
      <Image
        systemName="shield.lefthalf.filled"
        resizable
        scaleToFit
        frame={{ width: 34, height: 34 }}
        foregroundStyle={C.accent}
      />
      <Text font={15} fontWeight="semibold">还没有连接</Text>
      <Text font={12} foregroundStyle={C.muted} multilineTextAlignment="center">
        点下面的「登录并同步」，在弹出窗口里登录论坛，{"\n"}脚本会自动读取信任级别页面的升级要求。
      </Text>
    </VStack>
  )
}

function HistoryRow(props: { points: HistoryPoint[] }) {
  const list = props.points.slice(-7)
  if (list.length < 2) return null
  return (
    <HStack spacing={10} alignment="center">
      <Text font={12} foregroundStyle={C.muted}>近 7 次记录</Text>
      <Spacer />
      {list.map(p => (
        <VStack spacing={2} alignment="center">
          <HStack
            frame={{ width: 8, height: 10 + 18 * p.pct }}
            background={p.pct >= 0.999 ? C.ok : C.accent}
            cornerRadius={2}
          />
          <Text font={8} foregroundStyle={C.faint}>{p.d.slice(5)}</Text>
        </VStack>
      ))}
    </HStack>
  )
}

function Main() {
  const [prefs, setPrefs] = useState(() => loadPrefs())
  const [snap, setSnap] = useState<Snapshot | null>(() => loadSnapshot(loadPrefs().site))
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<HistoryPoint[]>(() => loadHistory(loadPrefs().site))

  const site = siteOf(prefs.site)
  const reqNames: string[] = snap ? snap.reqs.map(r => r.name) : []
  const selected = prefs.mediumMetrics.length ? prefs.mediumMetrics : reqNames.slice(0, 6)

  function persistPrefs(next: typeof prefs) {
    setPrefs(next)
    savePrefs(next)
    Widget.reloadAll()
  }

  function switchSite(id: string) {
    const next = { ...prefs, site: id as any }
    persistPrefs(next)
    setSnap(loadSnapshot(next.site))
    setHistory(loadHistory(next.site))
  }

  async function sync(interactive: boolean) {
    if (busy) return
    setBusy(true)
    try {
      const res = await scrape(site, interactive)
      if (!res.ok || !res.snapshot) {
        await Dialog.alert({
          title: "同步失败",
          message: res.message || "没有拿到数据，请稍后重试。",
        })
        return
      }
      const next = res.snapshot
      saveSnapshot(site.id, next)
      setSnap(next)
      setHistory(loadHistory(site.id))
      Widget.reloadAll()
      await Dialog.alert({
        title: "已同步",
        message: `@${next.username || "未知"} · TL${next.level}\n已达成 ${metCount(next.reqs)}/${next.reqs.length} 项`,
      })
    } catch (e) {
      await Dialog.alert({
        title: "同步失败",
        message: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBusy(false)
    }
  }

  function toggleMetric(name: string, on: boolean) {
    const base = prefs.mediumMetrics.length ? prefs.mediumMetrics : reqNames.slice(0, 6)
    let next = on ? [...base, name] : base.filter(n => n !== name)
    next = next.filter((v, i) => next.indexOf(v) === i)
    persistPrefs({ ...prefs, mediumMetrics: next })
  }

  async function preview(family: "systemSmall" | "systemMedium" | "systemLarge") {
    try {
      await Widget.preview({ family })
    } catch (e) {
      await Dialog.alert({
        title: "无法预览",
        message: e instanceof Error ? e.message : String(e),
      })
    }
  }

  async function doClear() {
    clearSite(site.id)
    setSnap(null)
    setHistory([])
    Widget.reloadAll()
    await Dialog.alert({ title: "已清除", message: "本机缓存的信任等级数据已删除，登录状态仍保留。" })
  }

  return (
    <NavigationStack>
      <List navigationTitle="LDStatus" navigationBarTitleDisplayMode="inline">
        <Section>
          {snap ? <Header snap={snap} siteId={prefs.site} /> : <EmptyCard />}
        </Section>

        <Section header={<Text fontWeight="semibold">站点</Text>} footer={<Text font={11} foregroundStyle={C.faint}>两个站点数据独立保存。小组件默认跟随这里的选择，也可在小部件参数里填 linux.do 或 idcflare.com 覆盖。</Text>}>
          <HStack spacing={10}>
            {SITES.map(s => (
              <Button
                title={s.label}
                buttonStyle={prefs.site === s.id ? "borderedProminent" : "bordered"}
                action={() => switchSite(s.id)}
              />
            ))}
          </HStack>
        </Section>

        <Section header={<Text fontWeight="semibold">同步</Text>}>
          <Button
            buttonStyle="borderedProminent"
            disabled={busy}
            action={() => sync(true)}
          >
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image
                systemName="person.badge.key"
                resizable
                scaleToFit
                frame={{ width: 16, height: 16 }}
              />
              <Text fontWeight="semibold">{busy ? "正在同步…" : "登录并同步"}</Text>
            </HStack>
          </Button>
          <Button
            title="仅刷新数据"
            systemImage="arrow.triangle.2.circlepath"
            disabled={busy}
            action={() => sync(false)}
          />
          {snap ? (
            <Text font={11} foregroundStyle={C.faint}>
              {`最近同步：${fmtAgo(snap.fetchedAt)}${snap.window ? " · " + snap.window : ""}`}
            </Text>
          ) : null}
        </Section>

        {snap ? (
          <Section header={<Text fontWeight="semibold">{`升级要求 · ${snap.reqs.length} 项`}</Text>}>
            {snap.reqs.map(r => (
              <ReqRow r={r} />
            ))}
          </Section>
        ) : null}

        {snap && gaps(snap.reqs, 3).length ? (
          <Section header={<Text fontWeight="semibold">最需要补的</Text>}>
            {gaps(snap.reqs, 3).map(r => (
              <HStack spacing={8}>
                <Text font={13} lineLimit={1}>{r.name}</Text>
                <Spacer />
                <Text font={12} fontDesign="rounded" foregroundStyle={C.muted}>
                  {`${fmtNum(r.current)} / ${fmtNum(r.required)}`}
                </Text>
              </HStack>
            ))}
          </Section>
        ) : null}

        {history.length >= 2 ? (
          <Section header={<Text fontWeight="semibold">历史</Text>}>
            <HistoryRow points={history} />
          </Section>
        ) : null}

        <Section header={<Text fontWeight="semibold">中组件显示</Text>} footer={<Text font={11} foregroundStyle={C.faint}>勾选的指标会优先出现在中组件右栏（最多 6 条）。</Text>}>
          {reqNames.length ? (
            reqNames.map(name => (
              <Toggle
                title={name}
                value={selected.includes(name)}
                onChanged={(v: boolean) => toggleMetric(name, v)}
              />
            ))
          ) : (
            <Text font={12} foregroundStyle={C.faint}>同步一次后可以在这里选择。</Text>
          )}
        </Section>

        <Section header={<Text fontWeight="semibold">组件预览</Text>}>
          <Button action={() => preview("systemSmall")}>
            <HStack spacing={8}>
              <Text>小尺寸</Text>
              <Spacer />
              <Text font={12} foregroundStyle={C.faint}>158 × 158</Text>
            </HStack>
          </Button>
          <Button action={() => preview("systemMedium")}>
            <HStack spacing={8}>
              <Text>中尺寸</Text>
              <Spacer />
              <Text font={12} foregroundStyle={C.faint}>338 × 158</Text>
            </HStack>
          </Button>
          <Button action={() => preview("systemLarge")}>
            <HStack spacing={8}>
              <Text>大尺寸</Text>
              <Spacer />
              <Text font={12} foregroundStyle={C.faint}>338 × 354</Text>
            </HStack>
          </Button>
        </Section>

        <Section header={<Text fontWeight="semibold">数据</Text>}>
          <Button title="清除本机数据" systemImage="trash" role="destructive" action={doClear} />
          <Text font={11} foregroundStyle={C.faint}>
            只删除本机缓存与趋势记录；论坛登录状态保存在系统网页容器中，可在系统设置里清除。
          </Text>
        </Section>

        <Section header={<Text fontWeight="semibold">说明</Text>}>
          <Text font={12} foregroundStyle={C.muted}>
            与 LDStatus Pro 油猴脚本同源：读取 connect 页面的信任级别要求（过去 100 天口径），在小组件里展示完成度与缺口。数据只保存在本机，不上传任何服务器。
          </Text>
        </Section>
      </List>
    </NavigationStack>
  )
}

async function run() {
  try {
    await Navigation.present(<Main />)
  } catch (e) {
    try {
      await Dialog.alert({ title: "LDStatus 启动失败", message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e) })
    } catch {}
  }
  Script.exit()
}

run()
