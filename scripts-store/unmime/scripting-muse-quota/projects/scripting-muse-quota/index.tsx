import {Navigation,NavigationStack,ScrollView,VStack,HStack,Text,Button,Spacer,Widget,Script,Picker,Toggle,TextField,useState} from "scripting"
import {Panel,Metrics,Trend,paper,blue,ink,muted,green,warn} from "./ui"
import {capsuleStyle,saveCapsuleStyle,showPermanent,setShowPermanent,usageStats,pct,clearUsage,avatarName,key,cached,read,stamp,day,needsLogin,history,removeSession,enrolled,disabled} from "./data"
function Report(){
 const [period,setPeriod]=useState(7)
 const stats=usageStats(period)
 return <VStack spacing={14} alignment="leading">
  <Picker title="统计周期" value={period} onChanged={setPeriod} pickerStyle="segmented">
   <Text tag={7}>近 7 天</Text><Text tag={30}>近 30 天</Text>
  </Picker>
  <HStack spacing={0}><Spacer minLength={0}/><VStack spacing={12} padding={10} background={{style:paper,shape:{type:"rect",cornerRadius:16}}}>
   <Metrics w={264} stats={stats}/>
   <Trend w={264} stats={stats}/>
  </VStack><Spacer minLength={0}/></HStack>
  <HStack><Text bold>{period+" 天累计消耗"}</Text><Spacer/><Text foregroundStyle={blue} bold>{pct(stats.sum)}</Text></HStack>
  <Text font={12} foregroundStyle={muted}>{"按周额度计，日均只算有记录的 "+stats.valid+" 天。仅统计同一天、同一周期内读到的增量，可能低于全天实际消耗。"}</Text>
  <HStack><Text font={12} foregroundStyle={muted}>日期</Text><Spacer/><Text font={12} foregroundStyle={muted}>采样时段</Text><Spacer/><Text font={12} foregroundStyle={muted}>消耗</Text></HStack>
  {stats.list.slice().reverse().filter(d=>d.range).map(d=>
   <HStack key={String(d.id)}>
    <Text font={14} bold>{d.label}</Text><Spacer/>
    <Text font={12} foregroundStyle={muted}>{d.range+(d.changed?" · 分段":"")}</Text><Spacer/>
    <Text font={14} bold foregroundStyle={blue}>{pct(d.value)}</Text>
   </HStack>)}
  <Text font={12} foregroundStyle={muted}>— 表示采样不足。额度重置或回升时分段计算。仅在本机保留 30 天，重新登录会清空记录。</Text>
 </VStack>
}
function Home(){
 const dismiss=Navigation.useDismiss()
 const [style,setStyle]=useState(capsuleStyle())
 const [permanent,setPermanent]=useState(showPermanent())
 const [mode,setMode]=useState(1)
 const [q,setQ]=useState(cached())
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState("")
 const [name,setName]=useState(avatarName([Storage.get<string>(key+".name")]))
 async function reload(login=false){
   if(busy)return
   setBusy(true)
   try{
     const result=await read(login)
     setQ(result.q)
     setMsg(result.msg)
     const switched=login&&result.msg.startsWith("已登录")
     if(switched){setName("");Storage.remove(key+".name")}
     const updated=!result.msg||result.msg.includes("未识别形象名")
     if(updated)Storage.set(key+".check",true,{shared:true})
     if(updated||switched||needsLogin())Widget.reloadAll()
   }
   finally{setBusy(false)}
 }

 const logs=history() 
 function save(){
   if(name.trim()&&!avatarName([name])){setMsg("请填写形象名，或留空自动识别");return}
   Storage.set(key+".name",name.trim())
   Widget.reloadAll()
   setMsg("形象名已保存")
 }
 const stale=q&&(Date.now()-q.at>4500000||q.reset<=Date.now())
 return <NavigationStack><ScrollView toolbar={{topBarTrailing:<Button title="完成" action={()=>dismiss()}/>}} navigationTitle="Muse 额度监控" navigationBarTitleDisplayMode="inline">
 <VStack spacing={18} padding={14}>
  <Picker title="尺寸" value={mode} onChanged={setMode} pickerStyle="segmented">
   <Text tag={0}>小号</Text><Text tag={1}>中号</Text><Text tag={2}>大号</Text>
   <Text tag={3}>历史</Text>
  </Picker>
  {mode===3?<Report/>:<VStack spacing={16}>
  <Panel theme={style} permanent={permanent} mode={mode} w={mode===0?158:284} h={mode===0?158:mode===1?133:298} name={name.trim()} q={q} login={needsLogin()}/>
  <Picker title="组件样式" value={style} pickerStyle="segmented" onChanged={(value:number)=>{
    saveCapsuleStyle(value)
    setStyle(value)
    Widget.reloadAll()
  }}>
   <Text tag={0}>经典</Text><Text tag={1}>柔彩</Text><Text tag={2}>亮彩</Text>
  </Picker>
  <VStack spacing={12} alignment="leading">
   <HStack>
    <VStack alignment="leading" spacing={4}>
     <Text font={15} bold foregroundStyle={ink}>{"Muse · 1.5.1"}</Text>
     <Text font={12} foregroundStyle={stale?warn:muted}>{q?(stale?"上次数据  ":"更新于  ")+stamp(q.at):"暂无数据"}</Text>
    </VStack>
    <Spacer/><Button title={busy?"请稍候…":!enrolled()||needsLogin()?"登录 Muse":"刷新"} action={()=>reload(!enrolled()||needsLogin())} disabled={busy} buttonStyle="borderedProminent"/>
   </HStack>
   {needsLogin()&&!msg?<Text foregroundStyle={warn}>请重新登录 Muse，原有数据已暂停更新</Text>:msg?<Text font={13} foregroundStyle={/已登录|已保存/.test(msg)?green:warn}>{msg}</Text>:null}
   <HStack><Text foregroundStyle={muted}>下次重置</Text><Spacer/><Text bold>{q?day(q.reset):"—"}</Text></HStack>
   <Toggle title="显示永久额度" value={permanent} onChanged={value=>{
     setShowPermanent(value)
     setPermanent(value)
     Widget.reloadAll()
   }}/>
   {permanent?<HStack><Text foregroundStyle={muted}>永久额度</Text><Spacer/><Text foregroundStyle={green} bold>{q?.extra||"待同步"}</Text></HStack>:null}
   <HStack><Text foregroundStyle={muted}>形象名</Text><TextField title={q?.name||"自动识别"} value={name} onChanged={setName}/><Button title="保存" action={save}/></HStack>
   {enrolled()&&!needsLogin()?<Button title="切换 Muse 账号" action={()=>reload(true)} disabled={busy}/>:null}
   {enrolled()?<Button title="移除本机会话" disabled={busy} action={()=>{removeSession();setName("");Storage.remove(key+".name");Storage.remove(key,{shared:true});Storage.remove(key+".auth",{shared:true});setQ(null);setMsg("本机会话已移除");Widget.reloadAll()}}/>:<Text font={12} foregroundStyle={muted}>登录后，会话保存在本机钥匙串，供组件刷新。</Text>}
   {logs.length?<Text font={13} foregroundStyle={muted}>组件记录 · 含预览和手动刷新</Text>:null}
   {logs.slice(0,3).map(e=><Text key={String(e.at)} font={12} foregroundStyle={muted}>{stamp(e.at)+"   "+e.status}</Text>)}
   {q?<Button title="清除额度缓存与历史" disabled={busy} action={()=>{clearUsage();Storage.remove(key,{shared:true});setQ(null);setMsg("已清除，退出账号请在 Muse 内操作");Widget.reloadAll()}}/>:null}
  </VStack>
  </VStack>}
 </VStack></ScrollView></NavigationStack>
}
async function run(){await Navigation.present({element:<Home/>});Script.exit()}
run()
