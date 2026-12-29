import { Button, HStack, Image, RoundedRectangle, Spacer, SVG, Text, VStack, Widget } from 'scripting'
import { PERIODS, SOURCE_MAP, smoothPath, statistics, convert, formatMoney, Settings } from './core'
import { readSettings, readWidget, widgetData, WidgetData as Quote } from './service'
import { SwapExchangePair, SetExchangePeriod } from './app_intents'

type DC = { light: string; dark: string }
const C = (light: string, dark: string): DC => ({ light, dark })

// 三种尺寸共用纯白背景 / G53 墨炭黑渐变。
const gradient = (from:string,to:string) => ({
  gradient:[{color:from,location:0},{color:to,location:1}],
  startPoint:{x:0,y:0}, endPoint:{x:1,y:1},
})
const BG = {light:'#FFFFFF',dark:gradient('#313131','#0C0C0C')}
const ink=C('#1C1C1E','#FFFFFF'),gray=C('#656569','#B0B0B3')
const card=C('#F5F5F7','#303032'),track=C('#E9E9EB','#1C1C1E')
const gain=C('#CE345E','#FF81A2'),loss=C('#138348','#47D987')
const chip=C('#F2F2F4','#3A3A3C'),pairInk=C('#000000','#D1D1D6')
const rose='#ef2c73'
const highlight=C('#C51D5B','#FF81A2'),line=C('#DEDEE0','#38383A')
const full={maxWidth:'infinity',maxHeight:'infinity'} as const
type WidgetData=Quote & {settings:Settings; principal:string; result:string; money:(n:number)=>string}
function percent(n:number){return `${n>=0?'+':''}${n.toFixed(4)}%`}
function tint(n:number){return n===0?gray:n>0?gain:loss}
const shortcuts=[{days:1,label:'24小时'},{days:7,label:'7天'},{days:30,label:'1月'}]

function Caption({data}:{data:WidgetData}){
 const source=SOURCE_MAP.get(data.source)?.name.replace(/^Frankfurter · /,'')
 if(!source)return null
 const unavailable=data.offline||data.staleTrend||data.records.length<2
 return <HStack spacing={4}>
  <RoundedRectangle cornerRadius={2.5} fill={unavailable?gray:rose} frame={{width:5,height:5}}/>
  <Text font={10} foregroundStyle={gray} lineLimit={1} minScaleFactor={0.55}>{source}</Text>
 </HStack>
}

// 左右胶囊直接指定相同外高，周期选中项上下各留 2 点。
const capsuleHeight=(large:boolean)=>large?28:24
function PairArrow(){
 return <Image systemName="arrow.left.arrow.right" foregroundStyle={pairInk} font={Widget.family==='systemLarge'?11:10}/>
}
// 整个货币对都是互换按钮，保持与原有时间线相同的意图参数。
function Pair({data,large=false}:{data:WidgetData;large?:boolean}){
 const {base,quote}=data.config
 const code=(value:string)=><Text font={large?12.5:11.5} fontWeight="bold" foregroundStyle={pairInk} lineLimit={1} minScaleFactor={0.75}>{value}</Text>
 return <Button buttonStyle="plain" intent={SwapExchangePair(`${base}/${quote}`)}>
  <HStack spacing={large?8:6} frame={{width:large?110:100,height:capsuleHeight(large)}} background={<RoundedRectangle cornerRadius={14} fill={chip}/>}>
   {code(base)}<PairArrow/>{code(quote)}
  </HStack>
 </Button>
}
function PeriodButtons({days,width,large}:{days:number;width:number;large:boolean}){
 const segment=(width-6)/3.35,height=capsuleHeight(large)
 return <HStack spacing={1} frame={{width,height}} background={<RoundedRectangle cornerRadius={14} fill={track}/>}>
  {shortcuts.map(item=>{
   const selected=days===item.days
   return <Button key={String(item.days)} buttonStyle="plain" intent={SetExchangePeriod(String(item.days))}>
    <HStack frame={{width:item.days===1?segment*1.35:segment,height:height-4}} background={<RoundedRectangle cornerRadius={12} fill={selected?card:track}/>}>
     <Text font={large?11:10} fontWeight={selected?"bold":"semibold"} foregroundStyle={selected?highlight:gray} lineLimit={1} minScaleFactor={0.75}>{item.label}</Text>
    </HStack>
   </Button>
  })}
 </HStack>
}
function Amounts({data,font}:{data:WidgetData;font:number}){
 const amount=(text:string)=><Text font={font} fontWeight="bold" monospacedDigit foregroundStyle={ink} lineLimit={1} minScaleFactor={0.35}>{text}</Text>
 return <HStack spacing={font<20?4:6}>
  {amount(data.principal)}<PairArrow/>{amount(data.result)}
 </HStack>
}

function curve(data:WidgetData,width:number,height:number,large:boolean){
 const rows=data.records,first=Date.parse(rows[0].date),span=Date.parse(rows[rows.length-1].date)-first
 const {high,low}=statistics(rows),pad=large?9:4
 const points=rows.map(r=>[(Date.parse(r.date)-first)/(span||1)*width,high===low?height/2:pad+(high-r.rate)/(high-low)*(height-2*pad)])
 const d=smoothPath(points)
 const grid=large?[.1,.37,.64,.91].map(y=>`<path d="M0 ${(height*y).toFixed(2)} H${width}" stroke="#929298" stroke-opacity=".2" stroke-width=".7" stroke-dasharray="3 4"/>`).join(''):''
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${width*3}" height="${height*3}" viewBox="0 0 ${width} ${height}">
  <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
   <stop offset="0%" stop-color="${rose}" stop-opacity=".22"/><stop offset="100%" stop-color="${rose}" stop-opacity="0"/>
  </linearGradient></defs>${grid}
  <path d="${d} V${height} H0 Z" fill="url(#area)"/>
  <path d="${d}" fill="none" stroke="${rose}" stroke-width="${large?2.15:1.85}" stroke-linecap="round" stroke-linejoin="round"/>
 </svg>`
}
function Trend({data,width,height,large=false}:{data:WidgetData;width:number;height:number;large?:boolean}){
 if(data.records.length<2)return <Text font={11} foregroundStyle={gray} frame={{width,height}}>暂无走势</Text>
 return <SVG code={curve(data,width,height,large)} resizable frame={{width,height}}/>
}
// 大号横轴按真实时间等距取刻度。日线日期使用 UTC，不因设备时区跨日。
function TimeScale({data,width}:{data:WidgetData;width:number}){
 const rows=data.records,start=Date.parse(rows[0].date),end=Date.parse(rows[rows.length-1].date)
 const daily=rows[0].date.length===10
 const pad=(n:number)=>String(n).padStart(2,'0')
 const tick=(i:number)=>{
  const t=start+(end-start)*i/4,d=new Date(t)
  if(daily)return `${d.getUTCMonth()+1}/${pad(d.getUTCDate())}`
  if(data.config.days===7)return `${d.getMonth()+1}/${pad(d.getDate())}`
  const minute=new Date(Math.round(t/60000)*60000)
  return `${pad(minute.getHours())}:${pad(minute.getMinutes())}`
 }
 const mark=(i:number)=><Text font={9.5} monospacedDigit foregroundStyle={gray} lineLimit={1}>{tick(i)}</Text>
 return <HStack spacing={0} frame={{width,height:13}}>
  {mark(0)}<Spacer minLength={0}/>{mark(1)}<Spacer minLength={0}/>{mark(2)}<Spacer minLength={0}/>{mark(3)}<Spacer minLength={0}/>{mark(4)}
 </HStack>
}
function Metrics({data,large,width}:{data:WidgetData;large:boolean;width:number}){
 const stats=data.records.length?statistics(data.records):null
 const scaled=(rate:number)=>data.money(rate*data.settings.defaultAmount)
 const change=stats&&data.records.length>1?stats.change:null
 const cell=(title:string,value:string,color=ink)=><VStack spacing={large?4:2} frame={{width:(width-1.5)/4}}>
  <Text font={large?11:10} foregroundStyle={gray} lineLimit={1}>{title}</Text>
  <Text font={large?13:11.5} fontWeight="bold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.4}>{value}</Text>
 </VStack>
 const divider=()=><RoundedRectangle cornerRadius={0.25} fill={line} frame={{width:0.5,height:large?26:21}}/>
 return <HStack spacing={0} frame={{width,height:large?36:29}}>
  {cell('最高',stats?scaled(stats.high):'—')}{divider()}
  {cell('最低',stats?scaled(stats.low):'—')}{divider()}
  {cell('平均',stats?scaled(stats.average):'—')}{divider()}
  {cell('涨跌',change===null?'—':percent(change),tint(change??0))}
 </HStack>
}

function Face({data}:{data:WidgetData}){
 const small=Widget.family==='systemSmall',large=Widget.family==='systemLarge'
 const width=Widget.displaySize.width||(small?164:349),height=Widget.displaySize.height||(large?366:164)
 const {days}=data.config
 const caption=data.settings.showSource
 // 只给文字行留边，图表直接从组件左边缘画到右边缘。
 if(small){
  const gap=height<155?5:7
  const inset=12,head=capsuleHeight(false),moneyHeight=24
  const plotHeight=height-2*inset-head-moneyHeight-2*gap-(caption?14+gap:0)
  return <VStack spacing={gap} frame={full}>
   <Pair data={data}/>
   <HStack spacing={0} frame={{width:width-20,height:moneyHeight}}><Amounts data={data} font={width<155?16:18}/></HStack>
   <Trend data={data} width={width} height={Math.max(18,plotHeight)}/>
   {caption?<HStack spacing={0} frame={{width:width-2*inset,height:14}}><Caption data={data}/></HStack>:null}
  </VStack>
 }
 const inner=width-(large?36:30),gap=large?14:height<155?4:5
 const showAxis=large&&data.records.length>1
 const head=capsuleHeight(large),moneyHeight=large?31:26,metrics=large?36:29
 const plotHeight=height-(large?34:22)-head-moneyHeight-metrics-3*gap-(showAxis?19:0)
 const label=PERIODS.find(p=>p.days===days)!.label
 const note=shortcuts.some(item=>item.days===days)?'':label
 const buttons=Math.min(width*(large ? .45 : .435),inner-(large?110:100)-(note?42:8))
 return <VStack spacing={gap} frame={full}>
  <HStack spacing={0} frame={{width:inner,height:head}}>
   <Pair data={data} large={large}/><Spacer minLength={2}/>
   {note?<Text font={9} foregroundStyle={gray} lineLimit={1} minScaleFactor={0.65}>{note}</Text>:null}
   {note?<Spacer minLength={2}/>:null}
   <PeriodButtons days={days} width={buttons} large={large}/>
  </HStack>
  <HStack spacing={0} frame={{width:inner,height:moneyHeight,alignment:'leading'}}>
   <HStack spacing={0} frame={{width:caption?inner*.63:inner,alignment:'leading'}}><Amounts data={data} font={large?24:21}/></HStack>
   {caption?<Spacer minLength={5}/>:null}{caption?<Caption data={data}/>:null}
  </HStack>
  <VStack spacing={6}>
   <Trend data={data} width={width} height={Math.max(18,plotHeight)} large={large}/>
   {showAxis?<TimeScale data={data} width={inner}/>:null}
  </VStack>
  <Metrics data={data} large={large} width={width-18}/>
 </VStack>
}
async function run(){
 let minutes=60,view
 try{
  const config=readWidget(),settings=readSettings()
  minutes=config.minutes
  const quote=await widgetData(config,settings.source,true)
  minutes=quote.retryMinutes??minutes
  const {defaultAmount,decimals}=settings
  const money=(n:number)=>formatMoney(n,decimals)
  const result=money(convert(defaultAmount,config.base,config.quote,quote.snapshot))
  const data={...quote,settings,money,result,principal:defaultAmount.toLocaleString('en-US')}
  view=<Face data={data}/>
 }catch(error){
  const retry=(error as {retryMinutes?:number}|null)?.retryMinutes
  if(typeof retry==='number'&&retry>0&&retry<=5)minutes=retry
  view=<Text padding={{horizontal:14}} font={12} foregroundStyle={gray} lineLimit={3}>暂无可用汇率，请在换算设置中检查货币对或刷新</Text>
 }
 Widget.present(
  <VStack spacing={0} frame={full} widgetBackground={BG}>
   {view}
  </VStack>,
  {reloadPolicy:{policy:'after',date:new Date(Date.now()+minutes*60000)}}
 )
}
run()
