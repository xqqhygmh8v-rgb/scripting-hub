import {
  Button, HStack, Navigation, NavigationStack, Script, ScrollView, Spacer, Text, VStack, Widget, useEffect, useMemo, useState,
} from "scripting"
import { Gallery, PreviewSelection } from "./lib/gallery"
import { scrollPhaseChanged } from "./lib/renderQueue"
import { sampleData } from "./lib/sample"
import type { Surface } from "./lib/appearance"
import { SERIES } from "./lib/layout"
import { AppearanceControls } from "./lib/controls"
import { DEFAULTS, loadSettings, selectStyle } from "./lib/settings"
import { GoalSettings } from "./lib/goalSettings"
import { DEFAULT_GOALS, loadGoals, normalizeGoals } from "./lib/goals"
import type { DailyGoals } from "./lib/goals"
import { axisLabels, formatInt, loadFitnessData, sleepText, recentDates, widgetHealth } from "./lib/core"
import type { FitnessData } from "./lib/core"
import { readTodayCache, loadWidgetData } from "./lib/widgetData"

const SOURCE_LABEL = {
  health: "Apple 健康",
  mixed: "Apple 健康与本地缓存",
  cache: "本地缓存",
  empty: "暂无可用记录",
}

function WeekDetails({ data }: { data: FitnessData }) {
  const dates = axisLabels(data.days)
  const column = (header: string, cells: string[]) => (
    <VStack spacing={5}>
      <Text font={12} bold>{header}</Text>
      {cells.map((value, i) => <Text key={dates[i]} font={12} lineLimit={1}>{value}</Text>)}
    </VStack>
  )
  const values = SERIES.map(series => data.days.map(day => {
    const n = day[series.key]
    if (n == null) return "—"
    return series.key === "sleepMinutes" ? sleepText(n) : formatInt(n)
  }))
  return (
    <VStack spacing={8}>
      <Text font="subheadline" bold>近七天明细</Text>
      <HStack spacing={3}>
        {column("日期", dates)}
        <Spacer />
        {column("步数", values[0])}
        <Spacer />
        {column("睡眠", values[1])}
        <Spacer />
        {column("饮水 (mL)", values[2])}
      </HStack>
    </VStack>
  )
}


// Explicit sample-only diagnostic. Measures view callbacks after choosing a
// design programmatically, not touch latency or the display refresh rate.
function timeSample(selection:PreviewSelection) {
  const results: Record<string,string|number>[] = []
  let start=0
  let index=0
  const ids=["U1","U2","U1","U2","U1","U2"]
  selection.trace=(id,phase)=>{
    const row=results[index-1]
    if (row?.style===id && row[phase]===undefined) row[phase]=Date.now()-start
  }
  function next() {
    if (index===ids.length) {
      console.log("FitnessSwitch "+JSON.stringify(results))
      return
    }
    const id=ids[index++]
    results.push({style:id})
    start=Date.now()
    selection.chooseStyle(id)
    timer=setTimeout(next,index===1 ? 1200 : 350)
  }
  let timer=setTimeout(next,1300)
  return ()=>{ clearTimeout(timer); selection.trace=undefined }
}

// Keep health progress in its own small view. In particular, changing the
// loading state must not rebuild the appearance controls or re-render cards.
const READ_HINT_MS=5000
type ReadStatusKind="idle"|"reading"|"slow"|"done"|"cache"|"empty"|"pro"|"unavailable"|"error"|"queued"
type ReadMode="today"|"history"
const readNote:Record<ReadStatusKind,string> = {
  idle:"数据按系统时机更新。",reading:"正在读取最新健康数据，外观可继续编辑。",
  slow:"读取耗时较长，目前保留已有数据。本轮结束前不重复读取，可继续编辑外观。",
  done:"健康数据已更新。",cache:"未取得更新的健康数据，保留已有显示。",
  empty:"暂无可用健康记录。",pro:"需要 Scripting PRO 才能读取健康数据。",
  unavailable:"当前设备的健康数据暂不可用。",error:"读取失败，已有数据已保留，可以重试。",
  queued:"今日读取结束后加载七天明细。",
}

function HealthReadStatus({accept}:{accept:(next:FitnessData)=>void}) {
  const [job] = useState(()=>({mounted:false,pending:null as ReadMode|null, expanded:false,
    historyWanted:false, historyFetched:false, historyData:undefined as FitnessData|undefined, phase:"idle" as ReadStatusKind,
    startedToday:false, automatic:undefined as number|undefined,hint:undefined as number|undefined}))
  const [status,setStatus]=useState<ReadStatusKind>("idle")
  const [historyStatus,setHistoryStatus]=useState<ReadStatusKind>("idle")
  const [busy,setBusy]=useState<ReadMode|null>(null)
  const [expanded,setExpanded]=useState(false)
  const [history,setHistory]=useState<FitnessData|null>(null)
  function report(mode:ReadMode,value:ReadStatusKind) {
    job.phase=value
    if (!job.mounted) return
    if (mode==="today") setStatus(value)
    else if (job.expanded) setHistoryStatus(value)
  }
  function advanceHistory() {
    if (job.mounted && job.expanded && job.historyWanted) {
      job.historyWanted=false
      void start("history")
    }
  }
  async function start(mode:ReadMode, automatic=false) {
    if (!job.mounted || mode==="history" && !job.expanded) return
    clearTimeout(job.automatic)
    job.automatic=undefined
    if (job.pending) return
    if (mode==="today") job.startedToday=true
    try {
      if (!Script.hasFullAccess()) {report(mode,"pro");advanceHistory();return}
      if (typeof Health==="undefined" || !Health.isHealthDataAvailable) {report(mode,"unavailable");advanceHistory();return}
    } catch {report(mode,"unavailable");advanceHistory();return}
    job.pending=mode
    setBusy(mode)
    report(mode,"reading")
    job.hint=setTimeout(()=>{
      if (job.pending && job.mounted) report(mode,"slow")
    },READ_HINT_MS)
    // Native promises cannot be cancelled. The app's single-flight guard
    // remains until all native reads settle, even after showing a wait hint.
    // Only opening the optional history section starts the 7-day reader.
    try {
      const next=mode==="today" ? await loadWidgetData(true,{force:!automatic,budgetMs:null}) : await loadFitnessData()
      if (!job.mounted) return
      if (mode==="today") accept(next)
      else {
        job.historyFetched=next.source==="health" || next.source==="mixed"
        job.historyData=next
        if (job.expanded) setHistory(next)
      }
      // Automatic cache reuse is a successful, fast startup, not an error.
      report(mode,next.source==="empty" ? "empty" : next.source==="cache" ? automatic ? "idle" : "cache" : "done")
    } catch {report(mode,"error")}
    finally {
      clearTimeout(job.hint)
      job.hint=undefined
      job.pending=null
      if (job.mounted) {
        setBusy(null)
        advanceHistory()
      }
    }
  }
  function toggleHistory() {
    if (!job.mounted) return
    if (job.expanded) {
      job.expanded=false
      job.historyWanted=false
      setExpanded(false)
      return
    }
    job.expanded=true
    setExpanded(true)
    setHistory(job.historyData??widgetHealth.readCache(recentDates()))
    if (job.pending==="history") {
      setHistoryStatus(job.phase)
      return
    }
    if (job.historyFetched) {setHistoryStatus("done"); return}
    if (!job.startedToday || job.pending==="today") {
      // Never launch today's and seven-day native transactions simultaneously.
      job.historyWanted=true
      setHistoryStatus("queued")
      if (!job.startedToday) void start("today",true)
    } else void start("history")
  }
  useEffect(()=>{
    job.mounted=true
    // Yield the first render; a locked phone or slow Health query must not
    // prevent the navigation UI from opening.
    job.automatic=setTimeout(()=>{job.automatic=undefined;void start("today",true)},80)
    return ()=>{
      job.mounted=false
      job.historyWanted=false
      clearTimeout(job.automatic)
      clearTimeout(job.hint)
    }
  },[job])
  const title=busy==="history" ? "正在读取七天明细…" :
    status==="slow" ? "本轮读取尚未结束" : status==="reading" ? "读取中…" : "读取健康数据"
  return <VStack spacing={8} alignment="leading">
    <Button title={title} action={()=>start("today")} disabled={busy!==null} />
    <Text font="footnote" foregroundStyle="secondaryLabel">{readNote[status]}</Text>
    <Button title={expanded ? "收起最近七天明细" : "查看最近七天明细"} action={toggleHistory} />
    {expanded && history && <VStack spacing={6}>
      <WeekDetails data={history} />
      {history.updatedAt>0 && <Text font="footnote" foregroundStyle="secondaryLabel">七天明细时间：{new Date(history.updatedAt).toLocaleString()}</Text>}
      <Text font="footnote" foregroundStyle="secondaryLabel">{readNote[historyStatus]}七天明细单独读取，不覆盖今日预览。</Text>
      <Button title="更新最近七天明细" disabled={busy!==null} action={()=>start("history")} />
    </VStack>}
  </VStack>
}

function SampleHistory({data}:{data:FitnessData}) {
  const [expanded,setExpanded]=useState(false)
  return <VStack spacing={6}>
    <Button title={expanded ? "收起最近七天明细" : "查看最近七天明细"} action={()=>setExpanded(v=>!v)} />
    {expanded && <WeekDetails data={data} />}
  </VStack>
}

// A chart's pixels depend on today's values + bins, not the last-read timestamp
// or six historic day totals. Avoid invalidating all three preview surfaces
// if only the week details or timestamp changed.
function sameCharts(a:FitnessData,b:FitnessData) {
  const x=a.days[a.days.length-1],y=b.days[b.days.length-1]
  if (!x || !y || x.date.getTime()!==y.date.getTime()) return false
  for (const key of ["steps","sleepMinutes","waterMl"] as const) {
    if (x[key]!==y[key] || a.bins[key].length!==b.bins[key].length ||
      a.bins[key].some((v,i)=>v!==b.bins[key][i])) return false
  }
  return true
}

type PreviewProps={ initial:FitnessData; sampleOnly:boolean; sampleFilter?:"all"|Surface }
function DataPanels({initial,sampleOnly,sampleFilter,selection,goals}:PreviewProps & {selection:PreviewSelection; goals:DailyGoals}) {
  const [snapshot,setSnapshot] = useState(()=>({data:initial,charts:initial}))
  const {data,charts} = snapshot
  const display = useMemo(() => ({ ...charts, goals }), [charts, goals])
  function accept(next:FitnessData) {
    setSnapshot(previous=>{
      const oldDay=previous.data.days[previous.data.days.length-1]
      const newDay=next.days[next.days.length-1]
      if (!newDay || oldDay && (newDay.date<oldDay.date ||
        newDay.date.getTime()===oldDay.date.getTime() && next.updatedAt<previous.data.updatedAt)) return previous
      return {data:next,charts:sameCharts(previous.charts,next)?previous.charts:next}
    })
  }
  const lastRead = data.updatedAt ? new Date(data.updatedAt) : null
  const stamp = lastRead
    ? `${lastRead.getMonth() + 1}月${lastRead.getDate()}日 ${String(lastRead.getHours()).padStart(2, "0")}:${String(lastRead.getMinutes()).padStart(2, "0")}`
    : ""
  return <VStack spacing={14}>
    <Gallery selection={selection} data={display} caption={sampleOnly ? "Eve’s daily" : (Script.widgetParameter || Widget.parameter)} sampleOnly={sampleOnly} initialFilter={sampleFilter} />
          <Text font="footnote" foregroundStyle="secondaryLabel">
            步数和睡眠每半小时统计一次，留白样式将相邻睡眠时段合并成条。睡眠图中，昨晚零点前的部分在右端，今天凌晨的部分在左端。圆点表示该小时有饮水记录。
          </Text>
          <Text font="footnote" foregroundStyle="secondaryLabel">
            {sampleOnly ? "示例数据（非个人记录）" : SOURCE_LABEL[data.source]}。步数和饮水从今天零点累计，昨夜睡眠已扣除清醒时间。
          </Text>
          {sampleOnly && <Text font="footnote" foregroundStyle="secondaryLabel">示例预览不申请权限，也不刷新桌面小组件。</Text>}
          {stamp ? (
            <Text font="footnote" foregroundStyle="secondaryLabel">
              {data.source === "cache" ? "缓存时间 " : "上次读取 "}{stamp}
            </Text>
          ) : null}
    {sampleOnly ? <SampleHistory data={data} /> : <HealthReadStatus accept={accept} />}
  </VStack>
}

function Preview({initial,sampleOnly,sampleFilter}:PreviewProps) {
  const [goals, setGoals] = useState<DailyGoals>(() => {
    if (!sampleOnly) return loadGoals()
    const demo = Script.queryParameters?.fitnessAppearanceGoals
    try { return demo ? normalizeGoals(JSON.parse(demo)) : DEFAULT_GOALS }
    catch { return DEFAULT_GOALS }
  })
  const [selection] = useState(() => new PreviewSelection(sampleOnly
    ? selectStyle(DEFAULTS, Script.queryParameters?.fitnessAppearanceStyle ?? DEFAULTS.style) : loadSettings()))
  useEffect(()=>{
    if (sampleOnly && Script.queryParameters?.fitnessSwitchTiming==="U1-U2") return timeSample(selection)
    if (sampleOnly && sampleFilter !== "all") {
      selection.trace = (_,phase) => {
        if (phase === "drawMs") console.log("STUDIO_PREVIEWS_READY")
      }
      return () => { selection.trace = undefined }
    }
  },[selection,sampleOnly,sampleFilter])
  const panel = sampleOnly ? Script.queryParameters?.fitnessAppearancePanel : undefined
  return (
    <NavigationStack>
      <ScrollView onScrollPhaseChange={scrollPhaseChanged}>
        <VStack spacing={14} padding={16}>
          {panel!=="previews" && <GoalSettings goals={goals} onSave={setGoals}
            initiallyEditing={panel==="goals"} sampleOnly={sampleOnly} />}
          {panel!=="previews" && panel!=="goals" && <AppearanceControls initialPanel={panel === "families" || panel === "favorites" ? panel : "styles"} selection={selection} sampleOnly={sampleOnly} />}
          <DataPanels goals={goals} initial={initial} sampleOnly={sampleOnly} sampleFilter={sampleFilter} selection={selection} />
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}

async function run() {
  const sampleOnly = Script.queryParameters?.fitnessAppearancePreview === "sample"
  const requestedFilter = sampleOnly ? Script.queryParameters?.fitnessAppearanceSurface : undefined
  const sampleFilter = requestedFilter === "standard" || requestedFilter === "transparent" || requestedFilter === "blur" || requestedFilter === "all" ? requestedFilter : "standard"
  const initial = sampleOnly ? sampleData() : readTodayCache(true)
  await Navigation.present(<Preview initial={initial} sampleOnly={sampleOnly} sampleFilter={sampleFilter} />)
  Script.exit()
}

run()
