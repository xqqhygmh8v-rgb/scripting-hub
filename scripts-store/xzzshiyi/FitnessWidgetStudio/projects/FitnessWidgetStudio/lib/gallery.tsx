import { Button, EnvironmentValuesReader, HStack, Image, ImageRenderer, Rectangle, Text, VStack, ZStack, useEffect, useState } from "scripting"
import type { DisplayData } from "./goals"
import { PreviewBackdrop } from "./backdrop"
import type { Settings } from "./settings"
import { palette } from "./appearance"
import type { Tone, Surface } from "./appearance"
import { FitnessWidget, FitnessSmallWidget, WidgetFace } from "./views"
import { renderWhenIdle, whenIdle } from "./renderQueue"
import { metrics } from "./layout"
import { current, selectStyle } from "./settings"
import { favoriteKey, favoriteOf } from "./favorites"
import { PREVIEW_SCALE, previewCacheEntries } from "./previewBudget"

const SURFACES = [
  { key: "standard", label: "标准" },
  { key: "transparent", label: "透明" },
  { key: "blur", label: "模糊" },
] as const
const toneText = (tone: Tone) => tone === "light" ? "浅色" : "深色"

// Selection and favorites change immediately. Notify cards synchronously so
// even a render that is already underway cannot publish an obsolete selection.
type Subscriber = (settings: Settings) => void
export class PreviewSelection {
  trace?: (id:string,phase:string)=>void
  private listeners = new Set<Subscriber>()
  private pending?: {id:string, timer:number, actions:Set<()=>void>}
  constructor(public value: Settings) {}
  chooseStyle(id: string) {
    if (id===this.value.style) return
    if (this.pending) clearTimeout(this.pending.timer)
    // Let the two selection marks reach the screen before updating a large
    // comparison below. Hidden tiles may have no appearance callback.
    this.pending={id,timer:setTimeout(()=>this.release(id),80),actions:new Set()}
    this.update(selectStyle(this.value,id))
  }
  marked(id:string) {
    this.trace?.(id,"markMs")
    this.release(id)
  }
  private release(id:string) {
    if (this.pending?.id!==id) return
    const {timer,actions}=this.pending
    this.pending=undefined
    clearTimeout(timer)
    for (const action of actions) action()
  }
  afterMark(id:string, action:()=>void) {
    if (this.pending?.id!==id) {
      action()
      return ()=>{}
    }
    const actions=this.pending.actions
    actions.add(action)
    return ()=>{actions.delete(action)}
  }
  update(next: Settings) {
    if (next===this.value) return
    this.value = next
    for (const listener of this.listeners) listener(next)
  }
  subscribe(listener: Subscriber) {
    this.listeners.add(listener)
    listener(this.value)
    return () => { this.listeners.delete(listener) }
  }
}

// Subscribe only to what this view paints. Reading the current value in
// event handlers also keeps fast A → B → A taps independent of prior renders.
export function useSelection(selection:PreviewSelection, key:(value:Settings)=>string, scope="") {
  const [,invalidate] = useState(0)
  const value = selection.value
  useEffect(()=>{
    let last = key(value)
    return selection.subscribe(next=>{
      const id = key(next)
      if (id===last) return
      last=id
      invalidate(n=>n+1)
    })
  },[selection,scope])
  return value
}

const formats = [
  {small:true, tone:"light"}, {small:true, tone:"dark"},
  {small:false, tone:"light"}, {small:false, tone:"dark"}
] as const
type CardProps = {
  data: DisplayData, caption?: string, surface: Surface, strong: boolean, typeSize: string
}
type GroupProps = CardProps & { selection: PreviewSelection, label: string, showAll: boolean }
type Batch = { settings: Settings, images: (UIImage | null)[], data: DisplayData,
  caption?: string, surface: Surface, strong: boolean, typeSize: string }

function matchesContext(batch: Batch, props: CardProps) {
  return batch.data===props.data && batch.caption===props.caption &&
    batch.surface===props.surface && batch.strong===props.strong && batch.typeSize===props.typeSize
}

function sizeOf(small:boolean) {
  return small ? {width:176,height:176} : {width:372,height:174}
}

function renderCard(props:CardProps, settings:Settings, index:number) {
  const {tone,small} = formats[index]
  const {surface,data,caption,strong,typeSize} = props
  const p = palette(settings,tone,strong)
  const size = sizeOf(small)
  return ImageRenderer.toUIImage(
    <ZStack frame={size} environments={{colorScheme:tone}} clipShape={{type:"rect",cornerRadius:0}}>
      <PreviewBackdrop p={p} tone={tone} surface={surface} />
      <WidgetFace p={p} size={size} medium={!small} data={data} caption={caption}
        clearBackground={surface!=="standard"} dynamicTypeSize={typeSize} preview />
    </ZStack>, {scale:PREVIEW_SCALE,opaque:true})
}

// Single-surface comparison keeps two recent batches for instant A/B switching.
// All-surfaces comparison keeps one per group. Each image uses scale 2;
// changing data, caption, surface, contrast, type size or scope disposes it.
function PreviewGroup(props:GroupProps) {
  const {selection,data,caption,surface,strong,typeSize,label,showAll} = props
  const [batch,setBatch] = useState<Batch | null>(null)
  useEffect(()=>{
    const recent = new Map<string,Batch>()
    let shown = ""
    // Changing just the all/single scope trims old caches without rerendering
    // an already-current complete batch. The render context must still match.
    if (batch && matchesContext(batch,props) && batch.images.every(Boolean)) {
      shown = favoriteKey(favoriteOf(batch.settings))
      recent.set(shown,batch)
    }
    let cancel: (()=>void)[] = []
    function discard() {
      for (const stop of cancel) stop()
      cancel=[]
    }
    function show(settings: Settings) {
      const key = favoriteKey(favoriteOf(settings))
      if (shown===key) {
        selection.trace?.(settings.style,"retainedMs")
        return
      }
      const cached = recent.get(key)
      if (cached) {
        recent.delete(key)
        recent.set(key,cached)
        cancel.push(whenIdle(()=>{
          shown=key
          setBatch(cached)
          selection.trace?.(settings.style,"reuseMs")
        }))
        return
      }
      const images:(UIImage|null)[] = []
      // The queue already yields before drawing and cancels superseded work.
      cancel = formats.map((_,index)=>renderWhenIdle("preview",
        ()=>renderCard(props,settings,index),
        image=>{
          images.push(image)
          if (images.length!==formats.length) return
          const result={settings,images,data,caption,surface,strong,typeSize}
          shown=key
          if (images.every(Boolean)) {
            recent.set(key,result)
            if (recent.size>previewCacheEntries(showAll)) recent.delete(recent.keys().next().value!)
          }
          setBatch(result)
          selection.trace?.(settings.style,"drawMs")
        }))
    }
    const leave = selection.subscribe(settings=>{
      discard()
      cancel.push(selection.afterMark(settings.style,()=>show(settings)))
    })
    return ()=>{ leave(); discard(); recent.clear() }
  },[selection,data,caption,surface,strong,typeSize,showAll])

  const settings = batch?.settings ?? selection.value
  const {style,swatch,openRing} = current(settings)
  // A slow new batch may leave old native bitmaps on screen. Their labels
  // and accessibility data must describe the bitmap, not the new readings.
  const displayedData = batch?.data ?? data
  const displayedCaption = batch ? batch.caption : caption
  const updatingContext = batch && !matchesContext(batch,props)
  const spoken = metrics(displayedData).map(m=>m.label+"，"+m.description).join("。")
  function card(index: number) {
    const {tone,small} = formats[index]
    const size = sizeOf(small)
    const aspect = {value:size.width/size.height,contentMode:"fit" as const}
    const image = batch?.images[index]
    const fallback = {settings,data:displayedData,caption:displayedCaption,previewScheme:tone,clearBackground:surface!=="standard"}
    return (
      <VStack spacing={4} alignment="leading">
        <Text font="caption" foregroundStyle="secondaryLabel">{toneText(tone)+" · "+(small ? "小号" : "中号")}</Text>
        <ZStack frame={{maxWidth:small ? 196 : 400}} aspectRatio={aspect} environments={{colorScheme:tone}}
          clipShape={{type:"rect",cornerRadius:32,style:"continuous"}}>
          {image ? <Image image={image} resizable aspectRatio={aspect} renderingMode="original"
              accessibilityLabel={(displayedCaption ? displayedCaption+"。" : "")+spoken} /> :
            image===null ? <ZStack>
              <PreviewBackdrop p={palette(settings,tone,strong)} tone={tone} surface={surface} />
              {small ? <FitnessSmallWidget {...fallback} /> : <FitnessWidget {...fallback} />}
            </ZStack> : <Rectangle fill={palette(settings,tone,strong).background} accessibilityHidden />}
        </ZStack>
      </VStack>
    )
  }
  return (
    <VStack spacing={8} alignment="leading">
      <HStack spacing={8}>
        <Text font="headline">{label+"背景"}</Text>
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.7}>
          {batch ? style.id+" "+style.name+" · "+swatch.name+(openRing ? " · 50°" : "") : "准备预览中…"}
        </Text>
      </HStack>
      {updatingContext && <Text font="caption" foregroundStyle="secondaryLabel">正在更新，暂显示上次预览</Text>}
      <HStack spacing={8} alignment="top">{card(0)}{card(1)}</HStack>
      {card(2)}
      {card(3)}
    </VStack>
  )
}

export function Gallery({ data, selection, caption, sampleOnly = false, initialFilter = "standard" }: { data: DisplayData; selection: PreviewSelection; caption?: string; sampleOnly?: boolean; initialFilter?: "all" | Surface }) {
  const [filter, setFilter] = useState<"all" | Surface>(initialFilter)
  return (
    <VStack spacing={14} alignment="leading">
      <Text font="title2" bold>实时预览</Text>
      <Text font="footnote" foregroundStyle="secondaryLabel">
        {sampleOnly ? "示例数据 · 不读取健康记录。 " : ""}
        同一组读数，对照浅色和深色。透明和模糊背景使用示意壁纸。
      </Text>
      <HStack spacing={5}>
        {([{ key: "all", label: "全部" } as const, ...SURFACES]).map(item =>
          <Button key={item.key} title={item.label} buttonStyle={filter === item.key ? "borderedProminent" : "bordered"}
            action={() => setFilter(item.key)} />
        )}
      </HStack>
      <EnvironmentValuesReader keys={["dynamicTypeSize","colorSchemeContrast"]}>
        {env => <VStack spacing={14} alignment="leading">
          {SURFACES.filter(s=>filter==="all" || s.key===filter).map(s=>
            <PreviewGroup key={s.key} label={s.label} surface={s.key} selection={selection} showAll={filter==="all"}
              data={data} caption={caption} typeSize={env.dynamicTypeSize} strong={env.colorSchemeContrast==="increased"} />)}
        </VStack>}
      </EnvironmentValuesReader>
      <Text font="footnote" foregroundStyle="secondaryLabel">
        在主屏幕添加或编辑 Scripting 小组件时选择对应背景；透明、模糊的实际效果由 iOS 或 Scripting 提供，取决于系统和壁纸。
      </Text>
    </VStack>
  )
}
