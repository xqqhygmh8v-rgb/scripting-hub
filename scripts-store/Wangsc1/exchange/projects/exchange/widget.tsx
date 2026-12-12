import { Button, HStack, Image, RoundedRectangle, Spacer, SVG, Text, VStack, Widget } from 'scripting'
import { PERIODS, SOURCE_MAP, smoothPath, statistics, convert, Settings } from './core'
import { readSettings, readWidget, widgetData, WidgetData as Quote } from './service'
import { SwapExchangePair, SetExchangePeriod } from './app_intents'

type DC = { light: string; dark: string }
const C = (light: string, dark: string): DC => ({ light, dark })

// 渐变背景：浅色左上近白→右下冰蓝；深色保持蓝灰→蓝绿
const BG = {
  light: {
    gradient: [
      { color: "#FAFDFE", location: 0 },
      { color: "#F2F8FC", location: 0.45 },
      { color: "#DAEDF9", location: 0.75 },
      { color: "#ADD9F3", location: 1 },
    ],
    startPoint: { x: 0.3, y: 0 },
    endPoint: { x: 0.7, y: 1 },
  },
  dark: {
    gradient: [
      { color: "#25282F", location: 0 },
      { color: "#232731", location: 0.45 },
      { color: "#28303F", location: 0.75 },
      { color: "#335A76", location: 1 },
    ],
    startPoint: { x: 0.3, y: 0 },
    endPoint: { x: 0.7, y: 1 },
  },
} as any

const ink = C("#1C1C1E", "#FFFFFF")
const gray = C("#5E6068", "#8E8E93")
const curveColor='#ef2c73',chip=C('#DDE9F2','#374150')
const full={maxWidth:'infinity',maxHeight:'infinity'} as const
type WidgetData=Quote & {settings:Settings; principal:string; result:string; money:(n:number)=>string}
function unitRate(n:number){
 const digits=Math.max(4,4-Math.floor(Math.log10(n)))
 if(digits>12||n>=1e10)return n.toExponential(4)
 return new Intl.NumberFormat('en-US',{maximumFractionDigits:digits}).format(n)
}
function percent(n:number){return `${n>=0?'+':''}${n.toFixed(4)}%`}
function tint(n:number){return n===0?gray:n>0?C('#087342','#58DE99'):C('#B12636','#FF8686')}
function stamp(date:string){
 if(date.length===10)return `${Number(date.slice(5,7))}月${Number(date.slice(8))}日`
 const d=new Date(date)
 return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}
function Caption({data}:{data:WidgetData}){
 if(!data.settings.showSource&&!data.offline)return null
 const source=data.source==='ecb'?'欧洲央行':SOURCE_MAP.get(data.source)?.name.replace('Frankfurter · ','')
 return <Text font={8.5} foregroundStyle={gray} lineLimit={1} minScaleFactor={0.65}>{`${data.offline?'缓存':'数据'} ${stamp(data.date)}${data.settings.showSource?' · '+source:''}`}</Text>
}
function Swap({data}:{data:WidgetData}){
 const {base,quote}=data.config
 return <Button buttonStyle="plain" intent={SwapExchangePair(`${base}/${quote}`)}>
  <HStack frame={{width:28,height:28}} background={<RoundedRectangle cornerRadius={14} fill={chip}/>}>
   <Image systemName="arrow.up.arrow.down" foregroundStyle={ink} font={14}/>
  </HStack>
 </Button>
}
function PairValues({data,large=false}:{data:WidgetData;large?:boolean}){
 const {base,quote}=data.config
 const small=Widget.family==='systemSmall'
 const codeWidth=39
 const row=(code:string,value:string)=><HStack spacing={large?12:7} frame={{maxWidth:'infinity',height:large?36:small?24:26}}>
  <HStack frame={{width:codeWidth,height:20}} background={<RoundedRectangle cornerRadius={6} fill={chip}/>}>
   <Text font={11} fontWeight="bold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.75}>{code}</Text>
  </HStack>
  <Text font={large?28:small?20:22} fontWeight="semibold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.35}>{value}</Text>
  <Spacer minLength={0}/>
 </HStack>
 const swap=<HStack frame={{width:codeWidth}}><Swap data={data}/></HStack>
 // 小号把剩余高度均分给按钮上下和单位汇率上方，避免留白集中在底部。
 if(small)return <VStack alignment="leading" spacing={0} frame={full}>
  {row(base,data.principal)}<Spacer minLength={0}/>
  {swap}<Spacer minLength={0}/>
  {row(quote,data.result)}<Spacer minLength={0}/>
 </VStack>
 return <VStack alignment="leading" spacing={10} frame={{maxWidth:'infinity'}}>
  {row(base,data.principal)}{swap}{row(quote,data.result)}
 </VStack>
}
function curve(data:WidgetData,width:number,height:number){
 const rows=data.records,first=Date.parse(rows[0].date),span=Date.parse(rows[rows.length-1].date)-first
 const {high,low}=statistics(rows)
 const points=rows.map(r=>[2+(Date.parse(r.date)-first)/(span||1)*(width-4),high===low?height/2:3+(high-r.rate)/(high-low)*(height-6)])
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${width*3}" height="${height*3}" viewBox="0 0 ${width} ${height}"><path d="${smoothPath(points)}" fill="none" stroke="${curveColor}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}
const shortcuts=[{days:1,label:'24小时'},{days:7,label:'7天'},{days:30,label:'1月'}]
function PeriodButtons({days,width,large}:{days:number;width:number;large:boolean}){
 const segment=(width-8)/3
 return <HStack spacing={4} frame={{width}}>
  {shortcuts.map(item=>{
   const selected=days===item.days
   return <Button key={String(item.days)} buttonStyle="plain" intent={SetExchangePeriod(String(item.days))}>
    <HStack frame={{width:segment,height:large?24:20}} background={<RoundedRectangle cornerRadius={7} fill={selected?'#C51D5B':chip}/>}>
     <Text font={large?11:10} fontWeight="semibold" foregroundStyle={selected?'#FFFFFF':ink} lineLimit={1} minScaleFactor={0.75}>{item.label}</Text>
    </HStack>
   </Button>
  })}
 </HStack>
}
function Trend({data,large,unit}:{data:WidgetData;large:boolean;unit:string}){
 const {days}=data.config,rows=data.records,valid=rows.length>1
 const label=PERIODS.find(p=>p.days===days)!.label
 const period=`${data.staleTrend?'缓存 · ':''}${label}`
 const note=data.staleTrend?period:shortcuts.some(item=>item.days===days)?'':label
 const width=Math.floor(Widget.displaySize.width-(large?36:28)),height=large?39:note?22:31
 const w=large?width:Math.floor(width*.48)
 return <VStack spacing={large?3:note?6:9} alignment="leading" frame={{width:w}}>
  {large?<HStack spacing={6}>
   <Text font={11} lineLimit={1} minScaleFactor={0.5} foregroundStyle={gray}>{unit}</Text><Spacer minLength={0}/>
   <PeriodButtons days={days} width={Math.min(150,w*.53)} large/>
  </HStack>:<PeriodButtons days={days} width={w} large={false}/>}
  {large||!note?null:<Text font={9} foregroundStyle={gray} lineLimit={1}>{note}</Text>}
  {valid?<SVG code={curve(data,w,height)} resizable frame={{width:w,height}}/>:<Text font={11} foregroundStyle={gray}>暂无走势</Text>}
  {large?null:<Metrics data={data} compact/>}
  {large?<HStack spacing={2}>
   <Text font={8} foregroundStyle={gray}>{valid?stamp(rows[0].date):''}</Text><Spacer/>
   <Text font={8} foregroundStyle={gray}>{period}</Text><Spacer/>
   <Text font={8} foregroundStyle={gray}>{valid?stamp(rows[rows.length-1].date):''}</Text>
  </HStack>:<Text font={10} foregroundStyle={gray} lineLimit={1} minScaleFactor={0.55}>{unit}</Text>}
 </VStack>
}
function Metrics({data,compact=false}:{data:WidgetData;compact?:boolean}){
 const stats=data.records.length?statistics(data.records):null
 const scaled=(rate:number)=>data.money(rate*data.settings.defaultAmount)
 const change=stats&&data.records.length>1?stats.change:null
 const cell=(title:string,value:string,color=ink)=>{
  const label=<Text font={compact?9:10} foregroundStyle={gray} lineLimit={1}>{title}</Text>
  const number=<Text font={compact?10:12} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.45}>{value}</Text>
  return <HStack spacing={compact?1:3} frame={{maxWidth:'infinity'}}>{label}<Spacer minLength={1}/>{number}</HStack>
 }
 const high=cell('最高',stats?scaled(stats.high):'—'),low=cell('最低',stats?scaled(stats.low):'—')
 const average=cell('平均',stats?scaled(stats.average):'—'),delta=cell('涨跌',change===null?'—':percent(change),tint(change??0))
 return <VStack spacing={8}>
  <HStack spacing={compact?7:16}>{high}{low}</HStack>
  <HStack spacing={compact?7:16}>{average}{delta}</HStack>
 </VStack>
}
function Face({data}:{data:WidgetData}){
 const {base,quote}=data.config,unit=`1 ${base} = ${unitRate(data.rate)} ${quote}`
 if(Widget.family==='systemSmall')return <VStack alignment="leading" spacing={3} frame={full}>
  <PairValues data={data}/>
  <Text font={10} foregroundStyle={gray} lineLimit={1} minScaleFactor={0.55}>{unit}</Text><Caption data={data}/>
 </VStack>
 if(Widget.family==='systemMedium')return <HStack spacing={10} frame={full}>
  <VStack alignment="leading" spacing={0} frame={full}>
   <Spacer minLength={0}/><PairValues data={data}/><Spacer minLength={0}/>
   <Caption data={data}/>
  </VStack>
  <Trend data={data} unit={unit} large={false}/>
 </HStack>
 return <VStack alignment="leading" spacing={3} frame={full}>
  <PairValues data={data} large/><Spacer minLength={2}/>
  <Trend data={data} unit={unit} large/><Spacer minLength={2}/>
  <Metrics data={data}/><Spacer minLength={2}/><Caption data={data}/>
 </VStack>
}
async function run(){
 let minutes=60,view
 try{
  const config=readWidget(),settings=readSettings()
  minutes=config.minutes
  const quote=await widgetData(config,settings.source,Widget.family!=='systemSmall')
  const {defaultAmount,decimals}=settings
  const money=new Intl.NumberFormat('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals}).format
  const result=money(convert(defaultAmount,config.base,config.quote,quote.snapshot))
  const data={...quote,settings,money,result,principal:defaultAmount.toLocaleString('en-US')}
  view=<Face data={data}/>
 }catch{
  view=<Text font={12} foregroundStyle={gray} lineLimit={3}>暂无可用汇率，请在换算设置中检查货币对或刷新</Text>
 }
 // 背景和内容分层，避免内容的内边距也把背景向内缩。
 Widget.present(
  <VStack spacing={0} frame={full} widgetBackground={BG}>
   <VStack spacing={0} frame={full} padding={{horizontal:Widget.family==='systemLarge'?18:14,vertical:11}}>{view}</VStack>
  </VStack>,
  {reloadPolicy:{policy:'after',date:new Date(Date.now()+minutes*60000)}}
 )
}
run()
