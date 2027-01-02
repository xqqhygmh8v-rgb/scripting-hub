import {permit} from "./limit"
import {Link,Script,Widget,Navigation,NavigationStack,Form,Section,Toggle,Button,Text,TextField,useState} from "scripting"
import {load,getQuotaStats,clearWeatherCache,defaultParamKey,customHostKey,customKeyKey} from "./weather"

const fmtTime=(t:number)=>t?new Date(t).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):"未缓存"

function Options(){
  const [warning,setWarning]=useState(Storage.get<any>("daynight.q47.warnings"))
  const list=(warning?.list||[]).filter((x:any)=>x.end>Date.now())
  const [refs,R]=useState<string[]>(Storage.get<string[]>("daynight.q47.refs")||[])
  const [sparse,setSparse]=useState(Storage.get<boolean>("om43.sparse")===true)
  const [param,setParam]=useState(Storage.get<string>(defaultParamKey)||"")
  const [host,setHost]=useState(Storage.get<string>(customHostKey)||"")
  const [apiKey,setApiKey]=useState(Storage.get<string>(customKeyKey)||"")
  const [quota,setQuota]=useState(getQuotaStats())
  const dismiss=Navigation.useDismiss()
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState("")

  function refreshQuota(){
    setQuota(getQuotaStats())
  }

  async function preview(family:"systemSmall"|"systemMedium"){
    if(busy)return
    if(!permit()){setNotice("请稍后再试，每分钟最多手动刷新 3 次");return}
    setBusy(true)
    try{
      const state=await load(true,false)
      R(state.refs||[])
      setWarning(Storage.get<any>("daynight.q47.warnings"))
      refreshQuota()
      setNotice(state.error||state.info||(state.data?.previous?"定位暂不可用，按上次位置更新":state.data?.hourly?"显示本小时预报":"已加载"))
      if(!state.data)return
      Widget.reloadAll()
      await Widget.preview({family})
    }catch{setNotice("预览未完成，请检查定位和网络后重试")}
    finally{setBusy(false)}
  }

  return <NavigationStack><Form navigationTitle="昼夜天气">
    <Section>
      <Button title={busy?"正在更新…":"更新并预览中号组件"} action={()=>preview("systemMedium")}/>
      {notice?<Text font="caption" foregroundStyle="secondaryLabel">{notice}</Text>:null}
      <Button title={busy?"正在更新…":"更新并预览小号组件"} action={()=>preview("systemSmall")}/>
      <Text font="caption" foregroundStyle="secondaryLabel">小号显示温度、天气图标、城市、天气状况/AQI 圆点、动态提醒与预报高低温。轻点天气图标刷新。</Text>
    </Section>
    <Section>
      <Text fontWeight="semibold">气象预警</Text>
      <Text font="caption">{warning?.time?"上次查询 "+new Date(warning.time).toLocaleString():"预警尚未获取"}</Text>
      {list.length?list.map((x:any)=><Section key={x.id}>
        <Text fontWeight="semibold">{x.headline}</Text>
        <Text font="caption">{x.source+" · "+new Date(x.issued).toLocaleString()}</Text>
        <Text>{x.detail}</Text>
      </Section>):<Text font="caption">暂无可展示的预警记录</Text>}
      <Text font="caption">预警可能延迟或过时，请以当地气象部门最新发布为准。无标记不代表无风险。预警保留至官方失效时间（离线最长保留 6 小时，无失效时间时保留 3 小时）。</Text>
    </Section>
    <Section>
      <TextField title="默认 / 预览位置" value={param} onChanged={v=>{setParam(v);Storage.set(defaultParamKey,v.trim())}}/>
      <Text font="caption" foregroundStyle="secondaryLabel">支持填城市名（如 杭州、北京 海淀）或 城市|纬度,经度（如 上海|31.23,121.47），留空使用自动定位。桌面单组件也可在「长按组件 → 编辑小组件 → 参数」中独立指定不同城市。</Text>
      <Toggle title="中号仅显示温差达 6°C 的标注" value={sparse} onChanged={v=>{Storage.set("om43.sparse",v);setSparse(v);Widget.reloadAll()}}/>
      <Text font="caption" foregroundStyle="secondaryLabel">中号状态条默认标出未来 24 小时的最低温和最高温，时间以数字下方为准。开启后只标出与当前相差至少 6°C 的极值。全天取整后同温只标一次。</Text>
      <Text font="caption" foregroundStyle="secondaryLabel">浅色代表白天，深色代表夜间。晴天为暖金色，晴夜为靛蓝色，云量越大灰色越深，雾/霾为暖灰，沙尘为沙金色，大风为冷灰蓝，降雨为蓝色，冻雨为蓝紫，雷暴为紫色，降雪为冰青色。</Text>
    </Section>
    <Section>
      <Text fontWeight="semibold">配额、缓存与自定义接口</Text>
      <Text font="caption">{`24 小时请求配额：已用 ${quota.used} / ${quota.limit} 次（${quota.custom?"自定义接口":"内置共享接口"}）`}</Text>
      <Text font="caption" foregroundStyle="secondaryLabel">{`实况 ${fmtTime(quota.times.now)} · 逐小时 ${fmtTime(quota.times.hours)} · 预警 ${fmtTime(quota.times.alert)} · 空气 ${fmtTime(quota.times.air)}`}</Text>
      <Button title="清空天气缓存" action={()=>{clearWeatherCache();setWarning(Storage.get<any>("daynight.q47.warnings"));refreshQuota();Widget.reloadAll();setNotice("已清空天气缓存（保留 24 小时请求计数）")}}/>
      <TextField title="自定义 API Host" value={host} onChanged={v=>{setHost(v);Storage.set(customHostKey,v.trim());refreshQuota()}}/>
      <TextField title="自定义 API Key" value={apiKey} onChanged={v=>{setApiKey(v);Storage.set(customKeyKey,v.trim());refreshQuota()}}/>
      <Text font="caption" foregroundStyle="secondaryLabel">留空即使用内置共享配置；填入自己的和风天气 API Key 后，本机 24 小时配额上限放宽至 120 次（Host 留空默认使用 api.qweather.com）。</Text>
    </Section>
    <Section>
      <Text font="caption" foregroundStyle="secondaryLabel">点组件主体打开苹果天气，点右侧天气图标手动刷新，轻点中号底部色带可在「极简极值」与「全时段温度」间原地切换。与昨日同刻温差达 4°C 时自动提示冷暖变化。60 秒内最多 3 次，快速连点会合并。时间线按未来 24 小时整点及预警/AQI 到期时刻预排程。实况白天每 2 小时、夜间（00:00–06:00）每 6 小时更新，观测 90 分钟内优先显示实况；逐小时预报每 12 小时、国标 AQI 每 6 小时请求一次；预警常规每 3 小时查询，有预警时每小时查询，手动刷新至少间隔 30 分钟。离线失败不扣减配额，剩余配额优先保障逐小时与实况。</Text>
      <Text font="caption">天气按两位小数经纬度查询，优先显示区县。允许 Scripting 使用精确位置可提高定位准确度。定位不可用时使用 24 小时内上次位置。空气质量缺失时隐藏标签。</Text>
      <Link url="https://www.qweather.com/"><Text>数据来源 · QWeather</Text></Link>
      {refs.map((r,i)=>r.startsWith("https://")?<Link key={i} url={r}><Text font="caption">{r}</Text></Link>:<Text key={i}>{r}</Text>)}
      <Button title="完成" action={()=>dismiss()}/>
    </Section>
  </Form></NavigationStack>
}

async function main(){
  await Navigation.present({element:<Options/>})
  Script.exit()
}
void main()
