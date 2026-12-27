import { Glyph, SectionSurface, useLook, FormList } from "./lab-visual"
import { ShopEntryPage, shopToolbar } from "./lab-shop-entry"
import { storeIndex } from "./lab-list"
import {
  AbortController, Button, GeometryReader, HStack, Image, LazyVGrid, LazyVStack, Navigation, NavigationStack,
  Picker, ProgressView, Rectangle, ScrollView, Section, Spacer, Text, VStack, useEffect, useMemo, useRef, useState,
} from "scripting"
import { loadSettings } from "./storage"
import { HOLIDAY_IDS, holidayLabel, holidayMode, isHolidayId } from "./holiday-themes"
import { autoTheme } from "./holiday-window"
import {
  cachedShopCatalog, checkShopUpdates, hasHolidaySet, installShopItem, installedItem, loadShopCatalog,
  loadShopCovers, shopPreview, removeShopItem, type ShopItem, type ShopProgress,
} from "./lab-remote"
import {
  applyLabTheme, forgetLabTheme, labCover, labName, labPresentation, labSettings, labThemeLabel, resetLabTheme, setLabAuto,
} from "./lab-settings"
import { LabPreview } from "./lab-board"

declare const Dialog: {
  confirm(options: { title: string; message: string; cancelLabel: string; confirmLabel: string }): Promise<boolean>
}

type Options = ReturnType<typeof labPresentation>
type Tab = "daily" | "holiday" | "installed"
type Offer = { item: ShopItem; local: ReturnType<typeof installedItem>; update: boolean }
const bundle = "holiday-set"
const canCancel = (stage?: string) => !!stage && ["下载中", "写入中", "切换备用线路", "备用接口读取中"].includes(stage)

function appliedMessage(holiday: boolean) {
  if (holiday) return "已启用节日优先"
  const preference = holidayMode(loadSettings())
  let active = preference === "auto" ? null : preference
  if (preference === "auto") {
    try { active = autoTheme(new Date())?.id ?? null } catch {}
  }
  return active && installedItem(active) ? "已设为日常，节日优先" : "已应用主题"
}

function newer(next: string, current: string) {
  const a = next.split(".").map(Number), b = current.split(".").map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const delta = (a[i] ?? 0) - (b[i] ?? 0)
    if (delta) return delta > 0
  }
  return false
}

function offerFor(item: ShopItem, checkDisk = true): Offer {
  const local = checkDisk ? installedItem(item.id) : null
  return { item, local, update: !!local && newer(item.version, local.version) }
}

// 只比较预览实际生效的主题。节日场景随整套安装，不能拿单个场景的版本来比较。
export function useThemeUpdate(themeId: string | undefined, revision: number) {
  const id = !themeId || /^local-[a-f0-9]{32}$/.test(themeId) ? "" : isHolidayId(themeId) ? bundle : themeId
  const [checked, setChecked] = useState(0)
  useEffect(() => {
    if (!id) return
    let current = true
    void checkShopUpdates().then(fresh => {
      if (current && fresh) setChecked(n => n + 1)
    })
    return () => { current = false }
  }, [id, revision])
  return useMemo(() => {
    if (!id) return false
    const item = cachedShopCatalog(storeIndex).items.find(t => t.id === id)
    return !!item && offerFor(item).update
  }, [id, revision, checked])
}

const featured = "精选"
const pageSize = 12
const groupOf = (item: ShopItem) => item.id === bundle ? "节日" : item.group?.trim() || featured

type Order = "published" | "updated" | "name"
const orderNames = {published:"最新发布",updated:"最近更新",name:"按名称"}
const all = "全部"
const tagsOf = (item: ShopItem) => item.browse?.categories.length ? item.browse.categories :
  [groupOf(item) === "车况联动" ? "动漫插画" : groupOf(item)]

// 分类和远端封面分开。按原始目录顺序稳定处理同期上架的主题。
function catalogIndex(items: ShopItem[]) {
  const byId = new Map<string, ShopItem>()
  const daily: ShopItem[] = []
  const tags = new Map<string,number>()
  for (const item of items) {
    if (item.id !== bundle && (item.kind !== "daily" || isHolidayId(item.id))) continue
    byId.set(item.id,item)
    if (item.id === bundle) continue
    daily.push(item)
    for (const tag of tagsOf(item)) if (tag !== all) tags.set(tag,(tags.get(tag) ?? 0)+1)
  }
  const categories = [all,...Array.from(tags.keys()).sort((a,b) =>
    tags.get(b)! - tags.get(a)! || a.localeCompare(b, "zh-Hans"))]
  return {byId,daily,categories}
}
function selection(daily: ShopItem[], category:string, query:string, order:Order) {
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return daily.filter(item => {
    const tags=tagsOf(item)
    if (category!==all && !tags.includes(category)) return false
    if (!words.length) return true
    const haystack=[labName(item),item.id,...tags,item.browse?.keywords].join(" ").toLowerCase()
    return words.every(word => haystack.includes(word))
  }).sort((a,b) => order==="name" ? a.name.localeCompare(b.name,"zh-Hans") :
    (b.browse?.[order] ?? 0) - (a.browse?.[order] ?? 0))
}
function pageOf<T>(list: T[], requested:number) {
  const pages=Math.max(1,Math.ceil(list.length/pageSize))
  const page=Math.max(0,Math.min(requested,pages-1))
  return {items:list.slice(page*pageSize,(page+1)*pageSize),page,pages}
}

function installedOffer(id: string, byId: Map<string, ShopItem>): Offer | null {
  const local = installedItem(id)
  if (!local) return null
  // 离线时即便目录未收录该项，也允许继续使用及移除。
  const item: ShopItem = byId.get(id) ?? {
    id, name: local.name, kind: id === bundle ? "holiday" : "daily",
    version: local.version, sha256: "", url: "", bytes: 0,
  }
  return { item, local, update: newer(item.version, local.version) }
}

function bytes(n: number) {
  return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB"
}
function versionText({ item, local, update }: Offer) {
  if (update && local) return `可更新 · ${local.version} → ${item.version}`
  if (local) return "已下载 · " + local.version
  return item.bytes > 0 ? `${item.version} · ${bytes(item.bytes)}` : item.version
}

// 列表只展示下载状态或体积，具体版本和升级前后的版本号留在详情页。
function summaryText({ item, local, update }: Offer) {
  if (update) return "可更新"
  if (local) return "已下载"
  return item.bytes > 0 ? bytes(item.bytes) : ""
}

function coverPath(item: ShopItem, scene: string) {
  return labCover(scene === item.id ? item : { ...item, id: scene })
}
function Cover({ path, height }: { path: string | null; height: number }) {
  const ui = useLook()
  return path ? (
    <Image filePath={path} resizable scaleToFit frame={{ maxWidth: height * 338 / 158, minHeight: height, maxHeight: height }}
      clipShape={{ type: "rect", cornerRadius: Math.min(19, height * .15), style: "continuous" }} />
  ) : (
    <VStack frame={{ maxWidth: height * 338 / 158, minHeight: height, maxHeight: height }} background={ui.panel} clipShape={ui.insetShape}>
      <Image systemName="photo" font="title2" foregroundStyle={ui.muted} />
    </VStack>
  )
}

function DownloadStatus({ value }: { value: ShopProgress }) {
  const ui = useLook()
  if (!value.total && value.fraction < 1) {
    return <HStack spacing={9} accessibilityLabel={value.stage}>
      <ProgressView />
      <Text font="subheadline">{value.stage}</Text>
    </HStack>
  }
  const ratio = Math.max(0, Math.min(value.fraction, 1))
  return (
    <VStack spacing={8} alignment="leading" accessibilityLabel={value.stage + " " + Math.floor(ratio * 100) + "%"}>
      <HStack>
        <Text font="subheadline" fontWeight="semibold" foregroundStyle={ratio === 1 ? ui.good : ui.ink}>{value.stage}</Text>
        <Spacer />
        <Text font="subheadline" fontWeight="bold" monospacedDigit>{Math.floor(ratio * 100) + "%"}</Text>
      </HStack>
      <ProgressView value={ratio} total={1} progressViewStyle="linear" tint={ui.accent}
        frame={{ maxWidth: Infinity }} accessibilityHidden />
      {value.total > 0 && ratio < 1 ? <Text font="footnote" foregroundStyle={ui.muted}>
        {bytes(value.received) + " / " + bytes(value.total)}
      </Text> : null}
    </VStack>
  )
}

function ThemeDetail({ item, initialScene, finish }: {
  item: ShopItem; initialScene: string; finish: () => void
}) {
  const ui = useLook()
  const dismiss = Navigation.useDismiss()
  const holiday = item.id === bundle
  const author = item.author?.trim(), source = item.source?.trim()
  const [scene, setScene] = useState(initialScene)
  const presentation = useMemo(() => labPresentation(item.id), [item.id])
  const [mode, setMode] = useState<Options["mode"]>(presentation.mode)
  const [layout, setLayout] = useState<Options["layout"]>(presentation.layout)
  const forcedDark = useMemo(() => loadSettings().alwaysDarkBackground === true, [])
  const [small, setSmall] = useState(false)
  const [offer, setOffer] = useState(() => offerFor(item))
  const [working, setWorking] = useState(false)
  const [progress, setProgress] = useState<ShopProgress | null>(null)
  const [error, setError] = useState("")
  const [coverRevision, setCoverRevision] = useState(0)
  const pending = useRef(false)
  const visible = useRef(true)
  const transfer = useRef<{ controller: AbortController; stage: string } | null>(null)
  const { update, local } = offer
  const applied = progress?.fraction === 1
  const available = useMemo(() => !!local && (!holiday || hasHolidaySet()), [offer])
  const cover = useMemo(() => update ? shopPreview(scene) : available ? null : coverPath(item, scene), [update, available, scene, coverRevision])
  const [viewLocal, setViewLocal] = useState(false)
  const showDownloaded = available && (!update || viewLocal || !cover || applied)
  const fixedPalette = !item.engine && item.group === "车况联动" && !small && layout === "signature"
  useEffect(() => {
    if ((available && !update) || cover) return
    let active = true
    void loadShopCovers(groupOf(item)).then(() => { if (active) setCoverRevision(n => n + 1) }).catch(() => {})
    return () => { active = false }
  }, [scene, available, update])
  const action = holiday ? "启用节日优先" : "使用主题"
  const button = update ? "更新并" + action : available ? action : "下载并" + action
  const cancel = () => {
    const task = transfer.current
    if (!task || !canCancel(task.stage) || task.controller.signal.aborted) return
    task.stage = "正在取消"
    task.controller.abort()
    setProgress(p => p && { ...p, stage: "正在取消" })
  }

  const run = async (operation: "apply" | "local" | "remove") => {
    if (pending.current || !visible.current) return
    pending.current = true
    setWorking(true)
    setError("")
    try {
      if (operation === "remove") {
        const confirmed = await Dialog.confirm({
          title: holiday ? "移除节日套装？" : "移除「" + labName(item) + "」？",
          message: holiday ? "将移除整套节日主题，日常主题会保留。" : "将删除本机下载的这款主题，之后可重新下载。",
          cancelLabel: "取消", confirmLabel: "移除",
        })
        if (!confirmed || !visible.current) return
        removeShopItem(item.id, () => forgetLabTheme(item.id))
        dismiss()
        return
      }
      const download = !available || (update && operation !== "local")
      setProgress({ stage: download ? "准备下载" : "正在应用", fraction: 0, received: 0, total: 0 })
      if (download) {
        const task = { controller: new AbortController(), stage: "准备下载" }
        transfer.current = task
        const { signal } = task.controller
        await installShopItem(item, p => {
          if (!visible.current || signal.aborted || transfer.current !== task) return
          task.stage = p.fraction >= 1 ? "正在应用" : p.stage
          setProgress({ ...p, stage: task.stage, fraction: Math.min(.99, p.fraction) })
        }, () => {
          // 新版本已经可读，退出或设置写入失败必须交由安装器回滚。
          task.stage = "正在应用"
          if (!visible.current || signal.aborted) throw new Error("下载已取消")
          applyLabTheme(item, mode, layout)
        }, signal)
      } else applyLabTheme(item, mode, layout)
      if (!visible.current) return
      setProgress({ stage: appliedMessage(holiday), fraction: 1, received: 0, total: 0 })
    } catch (e) {
      if (!visible.current) return
      setProgress(null)
      if (!transfer.current?.controller.signal.aborted) {
        setError(e instanceof Error && e.message ? e.message : "操作未完成，请重试。")
      }
    } finally {
      transfer.current = null
      pending.current = false
      if (visible.current) {
        setOffer(offerFor(item))
        setWorking(false)
      }
    }
  }

  return (
    <FormList pageProps={{
      ...ui.page,
      navigationTitle: holiday ? "节日套装" : labName(item),
      navigationBarTitleDisplayMode: "inline",
      onAppear: () => {
        visible.current = true
        if (working && !pending.current) {
          setWorking(false)
          setProgress(null)
          setOffer(offerFor(item))
        }
      },
      onDisappear: () => {
        visible.current = false
        transfer.current?.controller.abort()
      },
      toolbar: shopToolbar(() => { finish(); dismiss() },
        <Button title="返回" systemImage="chevron.left" accessibilityLabel="返回商店" action={dismiss} disabled={working} />,
        working),
    }}>
      <Section>
        {holiday ? <Picker title="预览场景" value={scene} pickerStyle="menu"
          onChanged={(v: string) => { if (isHolidayId(v)) setScene(v) }}>
          {HOLIDAY_IDS.map(id => <Text key={id} tag={id}>{holidayLabel(id)}</Text>)}
        </Picker> : null}
        {update && cover && !applied ? (
          <Picker title="对照" pickerStyle="segmented" labelsHidden disabled={working}
            value={viewLocal?"local":"update"} onChanged={(value:string)=>setViewLocal(value==="local")}>
            <Text tag="update">新版封面</Text>
            <Text tag="local">已下载</Text>
          </Picker>
        ) : null}
        {update && !cover && !applied ? <Text font="footnote" foregroundStyle={ui.muted}>当前预览为已下载版本。</Text> : null}
        <VStack spacing={10} listRowBackground={<SectionSurface />}
          listRowInsets={{ leading: 14, trailing: 14, top: 12, bottom: 10 }}>
          {showDownloaded ? <VStack frame={{ maxWidth: 350 }}>
            <Picker label={<Text>预览尺寸</Text>} labelsHidden pickerStyle="segmented" disabled={working}
              value={small ? "small" : "medium"} onChanged={(value: string) => setSmall(value === "small")}>
              <Text tag="small">小号</Text>
              <Text tag="medium">中号</Text>
            </Picker>
          </VStack> : null}
          {showDownloaded ? (
            <VStack key={`${scene}-${local?.version}-${mode}-${layout}-${small}`} frame={{ maxWidth: small ? 164 : 350, minHeight: 164, maxHeight: 164 }}>
              <LabPreview id={scene} mode={mode} layout={layout} small={small} />
            </VStack>
          ) : <Cover path={cover} height={155} />}
          {!showDownloaded ? <Text font="footnote" foregroundStyle={ui.muted}>
            {cover ? "封面展示个性布局，下载后可预览所选布局。" : "封面暂不可用，下载后可预览所选布局。"}
          </Text> : null}
          <VStack spacing={5} frame={{maxWidth:350}}>
            <Picker title="布局" labelsHidden pickerStyle="segmented" disabled={working} value={layout}
              onChanged={(v: string) => {
                if (v !== "classic" && v !== "signature" && v !== "tires") return
                setLayout(v)
                setProgress(null)
              }}>
              <Text tag="classic">经典布局</Text>
              <Text tag="signature">个性布局</Text>
              <Text tag="tires">胎压布局</Text>
            </Picker>
            <HStack spacing={6} frame={{maxWidth:Infinity,minHeight:36}}>
              <Text font="footnote" foregroundStyle={ui.muted} lineLimit={2} minScaleFactor={0.85}>{versionText(offer)}</Text>
              <Spacer minLength={0}/>
              {showDownloaded && !fixedPalette ? <Picker title="外观" pickerStyle="menu" labelsHidden font="footnote" disabled={working} value={mode}
                onChanged={(v: string) => {
                  if (v !== "auto" && v !== "light" && v !== "dark") return
                  setMode(v)
                  setProgress(null)
                }}>
                <Text tag="auto">配色 · 自动</Text>
                <Text tag="light">配色 · 浅色</Text>
                <Text tag="dark">配色 · 深色</Text>
              </Picker> : null}
            </HStack>
          </VStack>
        </VStack>
        {showDownloaded && !fixedPalette && forcedDark && mode !== "dark" ?
          <Text font="footnote" foregroundStyle={ui.muted}>桌面组件已启用「始终使用深色背景」，可在「外观与组件」关闭。</Text> : null}
      </Section>
      <Section footer={holiday ? <Text font="footnote">节日整套安装。节后自动恢复日常外观，也可在「外观与组件」固定节日。</Text> : undefined}>
        {progress ? <DownloadStatus value={progress} /> : null}
        {working && canCancel(progress?.stage) ? (
          <Button title="取消下载" systemImage="xmark.circle" action={cancel} />
        ) : null}
        {error ? <Text font="footnote" foregroundStyle={ui.warning}>{error}</Text> : null}
        {!working && !applied ? (
          <Button title={error ? "重试 · " + button : button}
            systemImage={!available || update ? "arrow.down.circle.fill" : "checkmark.circle"}
            action={() => void run("apply")} fontWeight="semibold" controlSize="large" />
        ) : null}
        {update && available && !working && !applied ? (
          <Button title="使用已下载版本" systemImage="internaldrive" action={() => void run("local")} />
        ) : null}
      </Section>
      {local ? <Section>
        <Button title={holiday ? "移除节日套装" : "移除下载"} systemImage="trash" role="destructive" disabled={working} font="subheadline" tint="systemRed"
          action={() => void run("remove")} />
      </Section> : null}
      {author || source ? (
        <Section>
          <VStack alignment="leading" spacing={4} listRowBackground={<Rectangle fill="clear"/>}>
            {author ? <Text font="footnote" foregroundStyle={ui.muted}>作者 · {author}</Text> : null}
            {source ? <Text font="footnote" foregroundStyle={ui.muted}>来源 · {source}</Text> : null}
          </VStack>
        </Section>
      ) : null}
    </FormList>
  )
}

type Tile = { offer: Offer; scene: string; title: string; caption: string; cover: string | null; selected: boolean }

function ShopGrid({ tiles, width, open }: { tiles: Tile[]; width: number; open: (tile: Tile) => void }) {
  const ui = useLook()
  // 大屏使用偶数列，封面间的空隙处在中间。极窄的分屏保留一张完整封面。
  const count = width >= 672 ? 4 : width >= 304 ? 2 : 1
  const columns = Array.from({ length: count }, () => ({ size: { type: "flexible" as const }, spacing: 12 }))
  const height = Math.max(1, (width - 32 - 12 * (count - 1)) / count * 158 / 338)
  return (
    <LazyVGrid columns={columns} spacing={18}>
      {tiles.map(tile => (
        <Button key={tile.scene} buttonStyle="plain" action={() => open(tile)}
          accessibilityLabel={[tile.title, tile.caption, tile.selected ? "已选" : ""].join(" ")}>
          <VStack alignment="leading" spacing={7} contentShape="rect" frame={{ maxWidth: Infinity, alignment: "leading" }}>
            <Cover path={tile.cover} height={height} />
            <VStack alignment="leading" spacing={3}>
              <HStack spacing={4}>
                {!tile.caption && tile.selected ? <Image systemName="checkmark.circle.fill" font="caption" foregroundStyle={ui.good} /> : null}
                <Text font="subheadline" fontWeight="semibold" lineLimit={1} minScaleFactor={0.82}
                  foregroundStyle={ui.ink}>{tile.title}</Text>
              </HStack>
              {tile.caption ? <HStack spacing={4}>
                {tile.selected ? <Image systemName="checkmark.circle.fill" font="caption" foregroundStyle={ui.good} /> : null}
                <Text font="caption" lineLimit={1} foregroundStyle={tile.offer.update ? ui.accent : tile.selected ? ui.good : ui.muted}>
                  {tile.selected ? tile.offer.update ? "已选 · 可更新" : "已选" : tile.caption}
                </Text>
              </HStack> : null}
            </VStack>
          </VStack>
        </Button>
      ))}
    </LazyVGrid>
  )
}

function CategoryStrip({ names, selected, choose }: {
  names: string[]; selected: string; choose: (name: string) => void
}) {
  const ui = useLook()
  return (
    <ScrollView axes="horizontal">
      <HStack spacing={17}>
        {names.map(name => (
          <Button key={name} buttonStyle="plain" action={() => choose(name)}
            accessibilityLabel={name === selected ? name + "，已选" : name}>
            <VStack spacing={5} contentShape="rect" frame={{ minHeight: 44 }}>
              <Text font="subheadline" fontWeight={name === selected ? "bold" : "medium"}
                foregroundStyle={name === selected ? ui.accent : ui.muted}>{name}</Text>
              <Rectangle fill={name === selected ? ui.accent : "clear"} frame={{ width: 22, height: 3 }} clipShape="capsule" />
            </VStack>
          </Button>
        ))}
      </HStack>
    </ScrollView>
  )
}

function PageLinks({page,pages,go}:{page:number;pages:number;go:(page:number)=>void}) {
  const ui=useLook()
  return <HStack spacing={6} frame={{maxWidth:Infinity,minHeight:44}}>
    <Button title="上一页" disabled={page===0} action={()=>go(page-1)} font="subheadline"/>
    <Spacer minLength={0}/>
    <Picker title="跳转到" labelsHidden pickerStyle="menu" value={page} font="subheadline" tint={ui.accent}
      accessibilityLabel={"第" + (page + 1) + "页，共" + pages + "页，跳转到"}
      onChanged={(next:number)=>go(next)}>
      {Array.from({length:pages},(_,i)=><Text key={i} tag={i} monospacedDigit lineLimit={1} minScaleFactor={0.8}>{(i+1)+"/"+pages}</Text>)}
    </Picker>
    <Spacer minLength={0}/>
    <Button title="下一页" disabled={page===pages-1} action={()=>go(page+1)} font="subheadline"/>
  </HStack>
}

function ThemeShop({ initial }: { initial: Tab }) {
  const ui = useLook()
  const dismiss = Navigation.useDismiss()
  const [tab, setTab] = useState<Tab>(initial)
  const [category, setCategory] = useState(all)
  const [order,setOrder]=useState<Order>("published")
  const [dailyPage,setDailyPage]=useState(0)
  const [updatesOnly,setUpdatesOnly]=useState(false)
  const [query, setQuery] = useState("")
  const [installedPage, setInstalledPage] = useState(0)
  const [coverRevision, setCoverRevision] = useState(0)
  const [coverRetry, setCoverRetry] = useState(0)
  const [checkedGroup, setCheckedGroup] = useState("")
  const [catalog, setCatalog] = useState(() => cachedShopCatalog(storeIndex))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [revision, setRevision] = useState(0)
  const busy = useRef(false)
  const fetching = useRef(false)
  const active = useRef(true)
  const close = () => {
    active.current = false
    dismiss()
  }
  const sync = () => setRevision(n => n + 1)
  const refresh = async () => {
    if (!active.current || fetching.current) return
    fetching.current = true
    setLoading(true)
    setError("")
    try {
      const next = await loadShopCatalog()
      if (!active.current) return
      if (next.items.length) setCatalog(next)
      if (!next.online && !next.items.length) setError("目录暂不可用，轻点刷新重试。")
    } catch {
      if (active.current) setError("目录更新失败，仍可使用本地主题。")
    } finally {
      fetching.current = false
      if (active.current) setLoading(false)
    }
  }
  useEffect(() => {
    // 第一帧只显示缓存目录的文字，图片和安装记录在下一轮读取。
    active.current = true
    const timer = setTimeout(() => { if (active.current) { sync(); void refresh() } }, 0)
    return () => { active.current = false; clearTimeout(timer) }
  }, [])
  const ready = revision > 0
  const options = useMemo(() => labSettings(), [revision])
  const fixed = useMemo(() => ready && options.installed.includes(bundle) ? holidayMode(loadSettings()) : null, [revision])
  const label = useMemo(() => ready ? labThemeLabel() : "当前主题", [revision])
  const index = useMemo(() => catalogIndex(catalog.items), [catalog])
  const current=index.categories.includes(category)?category:all
  const keyword=tab==="daily"?query.trim():""
  const results=useMemo(()=>selection(index.daily,current,keyword,order),[index,current,keyword,order])
  const installedIds = useMemo(() => Array.from(new Set(options.installed)).filter(id => !isHolidayId(id) && !/^local-[a-f0-9]{32}$/.test(id)), [options])
  const downloads=useMemo(()=>{
    if (!ready || tab!=="installed") return []
    return installedIds.map(id=>installedOffer(id,index.byId)).filter((o):o is Offer=>!!o)
  },[index,installedIds,ready,tab])
  const updates=downloads.filter(o=>o.update)
  const daily=pageOf(results,dailyPage)
  const installed=pageOf(updatesOnly?updates:downloads,installedPage)
  const {page,pages}=tab==="installed"?installed:daily
  const offers = useMemo(() => {
    if (tab === "daily") return daily.items.map(item=>offerFor(item,ready))
    if (tab === "holiday") {
      const item = index.byId.get(bundle)
      const pack = item ? offerFor(item, ready) : ready ? installedOffer(bundle, index.byId) : null
      return pack ? [pack] : []
    }
    return installed.items
  }, [index, current, page, tab, revision, keyword, order, updatesOnly])
  const pack = tab === "holiday" ? offers[0] : undefined
  const tiles = useMemo<Tile[]>(() => {
    const make = (offer: Offer, scene: string, child: boolean): Tile => {
      const { item } = offer
      const holiday = item.id === bundle
      return {
        offer, scene,
        title: child && isHolidayId(scene) ? holidayLabel(scene) : holiday ? "节日套装" : labName(item),
        caption: child ? "" : summaryText(offer),
        cover: ready ? (offer.update ? shopPreview(scene) : null) ?? coverPath(item, scene) : null,
        selected: holiday ? (child ? fixed === scene : fixed !== null) : options.daily === item.id,
      }
    }
    if (pack) return HOLIDAY_IDS.map(scene => make(pack, scene, true))
    return offers.map(o => make(o, o.item.id === bundle ? "firstday" : o.item.id, false))
  }, [offers, pack, coverRevision, options, fixed, ready])

  // 一页可跨多个封面包。只读可见的组，换页或退出后忽略过期的回调。
  const groups=ready && tab!=="installed" ? [...new Set(offers.map(o=>groupOf(o.item)))] : []
  const coverGroup=groups.length?JSON.stringify(groups):""
  useEffect(() => {
    setCheckedGroup("")
    if (!coverGroup) return
    let currentRequest=true
    const timer=setTimeout(async()=>{
      for (const group of groups) {
        try { await loadShopCovers(group) } catch {}
        if (!active.current || !currentRequest) return
        setCoverRevision(n=>n+1)
      }
      setCheckedGroup(coverGroup)
    },90)
    return ()=>{currentRequest=false;clearTimeout(timer)}
  },[coverGroup,catalog,coverRetry])
  const missing=coverGroup && checkedGroup===coverGroup && tiles.some(tile=>!tile.cover)
  const open = async (item: ShopItem, scene: string = item.id) => {
    if (busy.current) return
    busy.current = true
    let finished = false
    try {
      // 列表中的每个主题仅含静图，不预先创建详情的车辆与渲染视图。
      await Navigation.present({ element: <NavigationStack>
        <ThemeDetail item={item} initialScene={scene} finish={() => { finished = true }} />
      </NavigationStack>, newWindow: false, modalPresentationStyle: "overFullScreen" })
      if (finished) close()
      else sync()
    } catch {
      setError("无法打开主题详情，请重试。")
    } finally { busy.current = false }
  }
  const change = async (action: "auto" | "off" | "reset") => {
    if (busy.current || !active.current) return
    busy.current = true
    try {
      if (action === "reset") {
        const accepted = await Dialog.confirm({
          title: "恢复默认外观？",
          message: "将停用当前主题，关闭节日优先，并重置主题布局和配色。已下载的主题会保留。",
          cancelLabel: "取消", confirmLabel: "恢复默认",
        })
        if (!accepted || !active.current) return
      }
      setError("")
      if (action === "auto" && !hasHolidaySet()) {
        const accepted = await Dialog.confirm({
          title: "节日优先", message: "本机还没有节假日主题，是否前往主题商店下载？",
          cancelLabel: "取消", confirmLabel: "前往下载",
        })
        if (accepted && active.current) setTab("holiday")
      } else if (action === "reset") resetLabTheme()
      else setLabAuto(action === "auto")
      if (active.current) sync()
    } catch (e) {
      if (active.current) setError(e instanceof Error && e.message ? e.message : "操作失败，请重试。")
    } finally {
      busy.current = false
    }
  }
  const source = loading ? "后台刷新中" : catalog.online ? "已更新" : "本机目录"
  return (
    <VStack {...ui.page} spacing={0} frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      navigationTitle="主题商店" navigationBarTitleDisplayMode="inline"
      toolbar={shopToolbar(close,
        <Button title="刷新" systemImage="arrow.clockwise" accessibilityLabel="刷新主题目录"
          disabled={loading} action={() => void refresh()} />)}>
      <GeometryReader>
        {({ size }) => {
          if (!(size.width > 32 && size.height > 0 && Number.isFinite(size.width) && Number.isFinite(size.height))) return <VStack />
          const width = Math.min(1060, size.width)
          const categories = tab === "daily" && index.categories.length > 1
          const holidayControl = (
            <Picker title="节日优先" labelsHidden pickerStyle="menu" font="subheadline"
              value={fixed === null ? "off" : fixed === "auto" ? "auto" : "fixed"}
              onChanged={(value: string) => {
                if (value === "auto" || value === "off") void change(value)
              }}>
              <Text tag="auto">节日优先 · 自动</Text>
              <Text tag="off">节日优先 · 关闭</Text>
              {fixed && fixed !== "auto" ? <Text tag="fixed">节日已固定</Text> : null}
            </Picker>
          )
          return (
            <ScrollView key={tab+"-"+(tab==="holiday"?0:page)} frame={size} scrollDismissesKeyboard="interactively"
              searchable={tab === "daily" ? {
                placement: "navigationBarDrawerAutomaticDisplay", prompt: "搜索名称、角色或分类",
                value: query, onChanged: (q:string)=>{setQuery(q);setDailyPage(0);if(q.trim())setCategory(all)},
              } : undefined}>
              <VStack spacing={0} frame={{ maxWidth: Infinity }}>
                <VStack alignment="leading" spacing={10} frame={{ width: width - 32, alignment: "leading" }}
                  padding={{ top: 4, bottom: 28 }}>
                  <HStack spacing={8} frame={{ maxWidth: Infinity, minHeight: 44 }}>
                    <Glyph name="paintpalette.fill" />
                    <Text font="headline" lineLimit={2} minScaleFactor={0.85}>{label}</Text>
                    <Spacer />
                    <Button title="恢复默认" action={() => void change("reset")} font="subheadline" layoutPriority={1} />
                  </HStack>
                  <Picker pickerStyle="segmented" label={<Text>主题分类</Text>} labelsHidden value={tab}
                    onChanged={(value: string) => {
                      if (value === "daily" || value === "holiday" || value === "installed") {
                        if (value !== "daily" && query) { setQuery(""); setDailyPage(0) }
                        setTab(value)
                      }
                    }}>
                    <Text tag="daily">日常</Text>
                    <Text tag="holiday">节日</Text>
                    <Text tag="installed">已下载</Text>
                  </Picker>
                  {categories ? <CategoryStrip names={index.categories} selected={current}
                    choose={tag=>{setCategory(tag);setDailyPage(0)}} /> : null}
                  <HStack spacing={6} frame={{maxWidth:Infinity,minHeight:38}}>
                    <Text font="footnote" foregroundStyle={ui.muted} lineLimit={1} minScaleFactor={.8}>
                      {tab==="daily"?("共 "+results.length+" 款"+(pages>1?" · "+(page+1)+"/"+pages:"")):
                       tab==="installed"?"已下载 "+downloads.length+" 款":source}
                    </Text>
                    <Spacer minLength={0}/>
                    {tab==="daily"?<Picker title="排序方式" systemImage="arrow.up.arrow.down" labelsHidden
                      pickerStyle="menu" value={order} font="subheadline"
                      onChanged={(value:string)=>{if(value==="published"||value==="updated"||value==="name"){setOrder(value);setDailyPage(0)}}}>
                      {(["published","updated","name"] as const).map(k=><Text key={k} tag={k}>{orderNames[k]}</Text>)}
                    </Picker>:tab==="holiday"?holidayControl:
                      updatesOnly||updates.length?<Button font="subheadline" title={updatesOnly?"显示全部":"可更新 "+updates.length+" 款"}
                        action={()=>{setUpdatesOnly(!updatesOnly);setInstalledPage(0)}}/>:null}
                  </HStack>
                  {tab === "holiday" && pack && tiles.length ? (
                    <VStack alignment="leading" spacing={5}>
                      <HStack>
                        <Text font="headline" lineLimit={2} minScaleFactor={0.8}>节日套装 · {HOLIDAY_IDS.length} 个场景</Text>
                        <Spacer />
                        <Button title={pack.update ? "更新套装" : pack.local ? "管理套装" : "下载套装"}
                          buttonStyle="bordered" font="subheadline" layoutPriority={1} action={() => void open(pack.item, "firstday")} />
                      </HStack>
                      <Text font="footnote" foregroundStyle={ui.muted}>{[summaryText(pack), "按日期自动切换"].filter(Boolean).join(" · ")}</Text>
                    </VStack>
                  ) : null}
                  {error ? <VStack alignment="leading" spacing={6}>
                    <Text font="footnote" foregroundStyle={ui.warning}>{error}</Text>
                    {!loading && !catalog.online ? <Button title="重新获取目录" systemImage="arrow.clockwise"
                      buttonStyle="bordered" action={()=>void refresh()} /> : null}
                  </VStack>:null}
                  {missing ? <Button title="重试本组封面" systemImage="arrow.clockwise" font="subheadline"
                    action={() => setCoverRetry(n => n + 1)} /> : null}
                  {tiles.length ? <ShopGrid tiles={tiles} width={width} open={tile=>void open(tile.offer.item,tile.scene)} /> :
                    <VStack spacing={10} padding={{vertical:20}} frame={{maxWidth:Infinity}}>
                      {loading && tab!=="installed" ? <ProgressView/> :
                        <Image systemName={tab==="installed" ? "tray" : "photo.on.rectangle"} font={26} foregroundStyle={ui.muted}/>}
                      <Text font="subheadline" foregroundStyle={ui.muted}>
                        {tab==="installed" ? updatesOnly?"已下载的主题都已是最新版本。":"暂无已下载主题。" : loading?"正在读取目录…":keyword?"未找到匹配的主题。":"暂无主题"}
                      </Text>
                      {keyword ? <Button title="清除搜索" action={()=>{setQuery("");setCategory(all);setDailyPage(0)}}/> : null}
                      {tab==="installed" && !updatesOnly ? <Button title="浏览日常主题" action={()=>{setQuery("");setTab("daily")}}/> : null}
                    </VStack>}
                  {tab!=="holiday" && pages>1?<PageLinks page={page} pages={pages} go={tab==="daily"?setDailyPage:setInstalledPage}/>:null}
                  {categories ? <Text font="footnote" foregroundStyle={ui.muted}>{"主题目录 · " + source}</Text> : null}
                  {!loading && !catalog.online && catalog.issue && !error && tab !== "installed" ?
                    <Text font="footnote" foregroundStyle={ui.muted} lineLimit={3}>
                      {"正在使用本机目录。可点刷新重试。\n" + catalog.issue}
                    </Text> : null}
                  <Text font="footnote" foregroundStyle={ui.muted} padding={{ top: 8 }}>
                    部分素材来源于互联网，由车友二次创作，仅供交流。如有侵权，请联系作者删除。
                  </Text>
                </VStack>
              </VStack>
            </ScrollView>
          )
        }}
      </GeometryReader>
    </VStack>
  )
}

// 会话只跟随这次商店弹层。打开主题详情再返回不会重复询问。
function ShopSession({ initial }: { initial: Tab }) {
  const [granted, setGranted] = useState(false)
  return granted ? <ThemeShop initial={initial}/> : <ShopEntryPage onEnter={() => setGranted(true)}/>
}

export async function openThemeShop(initial: Tab = "daily"): Promise<void> {
  await Navigation.present({ element: <NavigationStack><ShopSession initial={initial} /></NavigationStack>, newWindow: false, modalPresentationStyle: "overFullScreen" })
}
