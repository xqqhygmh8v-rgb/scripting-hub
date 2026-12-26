import {widgetImage,widgetReader,saveWidgetImages} from "./picture"
import {HStack,Image,Link,Script,Spacer,Text,VStack,Widget,ZStack,useColorScheme} from "scripting"
import {memberColor} from "./oshi"
import {getOrg} from "./org"
import {softType,nameInk} from "./typography"
import {photo,validCut,performanceCut,type SongCut} from "./musicModel"

const accent="#CE1032", tint="#FFE3EB", symbol="music.note"
function savedTracks(key:string){
  const rows=Storage.get<SongCut[]>(key)
  return Array.isArray(rows)?rows.filter(validCut):[]
}
const history=savedTracks("dex_history_v1")
const source=history.length?"history":"stars"
const tracks=history.length?history:savedTracks("dex_stars_v1")
const rows=tracks.slice(0,5).map(performanceCut).map(t=>({
  channelId:t.channel,title:t.title,subtitle:t.artist,art:t.art,portrait:photo(t.channel),alternate:"https://i.ytimg.com/vi/"+t.video+"/mqdefault.jpg",badge:t.unknownMode?"歌曲":t.mv?"MV":"歌回",
  url:Script.createRunURLScheme(Script.name,{widgetSong:t.video+"@"+t.start,source})
}))
const label=history.length?"最近播放":"我的收藏"
const hint="打开探索音乐"
const brand="VTuber Music"
const family=Widget.family
const small=family==="systemSmall",medium=family==="systemMedium"
const count=small?1:5
const visible=rows.slice(0,count)
const top=visible[0]
const url=top?.url||Script.createRunURLScheme(Script.name)
const artwork=new Map<string,{image:UIImage,src:string}>()
async function prepareArtwork(){
  if(!visible.length||family.startsWith("accessory"))return
  const read=widgetReader()
  const requests=new Map<string,Promise<UIImage|null>>()
  const fresh=new Map<string,UIImage>()
  const deadline=Date.now()+5800
  async function load(src:string,ms:number){
    let request=requests.get(src)
    if(!request){
      request=Promise.resolve().then(()=>widgetImage(src)).catch(()=>null)
      requests.set(src,request)
    }
    let timer:ReturnType<typeof setTimeout>|undefined
    try{
      return await Promise.race([request,new Promise<null>(done=>{timer=setTimeout(()=>done(null),ms)})])
    }finally{if(timer!==undefined)clearTimeout(timer)}
  }
  await Promise.all(visible.map(async row=>{
    const sources=[...new Set([row.art,row.alternate,row.portrait].filter((url):url is string=>!!url))]
    for(const src of sources){
      const image=read(src)
      if(image){artwork.set(row.url,{image,src});return}
    }
    for(let i=0;i<sources.length;i++){
      const src=sources[i],left=deadline-Date.now()
      if(left<=0)break
      const image=await load(src,Math.ceil(left/(sources.length-i)))
      if(image){
        fresh.set(src,image)
        artwork.set(row.url,{image,src})
        break
      }
    }
  }))
  if(fresh.size)saveWidgetImages(fresh)
}
function Content(){
  const dark=useColorScheme?.()==="dark"
  const ink=dark?"#FF8197":accent
  const compact=(Widget.displaySize?.height||160)<155
  const clear=Widget.isTransparentMode||Widget.isBlurMode||Widget.isTransparentBackground
  const primary=clear?"label":dark?"#F7F9FF":"#182035"
  const secondary=clear?"secondaryLabel":dark?"#C5CDDC":"#526077"
  const fallback=<Image systemName={symbol} widgetAccentable foregroundStyle={ink} font={20}/>
  type Row=typeof rows[number]
  function art(row:Row,size:number){
    const hit=artwork.get(row.url)
    const frame={width:size,height:size}
    return <ZStack frame={frame} background="secondarySystemFill" clipShape={{type:"rect",cornerRadius:size*.2,style:"continuous"}} clipped>
      {hit?<Image image={hit.image} widgetAccentedRenderingMode="fullColor" resizable
        aspectRatio={{value:null,contentMode:"fill"}} scaleEffect={hit.src.endsWith("/hqdefault.jpg")?1.34:1} frame={frame} clipped/>:fallback}
    </ZStack>
  }
  function detail(row:Row,lines=1){
    return <VStack alignment="leading" spacing={2} frame={{maxWidth:"infinity",alignment:"leading"}}>
      <Text {...softType(row.title,lines>1?16:14,"semibold")} lineLimit={1} minScaleFactor={.86} foregroundStyle={primary}>{row.title}</Text>
      {!!row.subtitle&&<Text {...softType(row.subtitle,12,"medium")} lineLimit={lines} {...nameInk(memberColor(getOrg(),row.channelId||"",row.subtitle),dark)} multilineTextAlignment="leading">{row.subtitle}</Text>}
    </VStack>
  }
  function accessory(){
    if(family==="accessoryInline")return <Text foregroundStyle={primary} widgetURL={url} lineLimit={1}>{top?top.title+" · "+top.subtitle:hint}</Text>
    if(family==="accessoryCircular")return <VStack foregroundStyle={primary} widgetURL={url} spacing={2}>
      <Image systemName={symbol} font={16} widgetAccentable/>
      <Text font={11} fontWeight="bold" lineLimit={1} minScaleFactor={.7}>{top?top.badge:"打开"}</Text>
    </VStack>
    return <VStack foregroundStyle={primary} widgetURL={url} alignment="leading" spacing={2}>
      <HStack spacing={4} widgetAccentable><Image systemName={symbol} font={11}/><Text font={12} fontWeight="semibold" lineLimit={1}>{top?top.subtitle||label:brand}</Text></HStack>
      <Text font={14} fontWeight="bold" lineLimit={2}>{top?.title||hint}</Text>
    </VStack>
  }
  function smallPanel(row:Row){
    return <VStack alignment="leading" spacing={6}>
      <HStack spacing={6}>
        {art(row,compact?52:62)}<Spacer minLength={0}/>
        <VStack spacing={5} foregroundStyle={ink} widgetAccentable>
          <Image systemName="waveform" font={20}/>
          <Text font={11} fontWeight="semibold">{row.badge}</Text>
        </VStack>
      </HStack>
      {detail(row)}
    </VStack>
  }
  function collection(first:Row){
    const size=compact?94:110
    const tile=Math.min(43,Math.max(30,Math.floor(((Widget.displaySize?.width||330)-size-65)/4)))
    return <HStack spacing={12} frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      <Link url={first.url}>{art(first,size)}</Link>
      <VStack alignment="leading" spacing={5} frame={{maxWidth:"infinity",alignment:"leading"}}>
        <HStack spacing={4} foregroundStyle={ink} widgetAccentable>
          <Image systemName="waveform" font={12}/>
          <Text font={12} fontWeight="bold" lineLimit={1}>{label}</Text>
        </HStack>
        {detail(first)}
        {visible.length>1&&<HStack spacing={6}>
          {visible.slice(1).map(row=><Link key={row.url} url={row.url}>{art(row,tile)}</Link>)}
        </HStack>}
      </VStack>
    </HStack>
  }
  function entry(row:Row,i:number){
    const lead=(!medium&&i===0)||visible.length===1
    const size=lead?(medium?72:visible.length<4?88:58):medium?compact?36:42:43
    return <HStack spacing={10} frame={{maxWidth:"infinity",maxHeight:"infinity",alignment:"leading"}} contentShape="rect">
      {art(row,size)}
      {detail(row,lead?2:1)}
      <VStack spacing={3} frame={{width:35}} foregroundStyle={ink} widgetAccentable>
        <Image systemName={row.badge==="MV"?"play.rectangle.fill":row.badge==="歌回"?"mic.fill":"music.note"} font={13}/>
        <Text font={10} fontWeight="semibold">{row.badge}</Text>
      </VStack>
    </HStack>
  }
  if(family.startsWith("accessory"))return accessory()
  return <VStack spacing={compact?4:6} alignment="leading" frame={{maxWidth:"infinity",maxHeight:"infinity",alignment:"leading"}}
    padding={compact?12:15} widgetBackground={clear?undefined:{colors:dark?["#361A27","#191A20"]:[tint,"#FFFFFF"],startPoint:"topLeading",endPoint:"bottomTrailing"}}
    widgetURL={url}>
    {!top?<VStack spacing={7} frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      {fallback}<Text font={15} fontWeight="bold">{brand}</Text>
      <Text font={12} foregroundStyle={secondary}>{hint}</Text>
    </VStack>:small?smallPanel(top):medium?collection(top):<VStack spacing={compact?3:5} alignment="leading" frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      <HStack spacing={5} foregroundStyle={ink} widgetAccentable>
        <Image systemName={symbol} font={13}/>
        <Text font={13} fontWeight="bold" lineLimit={1}>{label}</Text>
        <Spacer minLength={4}/>
        <Text font={12} fontWeight="medium" lineLimit={1} minScaleFactor={.8}>{brand}</Text>
      </HStack>
      {visible.map((row,i)=><Link key={row.url} url={row.url}>{entry(row,i)}</Link>)}
    </VStack>}
  </VStack>
}
void prepareArtwork().then(()=>Widget.present(<Content/>,{policy:"atEnd"}))
