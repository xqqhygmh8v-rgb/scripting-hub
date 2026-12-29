import { Button, EnvironmentValuesReader, HStack, Image, Picker, Rectangle, RoundedRectangle, Spacer, Text, VStack, ZStack, useState } from "scripting"
import type { VirtualNode } from "scripting"
import { current, FAMILIES, selectFamily, selectStyle } from "./settings"
import type { Settings, StyleID } from "./settings"
import { favoriteKey, favoriteOf, loadFavorites, restoreFavorite, saveFavorites, toggleFavorite } from "./favorites"
import type { Favorite } from "./favorites"
import { palette } from "./appearance"
import type { Tone } from "./appearance"
import { FitnessSmallWidget } from "./views"
import { useSelection } from "./gallery"
import type { PreviewSelection } from "./gallery"
import { Thumbnail } from "./thumbnail"
import { sampleData } from "./sample"

export type Panel = "families" | "styles" | "favorites"
type Props = {
  selection: PreviewSelection
  sampleOnly: boolean
  initialPanel?: Panel
}

const demo = sampleData()

// A page has at most nine designs or eight palettes. Keep these short rows
// mounted so scrolling never asks a lazy grid to construct or discard cells.
export function FixedRows({columns,items}: {columns:3|4,items:VirtualNode[]}) {
  const gap = columns===3 ? 10 : 8
  return (
    <VStack spacing={columns===3 ? 12 : 8} frame={{maxWidth:columns===3 ? 422 : 496}}>
      {Array.from({length:Math.ceil(items.length/columns)},(_,row)=>
        <HStack key={String(row)} spacing={gap} alignment="top">
          {Array.from({length:columns},(_,col)=>
            <VStack key={String(col)} spacing={0} frame={{minWidth:0,maxWidth:"infinity"}}>
              {items[row*columns+col] ?? <Rectangle fill="clear" frame={{height:1}} accessibilityHidden />}
            </VStack>)}
        </HStack>)}
    </VStack>
  )
}
const pageSize = 9

type TileProps = {
  settings: Settings
  title: string
  selected: boolean
  isFavorite: boolean
  onMark?: () => void
  choose: () => void
  remove?: () => void
  detail?: string
  tone: Tone
  strong: boolean
  typeSize: string
}

// Draw the actual small widget at grid size. Every tile uses the same example
// records so progress and charts are visible even on an empty Health database.
function Tile({settings,title,detail,selected,isFavorite,choose,remove,tone,strong,typeSize,onMark}: TileProps) {
  const p = palette(settings,tone,strong)
  const accent = tone === "dark" ? "#80DDD0" : "#00695F"
  const edge = tone === "dark" ? "#495255" : "#DBE1E2"
  const heart = tone === "dark" ? "#FF889C" : "#C02D50"
  return (
    <VStack spacing={1}>
      <Button buttonStyle="plain" action={choose}
        accessibilityLabel={title + (detail ? "，" + detail : "") + (selected ? "，已选" : "") + (isFavorite ? "，已收藏" : "")}>
        <VStack spacing={5}>
          <ZStack aspectRatio={{value:1,contentMode:"fit"}}
            clipShape={{type:"rect",cornerRadius:19,style:"continuous"}}
            overlay={<RoundedRectangle cornerRadius={19}
              stroke={{shapeStyle:selected ? accent : edge,strokeStyle:{lineWidth:selected ? 2.8 : 0.75}}} />}>
            <Rectangle fill={p.background} />
            <Thumbnail key={p.id+"-"+typeSize} p={p} typeSize={typeSize} fallback={()=>
              <FitnessSmallWidget settings={settings} data={demo} caption="Eve’s daily" previewScheme={tone} />} />
          </ZStack>
          <HStack spacing={3}>
            {selected && <Image systemName="checkmark.circle.fill" onAppear={onMark} font={12} foregroundStyle={accent} />}
            <Text font={13} fontWeight={selected ? "bold" : "medium"} lineLimit={1} minScaleFactor={0.72}
              foregroundStyle={selected ? accent : "label"}>{title}</Text>
            {isFavorite && !remove && <Image systemName="heart.fill" font={10} foregroundStyle={heart} />}
          </HStack>
        </VStack>
      </Button>
      {remove && <HStack spacing={2}>
        <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.68}>{detail ?? ""}</Text>
        <Button action={remove} buttonStyle="plain" accessibilityLabel={"取消收藏 " + title + " " + detail}>
          <Image systemName="heart.fill" foregroundStyle={heart} font={14} frame={{ width:28,height:29 }} />
        </Button>
      </HStack>}
    </VStack>
  )
}

function RangePicker({page, count, move}: {page:number, count:number, move:(next:number)=>void}) {
  const pages = Math.ceil(count/pageSize)
  return <Picker title="显示范围" pickerStyle={pages<=3 ? "segmented" : "menu"}
    value={String(page)} onChanged={(v:string)=>move(Number(v))}>
    {Array.from({length:pages},(_,i)=>(
      <Text key={String(i)} tag={String(i)}>{(i*pageSize+1)+"–"+Math.min((i+1)*pageSize,count)}</Text>
    ))}
  </Picker>
}

type Connected = {selection:PreviewSelection}
function currentKey(draft:Settings) {
  return favoriteKey(favoriteOf(draft))
}

function StyleTile({selection,id,title,savedKeys,tone,strong,typeSize}: Connected & {
  id:StyleID, title:string, savedKeys:Set<string>, tone:Tone, strong:boolean, typeSize:string
}) {
  const draft = useSelection(selection,s=>{
    return [s.style===id,s.palettes[id],id==="U2" && s.openRing].join("-")
  },id)
  const settings=selectStyle(draft,id)
  return <Tile settings={settings} title={title} tone={tone} strong={strong} typeSize={typeSize}
    selected={draft.style===id} isFavorite={savedKeys.has(currentKey(settings))}
    onMark={()=>selection.marked(id)}
    choose={()=>selection.chooseStyle(id)} />
}

function LookHeader({selection,savedKeys,toggle}: Connected & {
  savedKeys:Set<string>, toggle:(item:Favorite)=>void
}) {
  const draft=useSelection(selection,currentKey)
  const {style,swatch,openRing}=current(draft)
  const liked=savedKeys.has(currentKey(draft))
  const subtitle=style.id+" "+style.name+" · "+swatch.name+(openRing ? " · 50°":"")
  return <HStack spacing={8}>
    <VStack spacing={2} alignment="leading">
      <Text font="title2" bold>外观设置</Text>
      <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.75}>{subtitle}</Text>
    </VStack>
    <Spacer minLength={0} />
    <Button title={liked ? "已收藏" : "收藏"} systemImage={liked ? "heart.fill" : "heart"}
      buttonStyle="bordered" tint={liked ? "#CC3B5B":"#387973"} action={()=>toggle(favoriteOf(selection.value))} />
  </HStack>
}

function StyleOptions({selection}:Connected) {
  const draft=useSelection(selection,s=>s.style==="U2" ? String(s.openRing) : "other")
  if (draft.style!=="U2") return <Text font="caption" foregroundStyle="secondaryLabel">6 款</Text>
  return <Picker title="环形" pickerStyle="segmented" frame={{maxWidth:184}} value={draft.openRing ? "open":"closed"}
    onChanged={(v:string)=>selection.update({...selection.value,openRing:v==="open"})}>
    <Text tag="closed">完整细环</Text>
    <Text tag="open">开口 50°</Text>
  </Picker>
}

export function Lookbook({ selection, sampleOnly, initialPanel = "styles" }: Props) {
  const [panel,setPanel] = useState<Panel>(initialPanel)
  const draft=useSelection(selection,s=>panel==="styles" ? current(s).style.family : currentKey(s),panel)
  const {style} = current(draft)
  const familyIndex = FAMILIES.findIndex(f=>f.key===style.family)
  const family = FAMILIES[familyIndex]
  const [seriesPage,setSeriesPage] = useState(Math.floor(familyIndex/pageSize))
  const [savedPage,setSavedPage] = useState(0)
  const [favorites,setFavorites] = useState<Favorite[]>(()=>sampleOnly ? [] : loadFavorites())
  const savedKeys = new Set(favorites.map(favoriteKey))
  const active = favoriteOf(draft)
  const pages = Math.ceil(favorites.length/pageSize)
  const page = Math.min(savedPage,Math.max(0,pages-1))

  function jump(value:string) {
    if (value==="families") setSeriesPage(Math.floor(familyIndex/pageSize))
    if (value==="favorites") setSavedPage(0)
    if (value==="styles" || value==="families" || value==="favorites") setPanel(value)
  }
  async function toggle(item:Favorite) {
    const adding = !savedKeys.has(favoriteKey(item))
    const next = toggleFavorite(favorites,item)
    if (!sampleOnly && !saveFavorites(next)) {
      await Dialog.alert("未能保存收藏，原来的收藏还在，请重试。")
      return
    }
    setFavorites(next)
    if (adding) setSavedPage(0)
    else setSavedPage(Math.max(0,Math.min(page,Math.ceil(next.length/pageSize)-1)))
  }
  function choose(value:Settings) {
    if (currentKey(value)!==currentKey(selection.value)) selection.update(value)
    if (panel !== "styles") setPanel("styles")
  }
  return (
    <VStack spacing={12} alignment="leading">
      <LookHeader selection={selection} savedKeys={savedKeys} toggle={toggle} />
      <Picker title="浏览外观" pickerStyle="segmented" value={panel} onChanged={(v:string)=>jump(v)}>
        <Text tag="families">全部系列</Text>
        <Text tag="styles">选款式</Text>
        <Text tag="favorites">{"收藏 " + favorites.length}</Text>
      </Picker>
      {panel==="families" ? (
        <HStack>
          <Text font="subheadline" bold>{FAMILIES.length + " 个系列"}</Text>
          <Spacer minLength={0} />
          <RangePicker page={seriesPage} count={FAMILIES.length} move={setSeriesPage} />
        </HStack>
      ) : panel==="styles" ? (
        <HStack spacing={6} frame={{minHeight:36}}>
          <Text font="subheadline" bold>系列</Text>
          <Picker title="系列" pickerStyle="menu" value={style.family}
            onChanged={(v:string)=>choose(selectFamily(selection.value,v))}>
            {FAMILIES.map(f=><Text key={f.key} tag={f.key}>{f.name}</Text>)}
          </Picker>
          <Spacer minLength={0} />
          <StyleOptions selection={selection} />
        </HStack>
      ) : favorites.length > 0 ? (
        <HStack spacing={4}>
          <Text font="subheadline" bold>我的收藏</Text>
          <Spacer minLength={0} />
          {pages>1 ? <RangePicker page={page} count={favorites.length} move={setSavedPage} /> :
            <Text font="caption" foregroundStyle="secondaryLabel">轻点预览恢复搭配</Text>}
        </HStack>
      ) : null}
      {panel==="favorites" && !favorites.length ? (
        <VStack spacing={9} padding={16} frame={{maxWidth:"infinity"}}>
          <Image systemName="heart" font={28} foregroundStyle="secondaryLabel" />
          <Text font="headline">还没有收藏</Text>
          <Text font="footnote" foregroundStyle="secondaryLabel">轻点右上角的心形，保存当前样式和配色。</Text>
          <Button title="去选款式" action={()=>setPanel("styles")} />
        </VStack>
      ) : (
        <EnvironmentValuesReader keys={["colorScheme","colorSchemeContrast","dynamicTypeSize"]}>
          {env => (
            <FixedRows columns={3} key={panel+"-"+style.family+"-"+seriesPage+"-"+page}
              items={panel==="families" ? FAMILIES.slice(seriesPage*pageSize,(seriesPage+1)*pageSize).map(f=>{
                const settings=selectFamily(draft,f.key)
                return <Tile key={f.key} title={f.name} settings={settings} tone={env.colorScheme}
                  strong={env.colorSchemeContrast==="increased"} typeSize={env.dynamicTypeSize}
                  selected={f.key===style.family} isFavorite={false} choose={()=>choose(settings)} />
              }) : panel==="styles" ? family.items.map(item=>
                <StyleTile key={item.id} selection={selection} id={item.id} title={item.id+" "+item.name}
                  savedKeys={savedKeys} tone={env.colorScheme} strong={env.colorSchemeContrast==="increased"}
                  typeSize={env.dynamicTypeSize} />) : favorites.slice(page*pageSize,(page+1)*pageSize).map(item=>{
                const settings=restoreFavorite(draft,item)
                const look=current(settings)
                return <Tile key={favoriteKey(item)} title={item.style+" "+look.style.name}
                  detail={look.swatch.name+(item.openRing?" · 50°":"")} settings={settings} tone={env.colorScheme}
                  strong={env.colorSchemeContrast==="increased"} typeSize={env.dynamicTypeSize}
                  selected={favoriteKey(item)===favoriteKey(active)} isFavorite
                  choose={()=>choose(settings)} remove={()=>toggle(item)} />
              })} />
          )}
        </EnvironmentValuesReader>
      )}
      {panel!=="styles" && style.id==="U2" && <StyleOptions selection={selection} />}
      {sampleOnly && <Text font="caption" foregroundStyle="secondaryLabel">示例预览 · 收藏与试色仅在本次有效</Text>}
    </VStack>
  )
}
