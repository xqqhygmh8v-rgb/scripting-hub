import {Navigation,NavigationStack,ScrollView,VStack,HStack,Spacer,Button,Text,Image,Picker,useState,Widget,Script} from "scripting"
import {panel,choice,appearance} from "./panel"
import {loadSleep} from "./sleep"

function Settings({initial}:{initial:Awaited<ReturnType<typeof loadSleep>>}){
 const [size,setSize]=useState(1)
 const [modes,setModes]=useState([choice(0,Widget.parameter||""),choice(1,Widget.parameter||""),false])
 const [result,setResult]=useState(initial)
 const data=result.days
 const [theme,setTheme]=useState(String(Storage.get("sleep.theme")||"auto"))
 const normal=appearance(theme)
 const [tone,setTone]=useState(0)
 const [ink,setInk]=useState(Storage.get("glass.ink")==="dark"?2:1)
 const [status,setStatus]=useState("")
 const dismiss=Navigation.useDismiss()
 const month=modes[size]
 const names=[["睡眠概览","睡眠日历"],["睡眠与趋势","月度统计与日历"],["完整睡眠报告"]]
 const width=size===0?158:316,height=size===2?332:size===0?158:150
 async function select(i:number){
   if(size===2)return
   if(Storage.set("sleep.layout."+size,i?"month":"week")===false){setStatus("无法保存，请重试");return}
   setModes(modes.map((v,j)=>j===size?i===1:v))
   setStatus("已保存")
   try{await Widget.reloadAll()}catch{setStatus("已保存，请手动刷新")}
 }
 async function refresh(){
   setStatus("正在读取睡眠记录…")
   try{setResult(await loadSleep(true));await Widget.reloadAll();setStatus("已请求刷新桌面组件")}
   catch{setStatus("刷新失败，请检查健康读取权限")}
 }
 return <NavigationStack>
   <ScrollView navigationTitle="小组件" toolbar={{cancellationAction:<Button title="关闭" action={dismiss}/>,primaryAction:<Button action={refresh}><Image systemName="arrow.clockwise"/></Button>}}>
    <VStack spacing={20} padding={{vertical:16,horizontal:12}}>
     <Picker title="尺寸" pickerStyle="segmented" value={size} onChanged={(v:number)=>{setSize(v);setStatus("")}}>
      <Text tag={0}>小</Text><Text tag={1}>中</Text><Text tag={2}>大</Text>
     </Picker>
     <VStack spacing={10}>
      <VStack spacing={0} background={tone?(ink===1?"#17365E":"#DAE7F5"):normal.background} clipShape={{type:"rect",cornerRadius:24}}>
       {panel(data,size,month,width,height,result.failed,24,tone?ink:normal.tone)}
      </VStack>
      <Text font={14} foregroundStyle="secondary">{names[size][month?1:0]+" · "+["小号","中号","大号"][size]}</Text>
     </VStack>
     <VStack spacing={8}>
      {names[size].map((name,i)=>
       <Button key={name} buttonStyle="plain" action={()=>select(i)}>
        <HStack spacing={12} padding={14} background={Number(month)===i?"#EAE8FF":"#F3F3F9"} clipShape={{type:"rect",cornerRadius:16}}>
         <Image systemName={size===2?"square.grid.2x2.fill":i?"calendar":"moon.stars.fill"} foregroundStyle="#6259D9"/>
         <Text font={16} fontWeight="semibold" foregroundStyle="#24213E">{name}</Text>
         <Spacer/>
         <Image systemName={Number(month)===i?"checkmark.circle.fill":"circle"} foregroundStyle="#6259D9"/>
        </HStack>
       </Button>)}
     </VStack>
     <Text font={13} foregroundStyle="secondary">{size===2?"大号同时显示概览和月历。":"点选即保存，同尺寸的桌面组件会一起更新。"}</Text>
     <VStack spacing={10}>
      <Text font={14} fontWeight="semibold">普通组件外观</Text>
      <Picker title="普通组件外观" pickerStyle="segmented" value={theme} onChanged={(v:string)=>{
       Storage.set("sleep.theme",v)
       setTheme(v);setTone(0);Widget.reloadAll()
      }}>
       <Text tag="auto">跟随系统</Text><Text tag="light">浅色</Text><Text tag="dark">深色</Text>
      </Picker>
      <Picker title="预览背景" pickerStyle="segmented" value={tone} onChanged={setTone}>
       <Text tag={0}>普通预览</Text><Text tag={1}>透明预览</Text>
      </Picker>
      <Text font={14} fontWeight="semibold">透明与模糊组件的文字颜色</Text>
      <Picker title="文字颜色" pickerStyle="segmented" value={ink} onChanged={(v:number)=>{
       Storage.set("glass.ink",v===2?"dark":"light")
       setInk(v);setTone(1);Widget.reloadAll()
      }}>
       <Text tag={1}>白字 · 深色壁纸</Text><Text tag={2}>深字 · 浅色壁纸</Text>
      </Picker>
      <Text font={12} foregroundStyle="secondary">预览使用示意底色。请在桌面选择透明或模糊组件。</Text>
     </VStack>
     <Text font={12} foregroundStyle="secondary">{result.time?(result.failed?"暂用缓存 · ":"上次读取 · ")+new Date(result.time).toLocaleString():"暂无可用记录"}</Text>
     <Text font={12} foregroundStyle="secondary">{result.stored===false?"本次缓存写入失败":result.failed||!result.time?"约 15 分钟后重试":"每 12 小时请求更新"}</Text>
     <Button title="刷新桌面小组件" action={refresh}/>
     {status?<Text font={12} foregroundStyle="secondary">{status}</Text>:null}
     <Text font={12} foregroundStyle="secondary">{"睡眠统计 · v"+(Script.metadata?.version || "1.1.0")}</Text>
    </VStack>
   </ScrollView>
 </NavigationStack>
}
async function main(){
 const initial=await loadSleep(true)
 if(initial.time&&!initial.failed){try{await Widget.reloadAll()}catch{}}
 await Navigation.present({element:<Settings initial={initial}/>})
 Script.exit()
}
main()
