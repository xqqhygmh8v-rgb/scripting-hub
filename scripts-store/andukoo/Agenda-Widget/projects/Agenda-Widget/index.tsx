import {Navigation,NavigationStack,ScrollView,VStack,Button,Text,Image,Picker,useState,Widget,Script} from "scripting"
import {load,Data} from "./data"
import {palette,layout,panel,minutes,intervals} from "./panel"

function Settings({initial}:{initial:Data}){
 const dismiss=Navigation.useDismiss()
 const [data,setData]=useState(initial)
 const [size,setSize]=useState(1)
 const [todo,setTodo]=useState(layout(Widget.parameter||"")?1:0)
 const [theme,setTheme]=useState(String(Storage.get("agenda.theme")||"auto"))
 const [glass,setGlass]=useState(0)
 const [ink,setInk]=useState(Storage.get("agenda.ink")==="dark"?1:0)
 const [delay,setDelay]=useState(minutes())
 const [status,setStatus]=useState("")
 const colors=palette(theme,!!glass,ink===0)
 async function reload(){
  try{await Widget.reloadAll();setStatus("已请求刷新桌面组件")}
  catch{setStatus("刷新请求失败，请重试")}
 }
 function change(key:string,value:string|number,apply:()=>void){
  if(Storage.set("agenda."+key,value)===false){setStatus("未能保存设置");return}
  apply()
  reload()
 }
 async function refresh(){
  setStatus("正在读取…")
  setData(await load(true))
  await reload()
 }
 return <NavigationStack>
  <ScrollView navigationTitle="日程与待办" toolbar={{cancellationAction:<Button title="关闭" action={dismiss}/>,primaryAction:<Button action={refresh}><Image systemName="arrow.clockwise"/></Button>}}>
   <VStack spacing={16} padding={{vertical:14,horizontal:12}}>
    <Picker title="尺寸" pickerStyle="segmented" value={size} onChanged={setSize}>
     <Text tag={0}>小号</Text><Text tag={1}>中号</Text><Text tag={2}>大号</Text>
    </Picker>
    <VStack spacing={0} background={glass?(ink?"#D9E6F0":"#20354B"):colors.paper} clipShape={{type:"rect",cornerRadius:24}}>
     {panel(data,size,!!todo,size?316:158,size===2?332:158,colors,true)}
    </VStack>
    {size===0?<VStack spacing={7}>
     <Picker title="小号样式" pickerStyle="segmented" value={todo} onChanged={(v:number)=>change("small",v?"todo":"events",()=>setTodo(v))}>
      <Text tag={0}>近期日程</Text><Text tag={1}>近期待办</Text>
     </Picker>
     <Text font={12} foregroundStyle="secondary">切换后，桌面上所有小号组件一起更新。</Text>
    </VStack>:null}
    <VStack spacing={10}>
     <Text font={14} fontWeight="semibold">普通组件外观</Text>
     <Picker title="外观" pickerStyle="segmented" value={theme} onChanged={(v:string)=>change("theme",v,()=>{setTheme(v);setGlass(0)})}>
      <Text tag="auto">跟随系统</Text><Text tag="light">浅色</Text><Text tag="dark">深色</Text>
     </Picker>
     <Picker title="预览背景" pickerStyle="segmented" value={glass} onChanged={setGlass}>
      <Text tag={0}>普通预览</Text><Text tag={1}>透明预览</Text>
     </Picker>
     {glass?<Picker title="透明文字" pickerStyle="segmented" value={ink} onChanged={(v:number)=>change("ink",v?"dark":"light",()=>setInk(v))}>
      <Text tag={0}>白字 · 深色壁纸</Text><Text tag={1}>深字 · 浅色壁纸</Text>
     </Picker>:null}
     {glass?<Text font={12} foregroundStyle="secondary">以示意底色预览。桌面请选择透明或模糊组件。</Text>:null}
    </VStack>
    <VStack spacing={8}>
     <Text font={14} fontWeight="semibold">自动刷新间隔</Text>
     <Picker title="刷新间隔" pickerStyle="segmented" value={delay} onChanged={(v:number)=>change("minutes",v,()=>setDelay(v))}>
      {intervals.map((n,i)=><Text key={String(n)} tag={n}>{["30 分","60 分","6 时","12 时","24 时"][i]}</Text>)}
     </Picker>
     <Text font={12} foregroundStyle="secondary">{"每 "+(delay<120?delay+" 分钟":delay/60+" 小时")+" 请求刷新，实际时间由 iOS 安排。"}</Text>
    </VStack>
    <Button title="刷新桌面小组件" action={refresh}/>
    {status?<Text font={12} foregroundStyle="secondary">{status}</Text>:null}
    <Text font={12} foregroundStyle="secondary">日程与待办 · v1.0.0</Text>
   </VStack>
  </ScrollView>
 </NavigationStack>
}
async function main(){
 const initial=await load(true)
 try{await Widget.reloadAll()}catch{}
 await Navigation.present({element:<Settings initial={initial}/>})
 Script.exit()
}
main()
