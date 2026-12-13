import {Navigation,NavigationStack,TabView,Tab,List,Section,Text,Button,TextField,Picker,VStack,HStack,ZStack,Image,Spacer,AVPlayerView,PIPStatus,Script,Path,useState,useRef,useEffect,useObservable} from 'scripting'
import {call,importSource,importSources,fetchUrl,fetchMany,searchMany,threadStats,lastSearchChannel,lastBatchStats,builtIn,Source,SourceError,setSourceDir,sourcePath,checkSources} from './bridge'
type Episode={name:string,id:string,flag:string}
// 历史条目：同一部剧只留最新一条，按 vodId 去重，最多保留 20 条。
// sourceFile 用于续播时切回原源（全源结果可能来自任意源）；旧数据没有则退回当前源。
type HistoryEntry={vodId:string,title:string,sourceName:string,sourceFile?:string,epIndex:number,epName:string,seconds:number,updatedAt:number}
// 工作台一屏只呈现一个阶段：home=搜索段（底部 Tab 才是「首页」），lib=源库，detail=详情，req=请求头，diag=诊断。
// 底部横向导航条固定切换，不再全部堆在纵向滚动里。
type Stage='home'|'lib'|'detail'|'req'|'diag'
type BusyKey='lib'|'browse'|'result'|'detail'|'play'
type PageMode={kind:'search',key:string}|{kind:'cross',key:string}|{kind:'category',tid:string,name:string}|null
// 全源搜索结果：每条都带来源名（界面标注）和源文件（点开详情时切到该源）。
// 不带 __sourceFile 会导致用「当前源」去请求别人的 vod_id，报「目录不可用」。
type CrossItem=any&{__sourceName?:string,__sourceFile?:string,__sourceMs?:number}
// 全源搜索的短时记忆：同一个关键词短时间内再搜一次直接复用上次的结果，
// 不必把几百个源再跑一遍（一次全源搜索要一两分钟）。只保留最近几条、只存轻字段。
type GsHit={key:string,at:number,title:string,items:any[]}
const GS_TTL=10*60*1000
const GS_KEEP=3
// 源能力标记：懒探测 search 接口可用性，结果持久化到 Storage。
// searchable: undefined=未探测, true=已确认可搜, false=已确认不可搜（连续2次失败才标记）。
// failCount: 累计失败次数，偶发网络抖动不立即标记，避免误杀正常源。
// 工作台版本：诊断页显示、能力标记迁移都以它为准（每次发版只改这一处）。
const VER='1.0.0'
// 发布开关：true 时界面与日志会在版本号前加「测试版」前缀（留给后续候选版）；
// 首版为 false，界面只显示干净版本号 1.0.0，别处一行都不用改。
// 注意 VER 本身不要带中文：它还当源能力缓存的版本号用（capsVer），带前缀会让所有源重算一遍。
const BETA=false
const VER_TAG=(BETA?'测试版 ':'')+VER
// why 记录「为什么被判死」：syntax=源本身编译不过（与版本无关，升级也要留着），
// detail=站点明确不支持搜索（早期实现同口径），net=网络反复失败（可能是外部原因）。
// 没有这个字段，升级时只能一刀切，早期那批误判就是这么留下来的。
type SourceCaps={[file:string]:{searchable?:boolean,checkedAt?:number,failCount?:number,why?:'syntax'|'detail'|'net'}}
// 能力标记的进程内缓存：结果页每次渲染都要按文件查一遍（几百个源），
// 每次都 Storage 读取 + JSON.parse 会把按键响应拖慢；写入口统一到 saveCaps 时失效。
let capsMemo:SourceCaps|null=null
function chunk<T>(list:T[],size:number):T[][]{
 const rows:T[][]=[]
 for(let i=0;i<list.length;i+=size)rows.push(list.slice(i,i+size))
 return rows
}
// 结果卡尺寸：封面/剧名/源数三块都用同一组宽度，两列永远对齐。
// CARD_TITLE_H 取两行剧名的高度：单行剧名不再把整排顶得比旁边矮。
const CARD_W=140
const CARD_H=186
const CARD_TITLE_H=36
// 详情/播放的等待分两段，不再 5 秒就判死：
// 第一段先给一行「仍在等待」（软提示），第二段才真的报错。
// 慢源第一次加载 .py 本身就要 2~4 秒，5 秒往往连详情页都没打开；
// 真报错时把「当前用的是哪个源」写清楚，比让用户干等有用。
const DETAIL_TIMEOUT=12000   // 详情：12 秒还没回 → 先提示仍在等待
const DETAIL_GIVEUP=30000    // 详情：30 秒还没回 → 才算失败（慢源兜底）
const PLAY_SOFT=12000        // 播放：12 秒还没起播 → 先提示缓冲较慢
const PLAY_TIMEOUT=20000     // 播放：20 秒还没起播 → 报播放超时
// 给 Promise 加超时。超时抛的错误带 raw（原始文案），界面直接显示 raw，
// 不带 SourceError 的「来源错误：」前缀。
function withTimeout<T>(p:Promise<T>,ms:number,raw:string,kind:'source'|'timeout'='timeout'):Promise<T>{
 return new Promise<T>((resolve,reject)=>{
  let done=false
  const t=setTimeout(()=>{
   if(done)return
   done=true
   const e:any=new SourceError(kind,raw);e.raw=raw;reject(e)
  },ms)
  p.then(v=>{if(done)return;done=true;clearTimeout(t);resolve(v)})
   .catch(e=>{if(done)return;done=true;clearTimeout(t);reject(e)})
 })
}
// 结果列表每页多少张卡（15 行）。全源结果一次性都在内存里，所以翻页是本地切片，
// 不再用「显示更多」把 440 部拼成一长条 —— 提到最底下再往回找太费劲，也容易和源侧翻页撞在一起。
const RES_PAGE=30
// 列表里的剧名截到 16 个字：140pt 宽、两行高正好放下，再长只会溢出到隔壁列。
function shortName(s:string,max=16):string{
 const t=String(s??'').trim()
 return t.length>max?t.slice(0,max)+'…':t
}
// 时间只显示时分：结果页那句「缓存于 10:42」用，不必带日期。
function hhmm(t:number):string{
 const d=new Date(Number(t)||Date.now())
 return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)
}
import {expandCmsSources,directoryItems,extractDirectoryTargets,subscriptionChildren,SUB_FILE_RE} from './cms'
import {EP_COLS,EP_W,EP_PAGE,lineLabel,epLabels} from './labels'
import {normName,fingerprint,planBatch,dedupeExisting,baseNameOf} from './dedupe'
// 详情归一：健壮处理 list/str、HTML 实体、& 分隔兜底。
function _unescape(s:any):string{
 const t=String(s??'')
 return t.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'")
}
function _splitLines(v:any):string[]{
 if(v==null)return[]
 if(Array.isArray(v))return v.filter(Boolean).map(String)
 const s=String(v||'')
 return s?s.split('$$$'):[]
}
function parseEpisodes(v:any):Episode[]{
 const flags=_splitLines(v.vod_play_from)
 const linesRaw=_splitLines(v.vod_play_url)
 const eps:Episode[]=[]
 for(let li=0;li<linesRaw.length;li++){
  const flag=flags[li]??('线路'+String(li+1))
  let raw=_unescape(linesRaw[li]||'')
  // '&' 分隔兜底——只在整条线路没有 '#'、且至少两个 '名称$地址' 时才按 '&' 切。
  // 有 '#' 或只有一个 '$' 时 '&' 更可能是标题里的普通字符（如 "A & B"）。
  const parts=(raw.indexOf('#')>=0||raw.split('$').length<3)?raw.split('#'):raw.split(/&(?=[^&?=#]*\$)/)
  for(const seg of parts){
   const s=seg.trim()
   if(!s)continue
   const at=s.indexOf('$')
   if(at>=0)eps.push({name:_unescape(s.slice(0,at)),id:_unescape(s.slice(at+1)),flag})
   else eps.push({name:_unescape(s),id:'',flag})
  }
 }
 return eps
}
// 播放地址分类：源站返回的「地址」有时是网页（播放页）、有时是脚本/统计像素。
// 这两种丢给 AVPlayer 只会黑屏到 20 秒超时，先在本地判掉，直接说明原因。
type UrlKind='hls'|'video'|'page'|'other'
function urlKind(u:string):UrlKind{
 const s=String(u??'').trim()
 if(!/^https?:\/\//i.test(s))return 'other'
 const low=s.toLowerCase()
 if(/\.m3u8(\?|#|$)/.test(low)||/[?&]type=m3u8/.test(low))return 'hls'
 if(/\.(mp4|m4v|mov|flv|ts|mkv|webm|mp3|m4a|aac)(\?|#|$)/.test(low))return 'video'
 if(/\.(html?|php|aspx?|jsp|do)(\?|#|$)/.test(low))return 'page'
 if(/\/(play|vodplay|v_play|player)(\/|\?|$)/i.test(low))return 'page'
 return 'other'
}
// 线路成色：这条线路里有多少集本身就是 http 直链。直链线路不用再让 Python 去解析
// 播放页，播放成功率明显更高；「需解析」线路才是「点开没反应」的主要来源。
function lineDirect(eps:Episode[],flag:string):{ok:number,total:number}{
 let ok=0,total=0
 for(const e of eps){
  if(e.flag!==flag)continue
  total++
  const k=urlKind(e.id)
  if(k==='hls'||k==='video')ok++
 }
 return {ok,total}
}
// 默认线路：直链比例最高的那条（同比例保留源站原本的顺序）。
function bestLine(eps:Episode[]):string{
 let best='',bestRate=-1
 const seen:string[]=[]
 for(const e of eps){
  if(seen.indexOf(e.flag)>=0)continue
  seen.push(e.flag)
  const d=lineDirect(eps,e.flag)
  const rate=d.total?d.ok/d.total:0
  if(rate>bestRate){bestRate=rate;best=e.flag}
 }
 return best||String(eps[0]?.flag??'默认')
}
// 同一集在其它线路里的对照条目：先按集名找同名，找不到就按原序号 ——
// 各线路的集数不一定一一对应。用于「这条线路不通就就地试下一条」，不必换源重来。
function altCandidates(eps:Episode[],i:number):Episode[]{
 const cur=eps[i];if(!cur)return []
 const byFlag:Record<string,Episode[]>={}
 for(const e of eps)(byFlag[e.flag]??=[]).push(e)
 const pos=(byFlag[cur.flag]??[]).indexOf(cur)
 const out:Episode[]=[]
 for(const f of Object.keys(byFlag)){
  if(f===cur.flag)continue
  const list=byFlag[f]
  const hit=list.find(e=>e.name===cur.name)??list[pos>=0?pos:0]
  if(hit&&hit.id)out.push(hit)
 }
 return out
}
// m3u8 预检：播放列表本来就小（几 KB），取回来看到 #EXTM3U 才算活的。
// 死链在这里 6 秒判掉，不用让播放器黑屏 20 秒。预检走全局 HTTP 设置，
// 与源站自定义 Referer 可能不一致，所以只用来「先试下一条」，不作为最终结论。
async function hlsAlive(u:string):Promise<boolean>{
 try{const t=await fetchUrl(u,6000);return /#EXTM3U/i.test(t)}catch(e){return false}
}
// 相对地址补全（Scripting 里没有 Web 的 URL 对象，手写几行够用）。
function absUrl(u:string,base:string):string{
 const s=String(u??'').trim()
 if(/^https?:\/\//i.test(s))return s
 if(s.startsWith('//'))return 'https:'+s
 const m=/^(https?:\/\/[^/]+)/i.exec(base)
 const root=m?m[1]:''
 if(!root)return s
 if(s.startsWith('/'))return root+s
 const dir=base.replace(/[?#].*$/,'').replace(/\/[^/]*$/,'/')
 return dir+s
}
// 播放页捞地址：源站的解析规则跟不上改版时，地址往往还明明白白写在页面里
// （内嵌 JSON、<video src>、或某段 script 拼出来的 m3u8）。这里只认明确后缀，
// 优先 m3u8（体积小、起播快），捞不到就返回空串，如实报「页里也没有」。
function sniffMedia(text:string,base:string):string{
 // 页面里的地址常被 JSON 转义（斜杠前多一个反斜杠），先把这种写法还原成普通斜杠。
 const body=String(text??'').replace(/\\\//g,'/')
 const re=/(?:https?:)?\/\/[^\s"'<>()\\]+?\.(?:m3u8|mp4)(?:\?[^\s"'<>()\\]*)?/ig
 const hit=body.match(re)
 if(!hit||!hit.length)return ''
 const hls=hit.find(x=>/\.m3u8/i.test(x))
 return absUrl(String(hls??hit[0]),base)
}
// 注意：这个函数在组件外，**不能**调 pushDiag（那是组件内的函数，真机上会抛
// ReferenceError: Can't find variable: pushDiag），原因用返回值带给调用方去记日志。
async function sniffFromPage(page:string):Promise<{url:string,why:string}>{
 try{
  const txt=await fetchUrl(page,8000)
  const got=sniffMedia(txt,page)
  return {url:got,why:got?'':'播放页里没找到 m3u8/mp4：'+page.slice(0,120)}
 }catch(e){
  return {url:'',why:'播放页抓取失败：'+String(e).slice(0,100)}
 }
}
// —— 日志导出用到的文件（只做这一件事）——
// 屏幕上的日志只留 30 条，出 App 就没了；导出的目的是「从安装开始的全量」，
// 所以每一行都追加到 Documents/VideoHub/logs/diag.log，导出按钮把它复制成带日期的文件。
// 注意：这些状态**必须写在组件外**。放 App() 里会随每次重渲染被重置成空串，
// 导出读到的就是 0 行，而且每次落盘都用空串覆盖历史。
const LOG_KEEP=20000
// 屏幕上只显示「关键信息」：导入、清理、搜索结论、失败原因、协议异常、报错。
// 批次明细（每批多少源/通几个）、耗时构成这类细节不上屏 —— 它们照常写进文件，
// 导出就能完整看到。判据收在这一处，改这里即可，不必去几十个调用点加参数。
const KEY_LOG=/^(上次运行|Documents 目录|源目录里|已恢复|已把 |源文件缺失|启动清理|升级迁移|已自动重置|导入完成|链接导入|已彻底删除|已清空源库|清理重复源|清理坏源|全源搜索|内容判重|不可搜 |失败原因 TOP|仍有 |自检|源文件自检|已重置|播放失败|同步未完成|日志已导出|运行日志视图已清空|错误)/
let LOG_TEXT=''
let logBuf:string[]=[]
let logTimer:any=null
let logFlushing=false
function logDirNow():string{
 try{
  const docs=String((FileManager as any).documentsDirectory??'')
  return docs?Path.join(docs,'VideoHub','logs'):Path.join(Script.directory,'logs')
 }catch(e){return Path.join(Script.directory,'logs')}
}
function logFilePath():string{return Path.join(logDirNow(),'diag.log')}
async function bootLog():Promise<void>{
 try{
  await FileManager.createDirectory(logDirNow(),true)
  if(await FileManager.exists(logFilePath())){
   LOG_TEXT=String((await FileManager.readAsString(logFilePath()))??'')
  }
 }catch(e){LOG_TEXT=''}
}
async function flushLog():Promise<void>{
 if(logFlushing||!logBuf.length)return
 logFlushing=true
 const batch=logBuf
 logBuf=[]
 try{
  await FileManager.createDirectory(logDirNow(),true)
  LOG_TEXT=(LOG_TEXT?LOG_TEXT+'\n':'')+batch.join('\n')
  const arr=LOG_TEXT.split('\n')
  if(arr.length>LOG_KEEP)LOG_TEXT=arr.slice(arr.length-LOG_KEEP).join('\n')
  await FileManager.writeAsString(logFilePath(),LOG_TEXT)
 }catch(e){}
 logFlushing=false
}
function scheduleFlush(){
 if(logTimer!==null)return
 logTimer=setTimeout(()=>{logTimer=null;void flushLog()},1500)
}
function App(){
 const dismiss=Navigation.useDismiss()
 // Scripting 的 Storage.get() 返回的对象会被运行时冻结（readonly），
 // 直接对它做 push/delete/赋值会抛「Attempted to assign to readonly property」。
 // 统一深拷贝成普通 JS 对象。
 function thaw<T>(v:T):T{try{return v==null?v:JSON.parse(JSON.stringify(v))}catch(e){return v}}
 const storedHttp=thaw(Storage.get<{ua?:string,referer?:string,proxyUrl?:string,proxyMode?:string}>('http')??{})
 // builtIn 是 bridge 模块级对象，Scripting 会把它标成只读；
 // 放进 state / Storage 前先拷一份普通对象，避免后续写入触发 readonly。
 const bi:Source={file:builtIn.file,name:builtIn.name}
 // Scripting 被系统回收后重跑脚本时，10 分钟内的全源结果直接摆回来：
 // 「结果不要因为重启就被关掉」，这也正是短时记忆存在的意义。
 const boot=gsLatest()
 const bootKey=boot?String(boot.title??'').replace(/^全源搜索：/,''):''
 // 输入框保持空白、启动仍停「首页」：恢复的是结果，不是「替用户又搜了一次」。
 // 想看就点「结果」段；想复用就在输入框敲同一个关键词再点全源搜索（秒回，不跑源）。
 // 置顶源（多选，顺序即优先级）：一次读进 state，渲染排序直接用它，避免每次渲染读 Storage。
 const [pins,setPins]=useState<string[]>(pinList())
 const [sources,setSources]=useState<Source[]>([bi,...thaw(Storage.get<Source[]>('sources')??[])])
 const [source,setSource]=useState<Source>(bi)
 // 详情/播放所使用的源：与「当前源」分开。全源结果可能来自任意源，
 // 点开时详情切到该源，但返回浏览仍用用户原本选的源，上下文不打乱。
 const [detailSource,setDetailSource]=useState<Source>(bi)
 const [stage,setStage]=useState<Stage>('home')
 const [history,setHistory]=useState<Stage[]>([])
 const [query,setQuery]=useState('')
 const [title,setTitle]=useState(boot?String(boot.title??''):'首页推荐')
 const [items,setItems]=useState<any[]>(boot?thaw(boot.items):[])
 // 结果第几页（只在全源结果用，本地切片；单源结果走源侧翻页）。
 // 一次只渲染一页，几百部全渲染时每次按键重建整棵树，卡顿就出在这。
 const [resPage,setResPage]=useState(1)
 // 换一批列表就回到第 1 页：翻页/搜索后不该还停在上次看到的页码。
 // keepPage=true：全源搜索途中每来一批都刷新列表，但不能把正在翻页的人从第 3 页踢回第 1 页。
 function putItems(list:any[],keepPage=false){setItems(list);if(!keepPage)setResPage(1)}
 const [categories,setCategories]=useState<any[]>([])
 const [detail,setDetail]=useState<any>(null)
 const [episodes,setEpisodes]=useState<Episode[]>([])
 const [line,setLine]=useState('默认')
 // 全源结果合并后同一部剧有多个源站：详情页据此列出「按源站换源」。
 const [variants,setVariants]=useState<Array<{name?:string,file?:string,item:any}>>([])
// 换源默认只露 8 个站：一部片名可能命中几十个源站，全量平铺会把选集挤到看不见的地方。
const [vsOpen,setVsOpen]=useState(false)
 // 同名合并进来时先不碰任何源：true = 详情页只显示源站列表，等用户点一个再取选集。
 const [pickPending,setPickPending]=useState(false)
 // 选完源之后把注意力交给选集：详情标题与简介先让位，选集直接顶上来
 // （否则详情里那段简介有十几行，用户还得自己往下滑才看到选集）。
 const [epFocus,setEpFocus]=useState(false)
 // 详情/播放的超时或错误，就地显示在选集区/播放器下方，不只写进诊断日志。
 // detailWait/playWait 是「还没失败，只是慢」的软提示（橙色），和红色的报错分开。
 const [detailErr,setDetailErr]=useState('')
 const [detailWait,setDetailWait]=useState('')
 const [playErr,setPlayErr]=useState('')
 const [playWait,setPlayWait]=useState('')
 // 正在播的这一集的显示标签（第145集 / 145集 / HD中文字）：
 // 选集区标题用它报「当前播放：145集」，比报「N 线路 / M 集」有用得多 ——
 // 集数多到要翻页时，用户真正想知道的是「现在放到第几集」。
 const [playEp,setPlayEp]=useState('')
 // 本次结果是不是「全源搜索」给的、什么时候给的：结果页据此显示「复用/重搜」，
 // 也让「收起播放器」知道该回到结果列表而不是把结果清掉。
 const [gsKey,setGsKey]=useState(boot?String(boot.key??''):'')
 const [gsAt,setGsAt]=useState(boot?Number(boot.at||0):0)
 // 播放中的「换源」面板：正在放的这个源卡住了，就地换一个源，不用退出播放器再一层层点回去。
 const [swOpen,setSwOpen]=useState(false)
 // 首次安装 / 每次覆盖更新后的提醒（说明「正在下载文件」时该怎么处理）。
 // 只按版本记一次：同版本第二次启动不再弹，「稍后」则不写标记、下次启动还会出现。
 const seenVer=String(Storage.get<string>('seenVer')??'')
 const [guideOn,setGuideOn]=useState<boolean>(seenVer!==VER)
 // 选集翻页：单线路动辄上千集（实测 1158 集），全量渲染等于一次生成近 300 行 HStack，
 // List 会明显卡顿。按 EP_PAGE 一页翻，页码从 1 开始；换剧 / 切线路回到第 1 页。
 const [epPage,setEpPage]=useState(1)
 const [page,setPage]=useState(1)
 const [pageCount,setPageCount]=useState(1)
 const [mode,setMode]=useState<PageMode>(null)
 // 首页模块快速切换：home=工作台（搜索/浏览）、history=观看历史、category=分类、result=搜索/分类结果。
 // 顶部分段控件切换，不再全部纵向堆叠要上下滑。
 type HomeTab='home'|'history'|'category'|'result'
 const [homeTab,setHomeTab]=useState<HomeTab>('home')
 const [ua,setUa]=useState(storedHttp.ua??'')
 const [referer,setReferer]=useState(storedHttp.referer??'')
 const [proxyUrl,setProxyUrl]=useState(storedHttp.proxyUrl??'')
 const [proxyMode,setProxyMode]=useState(storedHttp.proxyMode??'auto')
 const [message,setMessage]=useState('选择来源后浏览首页或搜索。导入的 Python 文件会在本机执行，仅导入可信文件。')
 // 操作被前置条件挡住时的可见提示（关键词为空 / 没有源）。之前只写诊断日志，
 // 用户点「全源搜索」看不出任何变化，以为按钮坏了。
 // 结果页「回顶部」：Scripting 没有 ScrollViewReader，改 List 的 key 强制重建，
 // 新 List 的滚动位置从最上方开始——等价于「回到了列表顶部」。
 const [listEpoch,setListEpoch]=useState(0)
 const [notice,setNotice]=useState('')
 // 自检等诊断记录只写进「诊断」模块，不再挤在首页顶部。
 // 两层：diagLog 只收关键条目（屏幕上看到的），diagAll 收本次全部（点「展开全部」看）。
 // 跨启动的全量在文件里，导出用的是文件。
 const [diagLog,setDiagLog]=useState<string[]>([])
 // 「日志位置」点开后就地展开路径：诊断是独立 Tab，首页那行 notice 在这边看不见。
 const [logTip,setLogTip]=useState(false)
 const [diagAll,setDiagAll]=useState<string[]>([])
 // 启动时把存档里的源补进运行目录的进度（覆盖安装后可能要补几百个）。
 // 非空 = 正在同步：顶部常驻提示 + 搜索入口禁用，因为这时目录里还没有文件。
 const [syncProg,setSyncProg]=useState<{done:number,total:number}|null>(null)
 // 运行日志的精简只做减法、不丢信息：同一条连续重复只留一行并记次数、上限 30 条。
 // 收起时每条按 90 字截短（手机窄栏里一行字要占三四行），点「展开全部」看原文全文。
 let diagLast=''
 let diagLastN=0
 function pushDiag(text:string){
  const d=new Date()
  const t=('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)+':'+('0'+d.getSeconds()).slice(-2)
  const body=text.length>400?text.slice(0,400)+'…':text
  // 文件里每行都记（重复也记，分析要看真实频次），带日期才能跨天看；
  // 导出拿到的是这里的全量，屏幕只是它的摘要。
  logBuf.push(d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)+' '+t+' '+body)
  if(logBuf.length>=200)void flushLog()
  else scheduleFlush()
  // 本次会话的全部条目（「展开全部」用）。
  setDiagAll(prev=>[t+' '+body,...prev].slice(0,120))
  // 只有关键信息才上屏：批次明细、耗时构成这些细节不占屏幕，导出里能看全。
  if(!KEY_LOG.test(body))return
  if(body===diagLast){
   diagLastN++
   setDiagLog(prev=>[t+' '+body+'（×'+String(diagLastN)+'）',...prev.slice(1)].slice(0,30))
   return
  }
  diagLast=body
  diagLastN=1
  setDiagLog(prev=>[t+' '+body,...prev].slice(0,30))
 }
 function clearDiag(){
  diagLast=''
  diagLastN=0
  setDiagLog([])
  setDiagAll([])
 }
 // 日志位置：文件本来就在自动写（每条操作都追加），不用「导出」再复制一份。
// 按钮只负责告诉用户去哪儿找 —— 真实路径写进日志、提示里写主界面怎么点进去。
function showLogPath(){
 // 完整绝对路径只进日志文件（排查用），界面上只给「主界面怎么点进去」。
 try{pushDiag('日志位置：'+logFilePath())}catch(e){}
}
// 闪退面包屑：Scripting 崩掉时什么都不留，下次启动只能靠这一行知道「上次死在哪」。
 // 每步只写一次 Storage（几十字节），崩了之后启动时第一行就把它报出来。
 function crumb(stage:string){
  try{Storage.set('lastStage',{s:stage,t:Date.now()})}catch(e){}
 }
 function crumbDone(){
  try{Storage.set('lastStage',{s:'idle',t:Date.now()})}catch(e){}
 }
 // 同步期间的统一拦截文案：进度条在顶上，弹窗只补一句「为什么不能搜」。
 function setSyncBlockNotice(){
  const p=syncProg
  setNotice('源正在同步'+(p?'（'+String(p.done)+'/'+String(p.total)+'）':'')+'，完成前搜索会全部失败，请等同步结束')
  setHomeTab('home')
  pushDiag('同步未完成，已拦截搜索'+(p?'（'+String(p.done)+'/'+String(p.total)+'）':''))
 }
// 边导入边进源列表：每批写完立刻落 Storage 并刷新列表，不等全部结束。
 // 文件名用自增序号，避免同一毫秒内多次写入相互覆盖。
 const importSeqRef=useRef(0)
 // 把一个待写入的源归一成 {name,body,ext}：订阅展开出来的带 rule/cms/raw，
 // 文件选择器来的直接是 body（.py/.js/.json 原样落盘）。
 const toEntry=(s:any)=>{
  const name=String(s?.name??'').trim()
  if(typeof s?.body==='string'&&s.body.trim()){
   const ext=(name.match(/\.(py|js|json)$/i)?.[1]??'json').toLowerCase()
   return {name,body:s.body,ext}
  }
  // 老站源条目按既有映射落盘为 website_v2 规则，交给 v2 引擎执行。
  // 更早版本落盘的 {zhanyuan:...} 仍由 runtime.py 兼容，不再新写。
  // CMS 条目有两种形态：{cms:…}（旧）和扁平的 {name,type:'cms',url,…}
  // （cms.ts expandCmsSources 的产物）。之前只认 s.cms，扁平条目 body 变成空串，
  // 被 saveSources 当「空内容」过滤掉 —— 抓取 CMS 订阅看着跑完却一个源都没进库。
  const cmsEntry=s?.cms??((String(s?.type??'')==='cms'&&s?.url)?s:null)
  const body=s?.rule?JSON.stringify(s.rule,null,2):cmsEntry?JSON.stringify({sources:[cmsEntry]},null,2):String(s?.raw||'')
  return {name,body,ext:'json'}
 }
 // 导入结果的统一文案：新增 X 个、更新 Y 个、跳过 Z 个重复。
 function importSummary(st:{added:number,updated:number,skipped:number}):string{
  return '新增 '+String(st.added)+' 个源'+(st.updated?'、更新 '+String(st.updated)+' 个同名源':'')+(st.skipped?'、跳过 '+String(st.skipped)+' 个重复':'')
 }
 // 本地 .json 订阅导入：一份文件按 sites / apiyuan / sources / zhanyuan 等字段展开成多个源（字段名是订阅的既有写法）。
 // 之前 .json 被原样当成「一个源」落盘，而 runtime.py 的 _expand_metas 只取第一条，
 // 一份几百站的订阅最后只多出 1 个源 —— 等于没导入。
 // 认不出来的 JSON（单份 v2 规则、老格式 {zhanyuan:…}、陌生结构）仍原样落盘，
 // 交给对应引擎或 runtime 自己再尝试解析，不丢用户的文件。
 const jsonEntries=async(name:string,body:string):Promise<any[]>=>{
  let parsed:any=null
  try{parsed=JSON.parse(body)}catch(e){
   pushDiag('JSON 解析失败（'+name+'）：'+String(e).slice(0,80))
   return [{name,body}]
  }
  if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){
   const kind=String(parsed.type??'')
   if(parsed.schema==='any.website-source/v2'||kind==='website_v2'||kind==='generic_web')return [{name,body}]
   if(parsed.zhanyuan&&!Array.isArray(parsed.zhanyuan))return [{name,body}]
  }
  const srcs=expandCmsSources(parsed,name.replace(/\.json$/i,'')||'订阅源')
  if(srcs.length)return srcs.map((s:any)=>toEntry(s)).filter(e=>String(e.body).trim())
  // 多仓 {urls:[…]}：子仓地址得抓一遍才有 sites。本地文件也能用，不必先去「抓取」页。
  const kids=subscriptionChildren(parsed)
  if(kids.length){
   pushDiag('多仓订阅（'+name+'）：'+String(kids.length)+' 个子仓，开始抓取…')
   let texts:Array<string|null>=[]
   try{texts=await fetchMany(kids.map(k=>k.url),10000,6)}catch(e){texts=kids.map(()=>null)}
   const out:any[]=[]
   for(let i=0;i<kids.length;i++){
    const t=texts[i]
    if(!t||t.trimStart().startsWith('<'))continue
    try{out.push(...expandCmsSources(JSON.parse(t),kids[i].name||kids[i].url).map((s:any)=>toEntry(s)).filter(e=>String(e.body).trim()))}catch(e){}
   }
   if(out.length)return out
   pushDiag('多仓订阅（'+name+'）：子仓都没抓到可用源，原样保存该文件')
  }
  return [{name,body}]
 }
 // 单份规则 JSON 判定：v2 规则 / 老站源 / 单条 CMS 源。
 // 这些是「一份文件 = 一个源」，不能拿去当订阅展开（expandCmsSources 会返回空）。
 const ruleJson=(parsed:any):boolean=>{
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return false
  const kind=String((parsed as any).type??'')
  if((parsed as any).schema==='any.website-source/v2'||kind==='website_v2'||kind==='generic_web')return true
  if((parsed as any).zhanyuan&&!Array.isArray((parsed as any).zhanyuan))return true
  if(kind==='cms'&&(parsed as any).url)return true
  return false
 }
 // 用链接末段当源名：/source/示例影院.json → 示例影院
 const urlName=(u:string):string=>{
  try{
   const seg=String(u).split('?')[0].split('#')[0].split('/').filter(Boolean).pop()??''
   const name=decodeURIComponent(seg).replace(/\.(json|py|js|txt|list|m3u)$/i,'')
   return name||'链接源'
  }catch(e){return '链接源'}
 }
 // 链接导入：输入框里可填多行地址，逐条抓取并按形态分流——
 //   ① 目录页（HTML）→ 找数据接口 / 订阅直链，二次抓取展开；
 //   ② CMS 订阅（sites/apiyuan/sources/urls）→ 用 expandCmsSources 展开成多个源；
 //   ③ 单份 v2 规则 .json（本机这种）→ 原样落成一个源。
 // 以前只认 ①②，把 ③ 当「认不出源」丢掉，用户手里的 v2 .json 链接就永远导不进来。
 const importFromLinks=async(links:string[])=>{
  const urls=links.map(x=>String(x).trim()).filter(x=>/^https?:\/\//i.test(x))
  if(!urls.length){setNotice('先填链接（http 开头，可多行），再点「链接导入」');return}
  setNotice('')
  cancelRef.current=false
  const candidates:Array<{name:string,url:string}>=[]   // 需要二次抓取才能展开的订阅
  const singles:any[]=[]                                 // 抓到就是一份源
  let readFail=0
  setProgress(0)
  for(const u of urls){
   setProgressLabel('读取 '+u)
   let text=''
   try{text=await fetchUrl(u,15000)}catch(e){readFail++;pushDiag('抓取失败：'+u+'（'+String(e).slice(0,60)+'）');continue}
   if(text.trimStart().startsWith('<')){
    const t=extractDirectoryTargets(text,u)
    pushDiag('目录页：接口 '+String(t.apis.length)+' 个，订阅直链 '+String(t.links.length)+' 个')
    for(const api of t.apis){
     try{
      const got=await fetchUrl(api,15000)
      if(got.trimStart().startsWith('<'))continue
      const items=directoryItems(JSON.parse(got))
      if(items.length){pushDiag('接口 '+api+' 返回 '+String(items.length)+' 个订阅');candidates.push(...items);break}
     }catch(e){}
    }
    t.links.forEach(l=>candidates.push({name:urlName(l),url:l}))
    continue
   }
   let parsed:any=null
   try{parsed=JSON.parse(text)}catch(e){pushDiag('既不是目录页也不是 JSON：'+u);continue}
   if(ruleJson(parsed)){singles.push({name:urlName(u),body:text});continue}
   const kids=subscriptionChildren(parsed)
   if(kids.length){candidates.push(...kids);continue}
   const srcs=expandCmsSources(parsed,urlName(u))
   if(srcs.length){singles.push(...srcs.map((x:any)=>toEntry(x)));continue}
   pushDiag('这份 JSON 认不出源结构：'+u)
  }
  let added=0,updated=0,skipped=0
  if(singles.length){
   setProgressLabel('写入 '+String(singles.length)+' 个源…')
   const st=await saveSources(singles,(d,t)=>{setProgress(Math.round((d/Math.max(1,t))*100));setProgressLabel('写入 '+String(d)+'/'+String(t)+' 个源…')})
   added+=st.added;updated+=st.updated;skipped+=st.skipped
  }
  // 订阅列表：边抓边展开边入库，每批完成就进源库（失败的不再重试）。
  if(candidates.length){
   const BATCH=12
   const seen:any={}
   for(let b=0;b<candidates.length;b+=BATCH){
    if(cancelRef.current)break
    const slice=candidates.slice(b,b+BATCH)
    setProgressLabel('展开 '+String(b)+'/'+String(candidates.length)+'（已导入 '+String(added)+' 个源）')
    let texts:Array<string|null>=[]
    try{texts=await fetchMany(slice.map((c:any)=>c.url),8000,12)}catch(e){texts=slice.map(()=>null)}
    const batch:any[]=[]
    for(let i=0;i<slice.length;i++){
     const body=texts[i]
     if(!body||body.trimStart().startsWith('<'))continue
     let parsed:any=null
     try{parsed=JSON.parse(body)}catch(e){continue}
     if(ruleJson(parsed)){batch.push({name:urlName(slice[i].url),body});continue}
     const srcs=expandCmsSources(parsed,/\.(json|txt|list|m3u)$/i.test(String(slice[i].url))?undefined:String(slice[i].name))
     for(const x of srcs){
      const key=String(x.url||x.name).toLowerCase()
      if(seen[key])continue
      seen[key]=true
      batch.push(x)
     }
    }
    if(batch.length){
     const st=await saveSources(batch,(d,t)=>setProgressLabel('展开 '+String(b)+'/'+String(candidates.length)+'（本批写入 '+String(d)+'/'+String(t)+'，已导入 '+String(added)+' 个源）'))
     added+=st.added;updated+=st.updated;skipped+=st.skipped
    }
    const done=Math.min(b+slice.length,candidates.length)
    setProgress(Math.round((done/candidates.length)*100))
   }
  }
  setProgress(100)
  const summary=importSummary({added,updated,skipped})
  setProgressLabel('完成：'+summary)
  pushDiag('链接导入：'+String(urls.length)+' 个链接 → '+summary+(readFail?'，'+String(readFail)+' 个抓取失败':''))
  setTimeout(()=>{setProgress(null);setProgressLabel('')},1500)
 }
 // —— 源持久目录 ——
 // 只有把源文件放到「脚本容器之外」，覆盖安装才不会把它们一起替换掉。
 // Scripting 的 FileManager.documentsDirectory 是 App 级 Documents（文件 App 里能看到），
 // 覆盖安装脚本只会替换脚本容器，这个目录原样保留。
 // 另写一份 _index.json 清单：万一连 Storage 都被清空，也能按清单把源库重建出来。
 // 历史上源落在 Script.directory/sources，只在「Documents 不可用」时回退到这里。
 function docSrcDir():string{
  try{
   const docs=String((FileManager as any).documentsDirectory??'')
   return docs?Path.join(docs,'VideoHub','sources'):''
  }catch(e){return ''}
 }
 // 流式通道的落盘目录：**必须放在脚本容器之外**。
 // 早先试过把 .vh_live_*.jsonl 写在 Script.directory 里：真机上整批 40s 通 0、
 // 连一行阶段标记都没写出来 —— 最可能的原因是往脚本目录里新建文件触发了宿主的
 // 目录监听/重编译，正在跑的那次 Python 调用的回调就再也没回来。
 // Documents/VideoHub 是前端一直在写（sources/_index.json）的地方，已验证安全。
 function docLiveDir():string{
  try{
   const docs=String((FileManager as any).documentsDirectory??'')
   return docs?Path.join(docs,'VideoHub','live'):''
  }catch(e){return ''}
 }
 // 同步先认一次：Documents 是同步属性，渲染时就可用；createDirectory 是异步的，
 // 放在 initSourceDir 里补。这样第一次渲染起的路径拼接就已经指向持久目录。
 // 两个目录，各管一件事：
 //   SRC_DIR  = 持久存档（App 级 Documents，覆盖安装不动，权威副本）
 //   RUN_DIR  = 运行副本（脚本容器内 sources/，Python 侧一定读得到）
 // 为什么分开：Python 加载源时只认「项目 sources 目录」这一类白名单路径，
 // 且沙箱里对容器外目录的读权限不可假设。让 Python 只读容器内副本，
 // 持久性交给存档，启动时把存档同步进容器 —— 覆盖安装丢的是副本，存档还在。
 let SRC_DIR=''
 let RUN_DIR=''
 try{
  const d=docSrcDir()
  RUN_DIR=Path.join(Script.directory,'sources')
  SRC_DIR=d||RUN_DIR
  setSourceDir(RUN_DIR)
 }catch(e){}
 function srcDirNow():string{return SRC_DIR||Path.join(Script.directory,'sources')}
 function runDirNow():string{return RUN_DIR||Path.join(Script.directory,'sources')}
 const INDEX_FILE='_index.json'
 // 内置示例源可删：它是随包的离线示例，不再当「系统源」钉死在列表里。
 // 删掉之后写一个标记，启动时不再把它拷回目录、也不再塞回源库；
 // 「恢复示例源」把这个标记清掉并重新落地。
 function demoGone():boolean{
  try{return Storage.get<boolean>('demoGone')===true}catch(e){return false}
 }
 async function restoreDemo():Promise<void>{
  Storage.set('demoGone',false)
  try{
   const body=await FileManager.readAsString(Path.join(Script.directory,'sources',bi.file))
   if(body){
    await FileManager.writeAsString(Path.join(srcDirNow(),bi.file),body)
    await FileManager.writeAsString(Path.join(runDirNow(),bi.file),body)
   }
  }catch(e){}
  const rest=thaw(Storage.get<Source[]>('sources')??[]).filter(x=>x&&x.file&&x.file!==bi.file)
  Storage.set('sources',[bi,...rest]);setSources([bi,...rest])
  pushDiag('已恢复示例源 '+bi.name)
 }
 // 初始化持久目录：建目录 + 把随包的内置源覆盖进去（内置源随版本更新）。
 async function initSourceDir():Promise<{dir:string,fallback:boolean}>{
  let dir=''
  try{
   const d=docSrcDir()
   if(d){await FileManager.createDirectory(d,true);dir=d}
  }catch(e){}
  if(!dir)dir=Path.join(Script.directory,'sources')
  const fallback=(dir===runDirNow())
  SRC_DIR=dir
  setSourceDir(runDirNow())
  // 运行副本目录必须存在（覆盖安装后它还在，但首次或手动删过时可能没有）。
  try{await FileManager.createDirectory(runDirNow(),true)}catch(e){}
  try{
   // 示例源被用户删过就不再拷回来（否则删了又回来，用户以为删不掉）。
   if(!demoGone()){
    const body=await FileManager.readAsString(Path.join(Script.directory,'sources',bi.file))
    if(body){
     await FileManager.writeAsString(Path.join(dir,bi.file),body)
     if(dir!==runDirNow())await FileManager.writeAsString(Path.join(runDirNow(),bi.file),body)
    }
   }
  }catch(e){}
  // 升级迁移：包内 sources 里还留着的旧源（升级到本版时文件尚在的情况）拷到持久目录。
  // 只补缺，不覆盖：持久目录里已有同名文件说明是新版。
  try{
   const raw:any=await FileManager.readDirectory(Path.join(Script.directory,'sources'))
   const names:string[]=(Array.isArray(raw)?raw:[]).map((n:any)=>String(typeof n==='string'?n:(n&&n.name)||'')).filter(Boolean)
   for(const n of names){
    if(!/\.(py|js|json)$/i.test(n))continue
    if(n===bi.file||n===INDEX_FILE)continue
    const dst=Path.join(dir,n)
    let has=false
    try{has=await FileManager.exists(dst)}catch(e){has=false}
    if(has)continue
    const body=await FileManager.readAsString(Path.join(Script.directory,'sources',n))
    if(body)await FileManager.writeAsString(dst,body)
   }
  }catch(e){}
  return {dir,fallback}
 }
 // 清单落盘：源库每次变动后写一次，成本是一次小文件写入。
 async function writeIndex(){
  try{
   const users=thaw(Storage.get<Source[]>('sources')??[]).filter(s=>s&&s.file&&s.file!==bi.file)
   await FileManager.writeAsString(Path.join(srcDirNow(),INDEX_FILE),JSON.stringify(users))
  }catch(e){}
 }
 async function readIndex():Promise<Source[]>{
  try{
   const text=await FileManager.readAsString(Path.join(srcDirNow(),INDEX_FILE))
   const arr=JSON.parse(text)
   if(!Array.isArray(arr))return []
   return arr.filter((x:any)=>x&&x.file).map((x:any)=>({file:String(x.file),name:String(x.name||x.file)}))
  }catch(e){return []}
 }
 // 收录「目录里有、清单里没有」的源文件。
// 内置源换成了离线示例源，老版本在持久目录里留下的旧内置源（以及用户自己往
// 目录里丢的文件）不会出现在清单里；这里按文件名补登记，避免升级后这些源凭空消失。
// 只认 .py/.js/.json，内置源自己的文件与清单文件跳过。
async function adoptOrphans(known:Source[]):Promise<Source[]>{
 const have=new Set(known.map(s=>s.file))
 have.add(bi.file);have.add(INDEX_FILE)
 // 用户主动删掉的源留个墓碑：万一文件因为被占用没删掉，下次启动也别又「自己回来」。
 const gone=new Set<string>(thaw(Storage.get<string[]>('srcDeleted')??[]))
 let names:string[]=[]
 try{
  const raw:any=await FileManager.readDirectory(srcDirNow())
  names=(Array.isArray(raw)?raw:[]).map((n:any)=>String(typeof n==='string'?n:(n&&n.name)||'')).filter(Boolean)
 }catch(e){return []}
 const out:Source[]=[]
 for(const n of names){
  if(!/\.(py|js|json)$/i.test(n))continue
  if(have.has(n))continue
  if(gone.has(n))continue
  out.push({file:n,name:n.replace(/\.(py|js|json)$/i,'')})
 }
 return out
}
// 把存档里的源补进运行副本（缺的才拷）。覆盖安装后副本被清空，
// 启动时这一步把用户导入的源原样搬回来；平时是空操作。
// 覆盖安装后要补几百个文件，同步期间**必须让用户看见进度**——
// 这段时间运行目录里还没有源文件，用户这时去搜索，看到的会是「每个源都失败」。
async function syncVaultToRun():Promise<number>{
 const vault=srcDirNow(),run=runDirNow()
 if(vault===run)return 0
 const all=thaw(Storage.get<Source[]>('sources')??[]).filter(x=>x&&x.file&&x.file!==bi.file)
 if(!all.length)return 0
 // 先把运行目录的文件名列出来（一次调用），省掉几百次 exists()：
 // 以前每个源都要一次桥调用，几百个源光判存在就要好几秒，而这几秒用户毫无反馈。
 let have=new Set<string>()
 try{
  const raw:any=await FileManager.readDirectory(run)
  have=new Set((Array.isArray(raw)?raw:[]).map((n:any)=>String(typeof n==='string'?n:(n&&n.name)||'')).filter(Boolean))
 }catch(e){}
 const missing=all.filter(s=>!have.has(s.file))
 if(!missing.length)return 0
 // 进度：done/total，UI 顶部常驻一条橙色提示，并禁用搜索按钮。
 let copied=0,done=0
 setSyncProg({done:0,total:missing.length})
 // finally 必须清：这个状态非空就会一直禁用搜索按钮，
 // 中途抛异常不清的话，用户会以为「同步卡死、按钮全灰」。
 try{
  const SIZE=24
  for(let b=0;b<missing.length;b+=SIZE){
   const slice=missing.slice(b,b+SIZE)
   // 并行写：Scripting 的读写都是异步的，串行拷几百个会明显变慢。
   await Promise.all(slice.map(async s=>{
    try{
     const body=await FileManager.readAsString(Path.join(vault,s.file))
     if(body){await FileManager.writeAsString(Path.join(run,s.file),body);copied++}
    }catch(e){}
   }))
   done+=slice.length
   setSyncProg({done:Math.min(done,missing.length),total:missing.length})
  }
 }finally{
  setSyncProg(null)
 }
 return copied
 }

 // —— 覆盖安装自愈（二级兜底）——
 // Scripting「覆盖安装」会整体替换脚本目录：sources/ 里导入的 .py/.json 全没了，
 // 而 Storage 里的源列表还在。条目在、文件没了 → 全源搜索每个源都 FileNotFoundError，
 // 用户看到的就是「导入的源一个都调不动」。所以在落盘的同时把正文备份进 Storage，
 // 启动（以及每次全源搜索前）发现文件缺失就写回去，不必重新导入。
 // 分块存：Storage.set 是整键写入，几百个源逐个键写会明显卡住导入，
 // 这里按固定条数分块（键 = srcBulk.<ts>_<n>），索引 srcIndex 记住「文件 → 块」。
 const ARCHIVE_BULK=25
 // 单份源正文过大时不备份（几百 KB 的巨源极少，写进 Storage 反而拖慢启动）。
 const ARCHIVE_MAX=300000
 function archiveIndex():Array<{f:string,k:string}>{return thaw(Storage.get<Array<{f:string,k:string}>>('srcIndex')??[])}
 function archiveGet(file:string):string{
  try{
   const hit=archiveIndex().find(x=>x.f===file)
   if(!hit)return ''
   const bulk=Storage.get<Record<string,string>>(hit.k)
   const body=bulk?bulk[file]:''
   return typeof body==='string'?body:''
  }catch(e){return ''}
 }
 function archivePut(rows:Array<{file:string,body:string}>){
  const usable=rows.filter(r=>r&&r.file&&r.body&&r.body.length<=ARCHIVE_MAX)
  if(!usable.length)return
  const idx=archiveIndex()
  const known=new Set(idx.map(x=>x.f))
  let n=0
  for(let b=0;b<usable.length;b+=ARCHIVE_BULK){
   const chunk=usable.slice(b,b+ARCHIVE_BULK)
   const key='srcBulk.'+Date.now()+'_'+String(n++)
   const payload:Record<string,string>={}
   for(const r of chunk)payload[r.file]=r.body
   try{Storage.set(key,payload)}catch(e){continue}
   for(const r of chunk)idx.push({f:r.file,k:key})
  }
  Storage.set('srcIndex',idx)
 }
 // 彻底删除：连 Storage 里的正文备份一起抹掉。
 // 只删索引的话，正文还留在 srcBulk.* 分块里——源列表看不见了，备份却一直在，
 // 下次「恢复缺失文件」还可能把它写回来，等于删不掉。
 function archivePurge(file:string){
  try{
   const idx=archiveIndex()
   const hit=idx.find(x=>x.f===file)
   if(hit){
    const bulk=thaw(Storage.get<Record<string,string>>(hit.k)??{}) as Record<string,string>
    if(Object.prototype.hasOwnProperty.call(bulk,file))delete bulk[file]
    // 分块空了就把整个键删掉，别留下空壳占空间。
    if(!Object.keys(bulk).length)Storage.remove(hit.k)
    else Storage.set(hit.k,bulk)
   }
   Storage.set('srcIndex',idx.filter(x=>x.f!==file))
  }catch(e){}
 }
 // 校验一批源文件；缺失的先按备份写回，写不回来的才算真丢。
 async function repairMissing(list:Source[]):Promise<{restored:number,lost:Source[]}>{
  const out:{restored:number,lost:Source[]}={restored:0,lost:[]}
  const dir=srcDirNow()
  // 索引与分块各读一次：几百个缺失文件逐个读 Storage 会拖慢启动。
  const keyOf=new Map<string,string>(archiveIndex().map(x=>[x.f,x.k]))
  const bulkCache=new Map<string,Record<string,string>>()
  const bodyOf=(file:string):string=>{
   const key=keyOf.get(file)
   if(!key)return ''
   let bulk=bulkCache.get(key)
   if(!bulk){try{bulk=thaw(Storage.get<Record<string,string>>(key)??{})}catch(e){bulk={}};bulkCache.set(key,bulk)}
   const v=(bulk as any)[file]
   return typeof v==='string'?v:''
  }
  // 一次列目录拿到「哪些文件真在」，避免几百个源逐个 exists（每次都是异步 IO）。
  // 列目录失败才退回逐个判断 —— 注意 exists 是异步接口，必须 await：
  // 不 await 拿到的是 Promise（恒为真值），「文件没了」会被判成存在，自愈永远不触发。
  let present:Set<string>|null=null
  try{
   const raw:any=await FileManager.readDirectory(dir)
   if(Array.isArray(raw)){
    present=new Set(raw.map((n:any)=>String(typeof n==='string'?n:(n&&n.name)||'')).filter(Boolean))
   }
  }catch(e){present=null}
  for(const s of list){
   let ok=false
   if(present)ok=present.has(s.file)
   else try{ok=await FileManager.exists(Path.join(dir,s.file))}catch(e){ok=true}
   if(ok)continue
   const body=bodyOf(s.file)
   if(body){
    try{await FileManager.writeAsString(Path.join(dir,s.file),body);out.restored++;continue}catch(e){}
   }
   out.lost.push(s)
  }
  return out
 }
 // 统一的落盘入口：先按「内容指纹 + 名称归一」去重，再 add / replace / skip。
 // 重复导入同一个源时不会再往源库多塞一条（以前每次都新增，源库被撑大、
 // 全源搜索把同一个源搜好几遍）。
 // onStep：每写完一小批就回报「已写多少 / 共多少」，导入大订阅时界面才有具体进度。
 const saveSources=async(items:any[],onStep?:(done:number,total:number)=>void):Promise<{added:number,updated:number,skipped:number,files:Source[]}>=>{
  const st:{added:number,updated:number,skipped:number,files:Source[]}={added:0,updated:0,skipped:0,files:[]}
  if(!items?.length)return st
  const incoming=items.map(toEntry).filter(e=>e.name&&e.body.trim())
  const CHUNK=16
  const sourcesDir=srcDirNow()
  // 旧文件的指纹只读同名候选：几百个源全读一遍在 iOS 上要好几秒。
  // 约定：fpOf 返回文件**内容**，planBatch 内部再算指纹（别在这里先算一次，
  // 那样会拿「指纹的指纹」去和内容指纹比，永远不相等，去重永远不生效）。
  const fpOf=async(file:string):Promise<string>=>{
   try{return await FileManager.readAsString(Path.join(sourcesDir,file))}catch(e){return ''}
  }
  for(let b=0;b<incoming.length;b+=CHUNK){
   const slice=incoming.slice(b,b+CHUNK)
   const all=thaw(Storage.get<Source[]>('sources')??[])
   const plans=await planBatch(all,slice,fpOf)
   const addedRows:Source[]=[]
   const replaced:Array<{oldFile:string,row:Source}>=[]
   const archived:Array<{file:string,body:string}>=[]
   // 并行写盘：Scripting 的 writeAsString 是异步的，串行写 500 个会明显变慢。
   await Promise.all(plans.map(async(p,i:number)=>{
    if(p.action==='skip'){st.skipped++;return}
    const ext=slice[i]?.ext??'json'
    try{
     if(p.action==='replace'&&p.file){
      // 同名但内容变了：写一份新文件、把条目指过去，旧文件留在目录里不删。
      // 覆盖旧文件会丢掉用户原来那份源（同名不一定是同一个站），宁可留个孤儿文件。
      const file='import_'+Date.now()+'_'+String(importSeqRef.current++)+'.'+ext
      await FileManager.writeAsString(Path.join(sourcesDir,file),p.body)
      replaced.push({oldFile:p.file,row:{file,name:p.name}})
      archived.push({file,body:p.body})
      st.updated++
      return
     }
     const file='import_'+Date.now()+'_'+String(importSeqRef.current++)+'.'+ext
     await FileManager.writeAsString(Path.join(sourcesDir,file),p.body)
     addedRows.push({file,name:p.name})
     archived.push({file,body:p.body})
     st.added++
    }catch(e){st.skipped++;pushDiag('跳过 '+p.name+'：'+String(e).slice(0,60))}
   }))
   // 正文备份：覆盖安装后靠它把文件写回来（写盘成功才备份，避免存进半截内容）。
   archivePut(archived)
   const replacedRows=replaced.map(r=>r.row)
   st.files.push(...addedRows,...replacedRows)
   if(addedRows.length||replaced.length){
    const fix:Record<string,Source>={}
    for(const r of replaced)fix[r.oldFile]=r.row
    const merged=all.map(s=>fix[s.file]?fix[s.file]:s).concat(addedRows)
    Storage.set('sources',merged)
    setSources([bi,...thaw(merged)])
   }
   if(onStep)onStep(Math.min(b+CHUNK,incoming.length),incoming.length)
  }
  await writeIndex()
  // 重新导入了同名文件：把墓碑清掉，否则以后这个文件名再缺也不会被孤儿登记接回来。
  try{
   const tomb=thaw(Storage.get<string[]>('srcDeleted')??[])
   const names=new Set(st.files.map(f=>f.file))
   const left=tomb.filter(x=>!names.has(x))
   if(left.length!==tomb.length)Storage.set('srcDeleted',left)
  }catch(e){}
  // 导入完立刻补进运行副本，否则下一次搜索会读不到刚导入的源。
  await syncVaultToRun()
  return st
 }
 // 去重不再有独立按钮：导入时 saveSources 已按「同名 + 内容指纹」自动比对，
 // 启动时再合并一次历史遗留的同名组（见下方启动自检里的 dedupeExisting）。
 const [busy,setBusy]=useState<Record<BusyKey,boolean>>({lib:false,browse:false,result:false,detail:false,play:false})
 const busyRef=useRef<Record<BusyKey,boolean>>({lib:false,browse:false,result:false,detail:false,play:false})
const [libFilter,setLibFilter]=useState('')
const [libExpanded,setLibExpanded]=useState(false)
 const [importUrl,setImportUrl]=useState('')
 // 链接导入的输入框不常驻（占一行、平时又不用）：点「导入」→「导入链接」才展开，
 // 粘贴或输入后停一下自动开始导入，不用再点第二次。
 const [linkOpen,setLinkOpen]=useState(false)
 const linkTimer=useRef<any>(null)
 // 「导入」先弹出二选一：源文件 / 链接。以前是并排两个按钮，功能重复又占位置。
 const [importMenu,setImportMenu]=useState(false)
// 彻底删除的待确认目标：非空即弹确认框，确认后连文件带备份一起清掉。
const [delTarget,setDelTarget]=useState<Source|null>(null)
// 一键全删的待确认标记：与 delTarget 共用同一个弹窗（Scripting 一个 List 只能挂一个）。
const [delAll,setDelAll]=useState(false)
// 「清理重复源」的待确认标记：同样共用那个弹窗（第三分支）。
const [delDup,setDelDup]=useState(false)
// 清理坏源（编译不过的）也共用这个弹窗。
const [delBad,setDelBad]=useState(false)
// 「整理」面板：清理重复 / 重置标记 / 全删 / 恢复示例源都收在这里，平时不占地方。
const [libTools,setLibTools]=useState(false)
 // 抓取可中途取消：展开几百个订阅时用户可能等不及。
 const cancelRef=useRef(false)
 // 搜索中途停止：一次全源搜索要遍历几百个源、一两分钟，用户等不及要能停。
 // 停止只跳过「还没跑到的批次/复搜回路」，已经拿到的结果照常合并上屏。
 const stopRef=useRef(false)
 const [stopping,setStopping]=useState(false)
 // 「搜索」段的换源：不切 Tab（TabView 的选中在按钮动作里改不动，赋值 tabSel 也试过），
 // 直接把源列表摊在这一段里。选完就地收起，用户还在原来的搜索框上。
 const [homePick,setHomePick]=useState(false)
 // 停止信号：和「正在等这一批 Python 返回」的 await race 起来。
 // 不这么做的话，按停止后要等当前 48 源那一批跑完（十几秒到半分钟）才收尾 —— 真机反馈「按了有延迟」。
 const stopSignalRef=useRef<null|(()=>void)>(null)
 const [progress,setProgress]=useState<number|null>(null)
 const [progressLabel,setProgressLabel]=useState('')
// 播放器在组件内 useRef 懒初始化（已验证可用）。
// 模块级 new AVPlayer() 会在无视图上下文时实例化导致渲染空白，禁止。
const [playing,setPlaying]=useState(false)
 const [pipActive,setPipActive]=useState(false)
 const p=useRef<AVPlayer|null>(null);if(!p.current)p.current=new AVPlayer();const player=p.current
 const pipStatus=useObservable<PIPStatus>()
 const active=useRef<{source:Source,vodId:string,episodes:Episode[],index:number,title:string}|null>(null),alive=useRef(true),generation=useRef(0)
 // 播放就绪超时的定时器（换集/换源时要先清掉上一个）。
 // playSoftTimer 是「先提示还在缓冲」的那一段，比 playTimer 早到。
 const playTimer=useRef<any>(null)
 const playSoftTimer=useRef<any>(null)
 // 详情请求的序号：等待期间用户又点了别的源站，先回来的旧结果不能再往界面上盖。
 const detailSeq=useRef(0)
 const [historyList,setHistoryList]=useState<HistoryEntry[]>(thaw(Storage.get<HistoryEntry[]>('history')??[]))
 const resume=historyList[0]??null
 function loadHistory():HistoryEntry[]{return thaw(Storage.get<HistoryEntry[]>('history')??[])}
 function writeHistory(entry:HistoryEntry,commit=true){
  const all=loadHistory().filter(h=>h.vodId!==entry.vodId)
  all.unshift(entry)
  Storage.set('history',all.slice(0,20))
  // commit=false 用于每秒的进度落盘：只写 Storage，不触发 setState。
  if(commit)setHistoryList(thaw(Storage.get<HistoryEntry[]>('history')??[]))
 }
 // 忙碌按阶段分域：播放解析中仍可切源、浏览、搜索。ref 持有真值，避免两域并发时互相回滚。
 function mark(key:BusyKey,value:boolean){busyRef.current={...busyRef.current,[key]:value};setBusy(busyRef.current)}
 async function task(key:BusyKey,fn:()=>Promise<void>){
  if(busy[key])return
  mark(key,true)
  try{await fn()}catch(e){if(alive.current)pushDiag('错误：'+String(e))}finally{if(alive.current)mark(key,false)}
 }
 // 取详情可以被「点别的源站」直接打断：真机日志里，一部剧合并出的那批源站前两个各等满 30 秒，
 // 期间所有源站按钮都是灰的 —— 只能干等。这里不再排队，点谁就作废前一个（detailSeq 兜住
 // 迟到的结果与报错），并把忙碌标记直接转给新的这次。
 async function taskDetail(fn:()=>Promise<void>){
  detailSeq.current++
  mark('detail',true)
  try{await fn()}catch(e){if(alive.current)pushDiag('错误：'+String(e))}finally{if(alive.current)mark('detail',false)}
 }
 // 最近一次 Python 日志：详情返回空时把里面的 [diag] 原因带进错误提示，
 // 用户不用翻诊断页就知道是网络失败还是选择器没命中。
 let lastPyLog=''
 // Python 日志不再上屏（诊断页只留几条关键行），但留着原文供 pushDiag 里的 [diag] 提取用。
 function applyLogs(text:string){if(!text)return;lastPyLog=text}
 function diagHint(prefix:string):string{
  const line=lastPyLog.split('\n').filter(l=>l.indexOf('[diag] '+prefix)>=0).pop()
  if(!line)return ''
  return '（'+line.replace('[diag] ','').slice(0,120)+'）'
 }
 // 启动自检（顺序很重要）：
 //   1. 把源目录指到 App 级 Documents（容器之外，覆盖安装不动）；
 //   2. 源列表为空时按持久目录的 _index.json 重建（Storage 被清也能救回来）；
 //   3. 逐个确认文件在，缺的先用 Storage 备份写回，写不回来的才剔出源库。
 useEffect(()=>{
  void (async()=>{
   // 先把历史日志读回来，后面每行都往它后面追加（不读就写会把上次的记录覆盖掉）。
   await bootLog()
   if(boot){
    setNotice('已恢复 '+hhmm(boot.at)+' 的全源结果（'+String(boot.items.length)+' 部），在「结果」段；再搜同一个关键词会直接复用')
    pushDiag('启动：恢复 '+String(boot.items.length)+' 部全源结果（关键词「'+bootKey+'」，'+hhmm(boot.at)+' 那次搜索，10 分钟内有效）')
   }
   // 上一次是不是崩的：面包屑停在非 idle 就说明那个阶段没走完。
   try{
    const last=Storage.get<{s?:string,t?:number}>('lastStage')
    if(last&&last.s&&last.s!=='idle'){
     const age=last.t?Math.max(0,Math.round((Date.now()-last.t)/1000)):0
     pushDiag('上次运行在「'+String(last.s)+'」中断（'+(age?String(age)+' 秒前':'未知时间')+'）：如果那次是闪退，死点就在这里')
    }
   }catch(e){}
   crumb('启动自检')
   try{
    const {fallback}=await initSourceDir()
    if(fallback)pushDiag('Documents 目录不可用，源文件仍落在脚本目录（覆盖安装会丢）')
    const stored=thaw(Storage.get<Source[]>('sources')??[]).filter(s=>s&&s.file)
    let users=stored.filter(s=>s.file!==bi.file)
    if(!users.length){
     const idx=await readIndex()
     if(idx.length){
      users=idx
      pushDiag('已按持久目录清单恢复 '+String(idx.length)+' 个源条目')
     }
    }
    const {restored,lost}=await repairMissing(users)
    const lostFiles=new Set(lost.map(l=>l.file))
    let valid=users.filter(s=>!lostFiles.has(s.file))
    // 目录里有、清单里没有的源文件补登记进来（含老版本留下的旧内置源）。
    const adopted=await adoptOrphans(valid)
    if(adopted.length){
     valid=valid.concat(adopted)
     pushDiag('源目录里有 '+String(adopted.length)+' 个未登记的源文件，已加回源库')
    }
    // 示例源删过就不再塞回列表：用户明确删掉的东西不该每次启动都复活。
    const head=demoGone()?[]:[bi]
    Storage.set('sources',[...head,...valid])
    setSources([...head,...thaw(valid)])
    if(restored)pushDiag('已恢复 '+String(restored)+' 个源文件（覆盖安装不再丢源）')
    if(lost.length){
     setNotice('有 '+String(lost.length)+' 个源文件找不到、也没有备份，已从源库移除，请重新导入')
     pushDiag('源文件缺失且无备份：'+String(lost.length)+' 个，已移除条目')
    }
    await writeIndex()
    const synced=await syncVaultToRun()
    if(synced)pushDiag('已把 '+String(synced)+' 个源同步到运行目录（覆盖安装后自动补齐）')
    // 同一个源文件在清单里出现多条（改过名字的重复导入）：搜索端已经按文件去重，
    // 这里把清单本身也收一遍 —— 否则源库页一次列几百行、每行都是同一份源。
    // 文件相同 = 内容相同，删掉多余条目是安全的；留第一条（含它的名字与能力标记）。
    const seenFile=new Set<string>()
    const kept:Source[]=[]
    for(const s of valid){
     if(s.file){
      if(seenFile.has(s.file))continue
      seenFile.add(s.file)
     }
     kept.push(s)
    }
    if(kept.length<valid.length){
     const removed=valid.length-kept.length
     valid=kept
     Storage.set('sources',[bi,...valid]);setSources([bi,...thaw(valid)])
     pushDiag('启动清理：合并 '+String(removed)+' 个同文件重复源（同一份源被重复导入）')
     await writeIndex()
    }
    // 历史重复导入留下的同名条目：只对「同名多条」的小组读指纹，内容完全相同才合并。
    const groups=new Map<string,Source[]>()
    for(const s of valid){
     const k=normName(s.name)
     if(!k)continue
     const g=groups.get(k)
     if(g)g.push(s);else groups.set(k,[s])
    }
    const dupGroups=[...groups.values()].filter(g=>g.length>1)
    if(dupGroups.length){
     try{
      const readOf=async(file:string)=>{try{return await FileManager.readAsString(Path.join(srcDirNow(),file))}catch(e){return ''}}
      let removed=0
      for(const g of dupGroups){
       const {drop}=await dedupeExisting(g,readOf)
       if(!drop.length)continue
       const ids=new Set(drop.map(d=>d.file))
       const now=thaw(Storage.get<Source[]>('sources')??[]).filter(x=>!ids.has(x.file))
       Storage.set('sources',now);setSources([bi,...now])
       removed+=drop.length
      }
      if(removed){pushDiag('启动清理：合并 '+String(removed)+' 个重复导入的同名源');await writeIndex()}
     }catch(e){}
    }
    // 「不可搜」标记的迁移：升级后第一件事就是把误判的标记清掉。
    // 早期桥实现曾把 payload 串掉，一批源被记成「批量搜索无结果」；这些标记如果
    // 原样留着（旧标记没记 why，分不清哪条是真坏的），用户一搜就报「不可搜」，
    // 只能自己去点「重置」—— 升级等于把旧版本的锅丢给用户背。现在按 why 分：
    // syntax（源编译不过，与版本无关）和 detail（站点不支持搜索）留着，net 与
    // 没有 why 的旧标记一律清掉重探。只跑一次（capsVer 记住当前版本）。
    try{
     const capsNow=thaw(Storage.get<SourceCaps>('sourceCaps')??{})
     const capsVer=String(Storage.get<string>('capsVer')??'')
     if(capsVer!==VER){
      let cleared=0,keptBad=0
      for(const k of Object.keys(capsNow)){
       const c=capsNow[k]
       if(!c||c.searchable!==false)continue
       if(c.why==='syntax'||c.why==='detail'){keptBad++;continue}
       delete capsNow[k];cleared++
      }
      saveCaps(capsNow);Storage.set('capsVer',VER)
      if(cleared)pushDiag('升级迁移：清掉 '+String(cleared)+' 个旧版本留下的「不可搜」标记（多为上一版桥串 payload 的误判），下次搜索重新探测；'
       +String(keptBad)+' 个语法错误 / 站点不支持搜索的源保留标记（「清理坏源」可删）')
     }
     // 整库自愈仍然保留：八成以上同时不可搜只可能是外部原因。
     const off=Object.keys(capsNow).filter(k=>capsNow[k]?.searchable===false).length
     if(valid.length>=10&&off>=Math.ceil(valid.length*0.8)){
      saveCaps({})
      pushDiag('已自动重置 '+String(off)+'/'+String(valid.length)+' 个「不可搜」标记：整库大比例失败不会是源本身的问题（桥或网络整轮异常），下一轮重新探测')
     }
    }catch(e){}
   }catch(e){pushDiag('启动校验源文件失败：'+String(e))}
  })()
 },[])
 // 所有 Python 调用都经这里：日志一定被消费，call 的返回结构不外泄到界面层。
 async function req(s:Source,operation:string,args:any[]=[]):Promise<any>{
  const r=await call(s,operation,args);applyLogs(r.logs)
  // Scripting 的 Python 桥返回的对象可能被冻结（readonly），
  // 后续对嵌套结构赋值会抛「Attempted to assign to readonly property」。
  // 深拷贝成普通 JS 对象再返回。
  try{return JSON.parse(JSON.stringify(r.data))}catch(e){return r.data}
 }
 function go(next:Stage){setHistory([...history,stage]);setStage(next);try{tabSel.value=next==='detail'?'home':next}catch(e){}}
 function back(){
  if(!history.length)return
  setStage(history[history.length-1]);setHistory(history.slice(0,-1))
  // 退回列表时退出「选集焦点」：下次进详情要重新看到剧名/简介与源站列表，
  // 而不是停在上次的选集位置、也没有返回入口。
  setEpFocus(false);setDetailErr('');setSwOpen(false)
 }
 function save(commit=true){
  const a=active.current;if(!a)return
  // 历史的 vodId 必须是剧集 ID（series_id），不是单集 vid；否则续播时调详情接口会 404。
  const entry:HistoryEntry={vodId:String(a.vodId??''),title:a.title,sourceName:a.source.name,sourceFile:a.source.file,epIndex:a.index,epName:a.episodes[a.index]?.name??'',seconds:player.currentTime,updatedAt:Date.now()}
  // 只落普通字段：source 对象来自状态/Storage，可能被 Scripting 冻结，不能再塞回 Storage。
  Storage.set('resume',{sourceFile:a.source.file,sourceName:a.source.name,vodId:a.vodId,index:a.index,seconds:player.currentTime})
  writeHistory(entry,commit)
 }
 function clearList(){putItems([]);setCategories([]);setDetail(null);setEpisodes([]);setPage(1);setPageCount(1);setMode(null)}
// 彻底删除一个源：文件（运行副本 + 存档）、源库清单、_index.json、能力标记、
// Storage 里的正文备份、指向它的续播与历史，全部清掉。
// 和以前的「移除」不同：以前只从清单里划掉，文件还在、备份还在，重启或被自愈逻辑
// 一写回就又冒出来，用户以为删了其实没删。
async function purgeSource(s:Source){
 const targets=[Path.join(runDirNow(),s.file),Path.join(srcDirNow(),s.file)]
 let gone=0,failed=0
 for(const p of targets){
  if(!p)continue
  try{
   // 先判存在：本来就没这份副本不算失败（存档与运行副本可能只有其中一处）。
   if(await FileManager.exists(p)){await FileManager.remove(p);gone++}
  }catch(e){failed++}
 }
 const all=thaw(Storage.get<Source[]>('sources')??[]).filter(x=>x.file!==s.file)
 // 示例源：写标记，否则下次启动 initSourceDir 又把它拷回来 ——「删不掉」就是这么来的。
 if(s.file===bi.file){try{Storage.set('demoGone',true)}catch(e){}}
 const head=demoGone()?[]:[bi]
 Storage.set('sources',[...head,...all]);setSources([...head,...thaw(all)])
 // 能力标记与正文备份一起清，否则重置/自愈会把删掉的源又带回来。
 const caps=thaw(Storage.get<SourceCaps>('sourceCaps')??{})
 if(caps[s.file]){delete caps[s.file];saveCaps(caps)}
 archivePurge(s.file)
 // 墓碑：文件没删掉（被占用 / 权限）时，至少别在下次启动被孤儿登记又加回来。
 try{
  const tomb=thaw(Storage.get<string[]>('srcDeleted')??[]).filter(x=>x!==s.file)
  tomb.push(s.file)
  Storage.set('srcDeleted',tomb.slice(-300))
 }catch(e){}
 try{
  const r=Storage.get<any>('resume')
  if(r&&String(r.sourceFile??'')===s.file)Storage.remove('resume')
  const h=thaw(Storage.get<HistoryEntry[]>('history')??[])
  const kept=h.filter(x=>x.sourceFile!==s.file)
  if(kept.length!==h.length){Storage.set('history',kept);setHistoryList(kept)}
 }catch(e){}
 await writeIndex()
 if(source.file===s.file){
  // 删的就是当前源：示例源被删后不能把 source 还指着它（文件已经没了），
  // 有其它源就切第一个，一个都不剩才回落到示例源常量（只用于占位）。
  setSource(s.file===bi.file?(all[0]||bi):bi);setHistory([]);setStage('home');clearList()
 }
 pushDiag('已彻底删除源 '+s.name+'：删掉 '+String(gone)+' 份文件'+(failed?'（'+String(failed)+' 份删除失败）':'')+'，清单/索引/备份一起清理'
  +(s.file===bi.file?'；示例源删掉后不会再自动恢复，需要时重新导入即可':''))
}
// 一键全删：源库被订阅灌到几百个之后，逐个点「删除」不现实。
// 与 purgeSource 的差别只在批量：文件仍逐个删（这是必须一次一个的部分），
// 但清单 / 索引 / 正文备份 / 能力标记 / 续播 / 历史一次清掉——否则几百个源
// 要写几百次 Storage，慢到用户以为卡死。内置示例源不动。
async function purgeAllSources(){
 const list=thaw(Storage.get<Source[]>('sources')??[]).filter(s=>s&&s.file&&s.file!==bi.file)
 if(!list.length)return
 let gone=0,failed=0
 // 几百个源逐个删文件要几秒，给个进度条，否则用户以为点空了。
 setProgress(0);setProgressLabel('清理 0/'+String(list.length)+' 个源…')
 for(let i=0;i<list.length;i++){
  const s=list[i]
  for(const p of [Path.join(runDirNow(),s.file),Path.join(srcDirNow(),s.file)]){
   if(!p)continue
   try{
    if(await FileManager.exists(p)){await FileManager.remove(p);gone++}
   }catch(e){failed++}
  }
  if(i%10===0||i===list.length-1){
   setProgress(Math.round(((i+1)/list.length)*100))
   setProgressLabel('清理 '+String(i+1)+'/'+String(list.length)+' 个源…')
  }
 }
 // 正文备份按「分块键」整块删，比逐个键摘快得多。
 try{
  const keys=new Set(archiveIndex().map(x=>x.k))
  for(const k of keys){try{Storage.remove(k)}catch(e){}}
 }catch(e){}
 Storage.set('srcIndex',[])
 Storage.set('sources',[])
 saveCaps({})
 try{Storage.remove('resume')}catch(e){}
 try{Storage.set('history',[])}catch(e){}
 setHistoryList([])
 // 墓碑：文件没删掉（被占用 / 权限）时，至少别让自愈逻辑把清单又补回来。
 try{
  const tomb=thaw(Storage.get<string[]>('srcDeleted')??[])
  const have=new Set(tomb)
  for(const s of list)if(!have.has(s.file))tomb.push(s.file)
  Storage.set('srcDeleted',tomb.slice(-300))
 }catch(e){}
 setSources([bi]);setSource(bi);setHistory([]);setStage('home');clearList()
 await writeIndex()
 setProgress(100);setProgressLabel('已清空源库')
 setTimeout(()=>{setProgress(null);setProgressLabel('')},1500)
 pushDiag('已清空源库：'+String(list.length)+' 个源，删掉 '+String(gone)+' 份文件'+(failed?'（'+String(failed)+' 份删除失败）':'')+'，清单/索引/备份/历史一起清理')
}
// 「清理重复源」：源库里同一份源被复制成十几份、名字却各不相同 —— 全源搜索已经能
// 靠内容判重做到「同一份内容只搜一次」，但源库列表里那十几条还在：用户既看不出
// 哪几条是副本，也删不干净（逐条点「删除」要删十几次）。这里按内容 crc32 分组，
// 每组留第一条，其余连文件、备份、能力标记一起清掉。删除是破坏性操作，入口带确认弹窗。
// 按内容判重：读正文 → fingerprint（去空白后的 djb2 + 长度）。
// 为什么在前端做：早先为了算 crc 先起了一次 Python（fingerprints 操作），
// 那次调用留在进程环境里的 payload 被紧接着 Shell 里的 python 继承，
// 于是后面每个批次拿回来的全是「指纹结果」——没有 results，0.0 秒整批全败。
// 读盘本来就在前端能力范围内（同步源文件那步已经在这么干），不必绕 Python。
// 读不到正文的源原样保留：宁可多搜一次，也不能把源吞掉。
async function contentDedupe(list:Source[],onProgress?:(done:number,total:number)=>void):Promise<{keep:Source[],drop:Source[],fpTotal:number,sample:string,unreadable:number}>{
 const keep:Source[]=[]
 const drop:Source[]=[]
 const seen=new Map<string,Source>()
 let fpTotal=0,unreadable=0,sample=''
 const SIZE=24
 for(let b=0;b<list.length;b+=SIZE){
  const slice=list.slice(b,b+SIZE)
  const bodies=await Promise.all(slice.map(async s=>{
   try{return String((await FileManager.readAsString(Path.join(srcDirNow(),s.file)))??'')}catch(e){return ''}
  }))
  for(let i=0;i<slice.length;i++){
   const body=bodies[i]
   if(!body){keep.push(slice[i]);unreadable++;continue}
   const fp=fingerprint(body)
   const first=seen.get(fp)
   if(first){
    drop.push(slice[i])
    if(!sample)sample=baseNameOf(slice[i].file)+' = '+baseNameOf(first.file)
    continue
   }
   seen.set(fp,slice[i]);fpTotal++;keep.push(slice[i])
  }
  if(onProgress)onProgress(Math.min(b+SIZE,list.length),list.length)
 }
 return {keep,drop,fpTotal,sample,unreadable}
}
// 「清理重复源」：源库里同一份源被复制成十几份、名字却各不相同 —— 全源搜索已经
// 靠内容判重做到「同一份内容只搜一次」，但列表里那十几条还在：用户既看不出哪几条
// 是副本，也删不干净。这里按内容分组，每组留第一条，其余连文件、备份、能力标记
// 一起清掉。删除是破坏性操作，入口带确认弹窗。
async function purgeDupSources(){
 const list=thaw(Storage.get<Source[]>('sources')??[]).filter(s=>s&&s.file&&s.file!==bi.file)
 if(list.length<2){pushDiag('清理重复源：用户源不到 2 条，没什么可清');return}
 crumb('清理重复源（比对 '+String(list.length)+' 个）')
 setProgress(0);setProgressLabel('比对 0/'+String(list.length)+' 个源…')
 const {keep,drop}=await contentDedupe(list,(d,t)=>{
  setProgress(Math.round((d/t)*100))
  setProgressLabel('比对 '+String(d)+'/'+String(t)+' 个源…')
 })
 if(!drop.length){
  setProgress(null);setProgressLabel('')
  pushDiag('清理重复源：'+String(list.length)+' 个用户源内容各不相同，没有可清的')
  return
 }
 const capsAll=thaw(Storage.get<SourceCaps>('sourceCaps')??{})
 let gone=0,failed=0
 for(let i=0;i<drop.length;i++){
  const s=drop[i]
  for(const p of [Path.join(runDirNow(),s.file),Path.join(srcDirNow(),s.file)]){
   if(!p)continue
   try{if(await FileManager.exists(p)){await FileManager.remove(p);gone++}}catch(e){failed++}
  }
  if(capsAll[s.file])delete capsAll[s.file]
  archivePurge(s.file)
  setProgress(Math.round(((i+1)/drop.length)*100))
  setProgressLabel('清理 '+String(i+1)+'/'+String(drop.length)+' 个重复源…')
 }
 saveCaps(capsAll)
 const ids=new Set(drop.map(s=>s.file))
 const rest=thaw(Storage.get<Source[]>('sources')??[]).filter(x=>!ids.has(x.file))
 Storage.set('sources',rest);setSources([...rest])
 // 删掉的正好是当前在用的源：切到留下的第一条，别让界面还指着已删文件。
 if(ids.has(source.file)){
  const nxt=keep[0]??bi
  setSource(nxt);setHistory([]);setStage('home');clearList()
 }
 // 墓碑：文件没删掉（被占用）时，别在下次启动被孤儿登记又加回来。
 try{
  const tomb=thaw(Storage.get<string[]>('srcDeleted')??[]).filter(x=>!ids.has(x))
  tomb.push(...drop.map(s=>s.file))
  Storage.set('srcDeleted',tomb.slice(-300))
 }catch(e){}
 await writeIndex()
 setProgress(100);setProgressLabel('已清理 '+String(drop.length)+' 个重复源')
 setTimeout(()=>{setProgress(null);setProgressLabel('')},1500)
 pushDiag('清理重复源：'+String(list.length)+' 个用户源 → '+String(keep.length)+' 份不同内容，删掉 '
  +String(drop.length)+' 个副本（'+String(gone)+' 份文件'+(failed?'，'+String(failed)+' 份删除失败':'')+'）')
 crumbDone()
}
// 「清理坏源」：编译不过的源（why=syntax，例如那 12 份全角冒号的副本）重试一百次
// 还是同一个错，留着只会让源库多挂十几行「（不可搜）」、每轮还要占失败名额。
// 一键连文件删掉 —— 与清理重复共用同一套删除流程（运行目录 + 源目录 + 备份 + 墓碑）。
async function purgeBadSources(){
 const capsAll=thaw(Storage.get<SourceCaps>('sourceCaps')??{})
 const all=thaw(Storage.get<Source[]>('sources')??[]).filter(s=>s&&s.file&&s.file!==bi.file)
 const bad=all.filter(s=>capsAll[s.file]?.why==='syntax')
 if(!bad.length){
  pushDiag('清理坏源：没有「编译不过」的源可清（站点不支持搜索的源不算——它们能跑，只是搜不了）')
  return
 }
 crumb('清理坏源')
 const ids=new Set(bad.map(s=>s.file))
 let gone=0,failed=0
 for(let i=0;i<bad.length;i++){
  const s=bad[i]
  for(const p of [Path.join(runDirNow(),s.file),Path.join(srcDirNow(),s.file)]){
   if(!p)continue
   try{if(await FileManager.exists(p)){await FileManager.remove(p);gone++}}catch(e){failed++}
  }
  delete capsAll[s.file]
  archivePurge(s.file)
  setProgress(Math.round(((i+1)/bad.length)*100))
  setProgressLabel('清理坏源 '+String(i+1)+'/'+String(bad.length)+'…')
 }
 saveCaps(capsAll)
 const rest=thaw(Storage.get<Source[]>('sources')??[]).filter(x=>!ids.has(x.file))
 Storage.set('sources',rest);setSources([...rest])
 if(ids.has(source.file)){
  const nxt=rest.filter(x=>x.file!==bi.file)[0]??bi
  setSource(nxt);setHistory([]);setStage('home');clearList()
 }
 try{
  const tomb=thaw(Storage.get<string[]>('srcDeleted')??[]).filter(x=>!ids.has(x))
  tomb.push(...bad.map(s=>s.file))
  Storage.set('srcDeleted',tomb.slice(-300))
 }catch(e){}
 await writeIndex()
 setProgress(null);setProgressLabel('')
 pushDiag('清理坏源：删掉 '+String(bad.length)+' 个编译不过的源（'+String(gone)+' 份文件'
  +(failed?'，'+String(failed)+' 份删除失败':'')+'）。它们是同一个语法错误的副本，重搜也不会好')
 crumbDone()
}
 // 读取/写入源能力标记。
 function loadCaps():SourceCaps{
  if(capsMemo)return capsMemo
  capsMemo=thaw(Storage.get<SourceCaps>('sourceCaps')??{})
  return capsMemo
 }
 function saveCaps(caps:SourceCaps){capsMemo=caps;Storage.set('sourceCaps',caps)}
 // ===== 置顶源 =====
 // 可以置顶多个，按置顶的先后排（先置顶的优先级更高）。置顶只影响两件事：
 // ① 全源搜索时先调用它们（排在前面的批次里，结果更早出来）；
 // ② 结果显示的源站列表里，置顶源排最前（★ 标记）。
 // 它不改变源库归属，也不会自动变成「当前源」—— 那两件事仍然由用户点。
 // 放进 Storage：几百个源的库整理一次不容易，重启就该还在。
 function pinList():string[]{
  try{
   const v=Storage.get<string[]>('pinnedSrc')
   return Array.isArray(v)?v.filter(x=>typeof x==='string'&&!!x):[]
  }catch(e){return []}
 }
 function setPinList(list:string[]){try{Storage.set('pinnedSrc',list)}catch(e){}}
 function pinRank(file:string):number{
  const i=pins.indexOf(String(file??''))
  return i<0?999:i
 }
 function togglePin(file:string){
  const f=String(file??'');if(!f)return
  const i=pins.indexOf(f)
  const next=i>=0?pins.filter(x=>x!==f):[...pins,f]
  setPins(next);setPinList(next)
  pushDiag(i>=0?('已取消置顶：'+f):('已置顶 '+f+'（全源搜索先搜它，源站列表也排最前）'))
 }
 // ===== 全源搜索的短时记忆 =====
 // 一次全源搜索要遍历几百个源、一两分钟；同一关键词在 GS_TTL 内再点一次没有理由重跑。
 // 只留最近 GS_KEEP 个关键词；条数不截断 —— 复用的必须是「全部结果」，
// 截到 400 条会让第二次搜索看起来像只搜到一部分（源站列表同样全存，换源才列得全）。
// 体积靠只存列表用得到的字段压住（vod_content 这类长文本不进 Storage）。
 function gsNorm(k:string):string{return String(k??'').toLowerCase().replace(/\s+/g,'')}
 function gsRead():GsHit[]{
  try{
   const arr=thaw(Storage.get<GsHit[]>('gsCache')??[])
   return Array.isArray(arr)?arr:[]
  }catch(e){return []}
 }
 // 最近一条没过期的记忆（启动时把结果摆回「结果」段用）。
 function gsLatest():GsHit|null{
  const now=Date.now()
  for(const h of gsRead()){
   if(!h||!h.key||!Array.isArray(h.items))continue
   if(now-Number(h.at||0)>GS_TTL)continue
   return h
  }
  return null
 }
 function gsFind(key:string):GsHit|null{
  const k=gsNorm(key)
  if(!k)return null
  const now=Date.now()
  for(const h of gsRead()){
   if(!h||h.key!==k||!Array.isArray(h.items))continue
   if(now-Number(h.at||0)>GS_TTL)continue
   return h
  }
  return null
 }
 function gsLean(x:any):any{
  const pick=(v:any)=>({vod_id:v?.vod_id,vod_name:v?.vod_name,vod_pic:v?.vod_pic,vod_remarks:v?.vod_remarks,
   __sourceName:v?.__sourceName,__sourceFile:v?.__sourceFile,__sourceMs:v?.__sourceMs})
  // 源站列表也全量存：截到 16 个会让「换源」在复用结果里少掉一半可选项。
  const vs=Array.isArray(x?.__variants)
   ?x.__variants.map((v:any)=>({name:v?.name,file:v?.file,item:pick(v?.item)})):[]
  return {...pick(x),__variants:vs}
 }
 function gsPut(key:string,title:string,items:any[]){
  try{
   const k=gsNorm(key)
   if(!k)return
   const hit:GsHit={key:k,at:Date.now(),title,items:items.map(gsLean)}
   Storage.set('gsCache',[hit,...gsRead().filter(h=>h&&h.key!==k)].slice(0,GS_KEEP))
  }catch(e){
   // 存不下要说出来：静默失败会让人以为「明明搜过，怎么又重跑一遍」。
   pushDiag('短时记忆写入失败（'+String(items.length)+' 部）：'+String(e).slice(0,80))
  }
 }
 // 自检单个源是否支持搜索：调一次 search('test')，只要不抛异常就标记为可搜。
 // 即使返回空 list 也算可搜（只是该关键词没结果）。
 async function probeSearchable(s:Source):Promise<boolean>{
  try{
   await req(s,'search',['test',false,'1'])
   return true
  }catch(e){return false}
 }
 async function play(s:Source,eps:Episode[],i:number,name:string,seconds=0,vodId=''){
  save();player.pause();const token=++generation.current;setPlayErr('');setPlayWait('');pushDiag('正在解析 '+eps[i].name)
  // 这一条集不通时，就地试同源的其它线路：换源要重新取详情、重新定位集数，代价大得多，
  // 而同一部剧的几条线路通常只是不同 CDN，换一条往往就活了。最多看 3 条，避免越试越慢。
  const cands=(eps[i]?[eps[i],...altCandidates(eps,i)]:[]).filter(e=>e.id).slice(0,3)
  let picked:{d:any,u:string,c:Episode,weak:boolean}|null=null
  let lastMsg=''
  for(let k=0;k<cands.length;k++){
   const c=cands[k]
   if(k>0)setPlayWait('这条线路没给出可播地址，正在试同源的其它线路（'+String(k)+'/'+String(cands.length-1)+'）…')
   // 单次解析失败（真机上见过「桥协议异常：Python 未返回结果」）不该直接判死：
   // 换个候选再走一次，往往就正常了。
   let one:any=null
   try{one=await req(s,'play',[c.flag,c.id,[]])}
   catch(e:any){
    if(!alive.current||token!==generation.current)return
    const raw=String(e?.raw??e?.message??e)
    lastMsg=raw
    pushDiag('解析失败（'+String(c.flag)+'）：'+raw.slice(0,160))
    continue
   }
   if(!alive.current||token!==generation.current)return
   const u=String(one?.url??'')
   if(one?.localProxy||/^https?:\/\/(127\.0\.0\.1|localhost)/i.test(u))
    throw new SourceError('capability','此来源需要本地媒体代理，首版暂未支持')
   const kind=urlKind(u)
   let playUrl=''
   if(/^https?:\/\//i.test(u)&&kind!=='page')playUrl=u
   // 有些源在选集里给的就是直链，Python 侧没认出来（后缀不在它的名单里）：
   // 这种不用再抓一次页面，直接播。
   else if(urlKind(String(c.id))==='hls'||urlKind(String(c.id))==='video')playUrl=String(c.id)
   else{
    // 源站没解出地址（空串），或只丢回一个播放页：我们自己看一眼那个页面，
    // 从 HTML / 内嵌 JSON 里捞 m3u8 / mp4。很多源只是解析规则跟不上了，
    // 地址其实就明明白白写在页面里，没必要为此放弃一整条线路。
    const page=/^https?:\/\//i.test(u)?u:(/^https?:\/\//i.test(String(c.id))?String(c.id):'')
    if(page){
     setPlayWait('这条线路没给出视频地址，正在从播放页里找…')
     const got=await sniffFromPage(page)
     if(!alive.current||token!==generation.current)return
     if(got.why)pushDiag(got.why)
     if(got.url)playUrl=got.url
    }
   }
   if(!playUrl){
    lastMsg=kind==='page'?'这条线路只给了网页，页里也没找到视频地址':'源未返回 HTTP 视频地址'
    pushDiag(lastMsg+'：'+String(c.flag))
    continue
   }
   const pk=urlKind(playUrl)
   // m3u8 先探一眼：死链 6 秒判掉，不用让人对着黑屏等 20 秒。
   if(pk==='hls'&&!(await hlsAlive(playUrl))){
    lastMsg='这条线路的播放列表打不开（多半已失效）'
    pushDiag('m3u8 预检失败：'+playUrl.slice(0,120))
    // 预检走的是全局 HTTP 设置，可能和源站要求的 Referer 不一致：只当参考，
    // 候选全都不通时仍把它交给播放器试最后一次。
    if(!picked)picked={d:one,u:playUrl,c,weak:true}
    continue
   }
   picked={d:one,u:playUrl,c,weak:false};break
  }
  if(!alive.current||token!==generation.current)return
  if(!picked)throw new SourceError('source',lastMsg||'源未返回可播放地址')
  if(picked.weak)pushDiag('预检没过，仍交给播放器试一次：'+picked.u.slice(0,120))
  if(picked.c!==eps[i])pushDiag('已改走线路 '+String(picked.c.flag)+'（原线路 '+String(eps[i]?.flag??'')+'）')
  const d=picked.d
  active.current={source:s,vodId:vodId||String(eps[i]?.id??''),episodes:eps,index:i,title:name};
  let ready=false
  player.onReadyToPlay=()=>{
   ready=true
   if(playTimer.current){clearTimeout(playTimer.current);playTimer.current=null}
   if(playSoftTimer.current){clearTimeout(playSoftTimer.current);playSoftTimer.current=null}
   // 起播成功：把「还在缓冲」和「播放超时」都收掉 —— 慢源真的会晚到，不能让它一直挂着红字。
   setPlayWait('');setPlayErr('')
   if(seconds>0)player.currentTime=seconds
   player.play()
  }
  if(!player.setSource(picked.u,{headers:typeof d.header==='object'?d.header:{}}))throw new SourceError('source','无法加载视频地址')
  setPlaying(true)
 // 标题里的「当前播放」直接用按钮上的那个标签：两处永远一致，
 // 不会出现按钮写「145集」、标题写「第145集」这种对不上的情况。
 setPlayEp(epLabels(eps.map(e=>String(e.name??'')))[i]??'')
 pushDiag(name+' · '+eps[i].name)
  // 播放器 5 秒还没报 ready：多半是这条直链卡住/源站限速。就地报错，
  // 不要让人盯着黑屏猜（播放器上方什么都没有，最容易被当成「点了没反应」）。
  if(playTimer.current)clearTimeout(playTimer.current)
  if(playSoftTimer.current)clearTimeout(playSoftTimer.current)
  // 12 秒还在转圈：先橙色提示一句「还在加载」，不要这时就报错。
  playSoftTimer.current=setTimeout(()=>{
   if(!alive.current||token!==generation.current||ready)return
   setPlayWait(String(s.name)+' 首帧还没到，仍在加载…（到 20 秒会报超时）')
  },PLAY_SOFT)
  playTimer.current=setTimeout(()=>{
   if(!alive.current||token!==generation.current||ready)return
   setPlayWait('')
   const msg=String(s.name)+' 播放超时'
   setPlayErr(msg);pushDiag(msg)
  },PLAY_TIMEOUT)
 }
 useEffect(()=>{
  try{
   // 音频会话必须先配置（官方示例：await setCategory + await setActive），否则 PiP/后台播放静默失败。
   void (async()=>{
    try{await SharedAudioSession.setCategory("playback",[])}catch(e){}
    try{await SharedAudioSession.setActive(true)}catch(e){}
   })()
   // 播放错误也写到播放器下方：很多源直链失效只报在播放器里，用户看不到任何文字。
   // 界面上只留一句「哪个源播放失败」，错误码/直链这些细节写进日志文件。
   player.onError=m=>{if(alive.current){setPlayWait('');setPlayErr(String(s.name)+' 播放失败');pushDiag('播放失败：'+m)}};player.onEnded=()=>{const a=active.current;if(a&&a.index+1<a.episodes.length)void task('play',()=>play(a.source,a.episodes,a.index+1,a.title,0,a.vodId));else save()};
  }catch(e){pushDiag('播放器初始化异常：'+String(e))}
  // controller 模式下 pipStatus 由系统驱动（didStart/didStop），不再手动绑 pip.onStateChanged。
  // 进度落盘每 5 秒一次，且只写 Storage 不 setState：
  // 每秒 setState 会让 整个源库重新渲染，是卡顿与 Python 调用被拖超时的根源。
  let tick=0
  const t=setInterval(()=>{
   try{
    if(!alive.current)return
    tick++
    if(tick%5===0&&active.current)save(false)
   }catch(e){}
  },1000)
  return()=>{alive.current=false;generation.current++;clearInterval(t);try{save(false)}catch(e){}try{player.dispose()}catch(e){}}
 },[])
 async function browse(){
  setNotice('')
  const data=thaw((await req(source,'home',[false]))??{});setCategories(thaw(data.class??[]));putItems(thaw(data.list??[]));setTitle('首页推荐');setDetail(null);setEpisodes([]);setVariants([]);setMode(null);setPage(1);setPageCount(1);setHomeTab('home')
 setGsKey('');setGsAt(0)
  // 浏览首页是显式回到根阶段：清空返回栈并把 stage 钉回 browse，避免从详情/搜索结果点过来时残留「返回上一阶段」按钮。
  setHistory([]);setStage('home')
  pushDiag('首页已加载，'+String((data.class??[]).length)+' 个分类')
 }
 async function loadPage(target:number){
  const m=mode;if(!m)return
  let data:any
  if(m.kind==='search')data=(await req(source,'search',[m.key,false,String(target)]))??{}
  else data=(await req(source,'category',[m.tid,String(target),false,{}]))??{}
  putItems(thaw(data.list??[]));setPage(Number(data.page??target));setPageCount(Math.max(1,Number(data.pagecount??1)))
  pushDiag('第 '+String(target)+' 页：'+String((data.list??[]).length)+' 条')
 }
 async function search(){
  const key=query.trim()
  stopRef.current=false;setStopping(false)
  if(!key){setNotice('先在上面的输入框填关键词，再点「搜索」');setHomeTab('home');pushDiag('搜索：关键词为空，已提示');return}
  if(syncProg){setSyncBlockNotice();return}
  setNotice('')
  setMode({kind:'search',key})
  // 单源搜索也可能卡十几秒：同样挂一个停止信号，按下停止就不等回包了。
  let releaseStop:null|(()=>void)=null
  const stopSig=new Promise<void>(r=>{releaseStop=()=>r()})
  stopSignalRef.current=()=>{if(releaseStop)releaseStop()}
  const data=await Promise.race([req(source,'search',[key,false,'1']),stopSig.then(()=>null)])
  // 中途按了停止：这次请求的结果不再上屏（回包往往要等十几秒，回来时用户已经走开了）。
  if(!data||stopRef.current){stopRef.current=false;setStopping(false);pushDiag('搜索：已停止，未渲染结果');return}
  putItems(thaw(data.list??[]));setPage(1);setPageCount(Math.max(1,Number(data.pagecount??1)))
  setTitle('搜索：'+key);setDetail(null);setEpisodes([]);setStage('home');setHistory([]);setHomeTab('result')
  // 单源搜索不是全源结果：清掉「全源记忆」标记，结果页不再显示复用/重搜那一行。
  setGsKey('');setGsAt(0)
  pushDiag('搜索返回 '+String((data.list??[]).length)+' 条')
 }
 // 全源搜索：分批并发、逐源预算、边完成边渲染，最后按名称归并。
 // 关键点：① s.per[i] 按源存结果（非混排）② vod_id 跨源去重 ③ 标题归一化去空白
 //        ④ 停止/继续 ⑤ token 竞态防护（关键词变了旧 worker 立即停）
 // 并发 4（GS_CONCURRENCY=4），单源超时 15s（GS_TIMEOUT=15000），每页 60 条（GS_PAGE=60）。
 let _gsToken=0  // 搜索令牌（防抖连发时「后发先至」）
 // ===== 后台保活（熄屏 / 切后台时别把搜索挂起）=====
 // Scripting 主应用注入一个全局 BackgroundKeeper（借系统后台音频资源让 App 继续运行），
 // 不用 import；只有主应用环境才有，取不到就当不可用，别让它把搜索本身带崩。
 // 它只降低被挂起的概率 —— iOS 仍可能中断音频甚至直接终止 App，所以后面还有
 // 「兜底复搜」这一层：保活只是第一道，复搜才是最后的保险。
let keeperOn=false
let keeperTold=false
// 需要 Scripting PRO 才有 BackgroundKeeper。没开会员的用户每次搜索都去申请一遍，
// 只会多一行报错、白等一次 await；记住「已明确不可用」就不再试。
let keeperDenied=false
async function keeperStart(){
 if(keeperOn||keeperDenied)return
 const bk:any=(globalThis as any).BackgroundKeeper
 if(!bk||typeof bk.keepAlive!=='function'){
  if(!keeperTold){
   keeperTold=true
   pushDiag('后台保活不可用：当前环境没有 BackgroundKeeper（熄屏后搜索可能被系统挂起，失败的源会在结尾兜底复搜）')
  }
  return
 }
 try{
  const ok=await bk.keepAlive()
  keeperOn=!!ok
  if(keeperOn)pushDiag('后台保活已开启：熄屏或切到后台时搜索继续跑（结束或取消时自动释放）')
  else{
   let st:any=null
   try{st=await bk.getState()}catch(e){}
   const why=String(st?.lastFailure??'')
   if(/PRO|升级|pro\b/i.test(why)){
    keeperDenied=true
    pushDiag('后台保活需要 Scripting PRO（当前未开通）：已跳过，以后不再每轮重试；熄屏可能挂起搜索，失败的源会在结尾兜底复搜')
   }else{
    pushDiag('后台保活未开启（'+String(st?.status??'未知')+(why?'：'+why:'')
     +'）：熄屏后可能被挂起，失败的源会在结尾兜底复搜')
   }
  }
 }catch(e){
  const msg=String(e)
  if(/PRO|升级/i.test(msg)){
   keeperDenied=true
   pushDiag('后台保活需要 Scripting PRO（当前未开通）：本次跳过，以后不再每轮重试；熄屏可能挂起搜索，失败的源会在结尾兜底复搜')
  }else pushDiag('后台保活开启失败：'+msg.slice(0,80)+'（熄屏后可能被挂起，失败的源会在结尾兜底复搜）')
 }
}
 async function keeperStop(){
  if(!keeperOn)return
  keeperOn=false
  try{await (globalThis as any).BackgroundKeeper?.stopKeepAlive?.()}catch(e){}
 }
 // 同名合并：同一部剧在几十个源都有，列表里平铺成 N 张一模一样的卡，翻起来又慢又乱。
 // 这里按归一化片名合成一张卡，其余源塞进 __variants；详情页里可「按源站换源」。
 function mergeCross(list:CrossItem[]):CrossItem[]{
  const out:CrossItem[]=[]
  const byKey=new Map<string,CrossItem>()
  for(const it of list){
   const key=normName(String(it?.vod_name??it?.name??''))||String(it?.vod_id??'')
   if(!key){out.push({...it,__variants:[{name:it.__sourceName,file:it.__sourceFile,item:it}]});continue}
   const cur=byKey.get(key)
   if(!cur){
    const copy:CrossItem={...it,__variants:[{name:it.__sourceName,file:it.__sourceFile,item:it}]}
    byKey.set(key,copy);out.push(copy);continue
   }
   const vs=cur.__variants as Array<{name?:string,file?:string,item:any}>
   if(vs.some(v=>v.file===it.__sourceFile&&String(v.item?.vod_id)===String(it.vod_id)))continue
   vs.push({name:it.__sourceName,file:it.__sourceFile,item:it})
  }
  return out
 }
async function crossSearch(force=false){
 const key=query.trim()
 stopRef.current=false;setStopping(false)
 // 停止信号：按下停止立刻让「等批次返回」的地方放手，不用等 Python 把这一批跑完。
 let releaseStop:null|(()=>void)=null
 const stopSig=new Promise<void>(r=>{releaseStop=()=>r()})
 stopSignalRef.current=()=>{if(releaseStop)releaseStop()}
 // 前置条件不满足时必须有可见反馈：只写诊断日志的话，用户点完看不到任何变化，
 // 会以为按钮失灵（真实反馈过「点全源搜索没有反应」）。
 if(!key){setNotice('先在上面的输入框填关键词，再点「全源搜索」');setHomeTab('home');pushDiag('全源搜索：关键词为空，已提示');return}
 if(syncProg){setSyncBlockNotice();return}
 if(!sources.length){setNotice('源库是空的：先到「源库 → 导入」加入源文件或抓取订阅，再全源搜索');setHomeTab('home');pushDiag('全源搜索：没有源');return}
 // 短时记忆：同一个关键词在 GS_TTL 内再点一次直接复用上次结果，不重跑几百个源。
 // force=true 来自结果页的「重新搜索」，跳过记忆强制重跑。
 const hit=force?null:gsFind(key)
 if(hit){
  const mins=Math.max(0,Math.round((Date.now()-hit.at)/60000))
  setNotice('复用 '+String(mins)+' 分钟前的搜索结果（'+String(hit.items.length)+' 部）；要重跑点结果页的「重新搜索」')
  setMode({kind:'cross',key})
  setTitle('全源搜索：'+key)
  setDetail(null);setEpisodes([]);setVariants([]);setPickPending(false)
  putItems(thaw(hit.items));setPage(1);setPageCount(1)
  setStage('home');setHistory([]);setHomeTab('result')
  setGsKey(gsNorm(key));setGsAt(Number(hit.at)||Date.now())
  setProgress(null);setProgressLabel('')
  pushDiag('全源搜索：命中短时记忆（'+String(mins)+' 分钟前 '+String(hit.items.length)+' 部），直接复用，没有重新遍历源')
  return
 }
 setNotice('')
 setMode({kind:'cross',key})
  const caps=loadCaps()
  // 过滤掉已知不可搜的源（与关键词无关）。
  const rawTargets=sources.filter(s=>caps[s.file]?.searchable!==false)
  // 重复源只搜一次：历史重复导入会让同一个源在列表里出现好几遍，
  // 逐个搜等于白等 N 倍时间，结果里还会同一部剧出现 N 次。
  // 先按「文件」去重：真机日志出现过「每批都是 48 源、连搜 13 批、
  // 每批都是通 47、连首败的文件名都一模一样」——那不是 13 批不同的源，
  // 是同一份源被搜了 13 遍（改过名字的同文件条目，按名字拦不住）。
  // 文件才是源的唯一身份（内容全在文件里），按它去重最可靠。
  // 先按「真正落盘的路径」去重。这是最强判据，也排在最前。
  // 前面几种去重都是比字符串（s.file、文件名），只要两条记录的 s.file 写法不同
  // 就都能溜过去，可它们指向的物理文件是同一个 —— 真机十几批、每批「首败」
  // 都是同一个文件名且哈希相同，正是这个形态。
  // 同一个文件可以有多种写法：`x.py`、`./x.py`、`x.py/`、`X.PY`。
  // Path.join 会把它们归一到同一个路径，字符串比较却各算一条 —— 这就是
  // 「三种重复都 0，可首败的路径哈希三批相同」的来源。判据先正常化：
  // 反斜杠转正斜杠、去掉结尾斜杠、合并重复斜杠、统一小写。
  const normPath=(v:string)=>{
   let t=String(v??'').replace(/\\/g,'/')
   while(t.indexOf('//')>=0)t=t.replace('//','/')
   t=t.replace(/\/\.\//g,'/').replace(/\/+$/,'')
   return t.toLowerCase()
  }
  const pathSeen=new Set<string>()
  const fileSeen=new Set<string>()
  // 整份源包被复制进不同目录时，路径不同、文件名相同。按文件名再收一遍。
  const baseSeen=new Set<string>()
  const nameSeen=new Set<string>()
  const targets:Source[]=[]
  let dupFile=0
  let dupBase=0
  let dupPath=0
  for(const s of rawTargets){
   if(s.file){
    let rp=''
    try{rp=normPath(sourcePath(s.file))}catch(e){rp=''}
    if(rp){
     if(pathSeen.has(rp)){dupPath++;continue}
     pathSeen.add(rp)
    }
    if(fileSeen.has(s.file)){dupFile++;continue}
    fileSeen.add(s.file)
    const base=baseNameOf(s.file)
    if(base){if(baseSeen.has(base)){dupBase++;continue}baseSeen.add(base)}
   }
   const k=normName(s.name)
   if(k){if(nameSeen.has(k))continue;nameSeen.add(k)}
   targets.push(s)
  }
  const dupSkipped=rawTargets.length-targets.length
  // 置顶的源先搜：批次是按这个数组先后切的，排前面就先进第 1 批，结果也更早出现。
  // Array.sort 在这里是稳定排序，置顶源之间保持用户置顶的先后，其余源保持源库原顺序。
  const pinHits=targets.filter(s=>pinRank(s.file)<999).length
  if(pinHits>1)targets.sort((a,b)=>pinRank(a.file)-pinRank(b.file))
  // 这一行是排查的主证据，别省：
  //   条目数 → 去重后的条数 → 三种重复各几条 → 落盘后到底有几个不同的物理文件。
  // 真机实测过：条目数上百、三种重复都是 0，可每批的「首败」都是同一个文件名 ——
  // 只有「不同物理文件数」能说明这些条目到底指向几个文件。
  // 逐条 try：这里原来整段包在 try 里，只要有一条解析失败就**整体回退成条目数**，
  // 于是「落地 N」会显示成和条目数一样，看起来像「全都不一样」——假数比没有更糟。
  // 这一圈必须扫 rawTargets（去重**前**的原始条目）。以前扫的是 targets，
  // 而 targets 已经按落盘路径去过重了，算出来当然「每条都不同」—— 这个数一直在骗人。
  let distinctPaths=0
  let unresolvable=0
  {
   const seenP=new Set<string>()
   for(const t of rawTargets){
    let rp=''
    try{rp=normPath(sourcePath(t.file))}catch(e){rp=''}
    if(!rp){unresolvable++;continue}
    if(seenP.has(rp))continue
    seenP.add(rp);distinctPaths++
   }
  }
  pushDiag('全源搜索：源库 '+String(rawTargets.length)+' 条 → 去重后 '+String(targets.length)
   +' 个（同落盘 '+String(dupPath)+' 条、同标识 '+String(dupFile)+' 条、同文件名 '+String(dupBase)+' 条、同名 '
   +String(Math.max(0,dupSkipped-dupPath-dupFile-dupBase))+' 条），落地 '+String(distinctPaths)+' 个不同路径'
   +(unresolvable?'（'+String(unresolvable)+' 条路径解析失败）':''))
  if(pinHits>0)pushDiag('置顶源优先：'+String(pinHits)+' 个置顶源排在最前面调用（'
   +pins.slice(0,10).map(f=>baseNameOf(f)).join(' / ')+(pins.length>10?' 等':'')+'）')
  // 覆盖安装后 Storage 里条目还在、磁盘上文件没了：先按备份写回，写不回来才跳过。
  // 不做这一步的话，这批源会在 Python 里全部 FileNotFoundError，
  // 用户看到「遍历几百个源、全都失败」，以为导入的源根本没被调用。
  const {lost:lostTargets}=await repairMissing(targets)
  if(lostTargets.length){
   const lostSet=new Set(lostTargets.map(l=>l.file))
   const kept=targets.filter(s=>!lostSet.has(s.file))
   pushDiag('全源搜索：'+String(lostTargets.length)+' 个源文件丢失且无备份，已跳过（到源库重新导入）')
   targets.splice(0,targets.length,...kept)
   if(!targets.length){
    setNotice('源文件都丢了（覆盖安装会清空 sources 目录），到「源库」重新导入再搜')
    putItems([]);setPage(1);setPageCount(1);setTitle('全源搜索：'+key)
    setProgress(null);setProgressLabel('')
    return
   }
  }
  // ===== 排批前的内容判重 =====
  // 真机实测：一批批跑下来，每批都「48 源 / 通 47 / 失败 1（源 1）」，首败永远是
  // 同一个文件名、同一个内容哈希、同一个 `invalid character '：' (U+FF1A)`。
  // 这不是十几个坏源，是**同一份源被复制了十几份**，还偏偏被摊进了不同的批：
  // 每批跑在一个独立子进程里，runtime 的批内判重（_dup）只能看见本批那 48 条。
  // 字符串判据（路径 / 标识 / 文件名 / 名字）全试过了，全都报 0 —— 副本的写法能
  // 各不相同，内容不会。所以排批之前先按内容收一遍：同一份内容只留一条。
  //
  // 这是踩过的坑：这里原来调 Python（fingerprints 操作）去读盘算 crc，结果把
  // 整个搜索打死了 —— 那次调用留在进程环境里的 payload 被紧接着 Shell 里的
  // python 继承，后面每个批次拿回来的都是指纹结果（没有 results），0.0 秒全败。
  // 现在改成前端自己用 FileManager 读正文、用 dedupe 的 fingerprint 算判定，
  // 搜索前**一次多余的 Python 都不起**，也就不可能串味。
  let dupContent=0
  if(targets.length>1){
   const before=targets.length
   try{
    const dd=await contentDedupe(targets,(d,t)=>setProgressLabel('内容判重 '+String(d)+'/'+String(t)+'…'))
    if(dd.drop.length){
     targets.splice(0,targets.length,...dd.keep)
     dupContent=dd.drop.length
     pushDiag('内容判重：'+String(before)+' 个源里只有 '+String(dd.fpTotal)+' 份不同内容（同内容 '
      +String(dupContent)+' 条已在排批前跳过，如 '+dd.sample+'）；源库里这些副本还在，可到「源库 → 整理 → 去重」删掉')
    }else if(dd.fpTotal){
     pushDiag('内容判重：'+String(dd.fpTotal)+' 个源内容各不相同，每份只搜一次')
    }
   }catch(e){pushDiag('内容判重失败，按原样搜索：'+String(e))}
  }
  // 搜索顺序：上次搜通的源优先、没探测过的次之、上次失败的垫底。
  // 这样第一批就有结果冒出来（用户先看到东西），坏源集中在最后，体感快很多。
  // 备注：垫底不等于不搜，仍然会跑到，只是顺序靠后。
  const rank=(s:Source)=>{const c=caps[s.file];if(!c)return 1;if(c.searchable===true)return 0;if(c.failCount)return 2;return 1}
  targets.sort((a,b)=>rank(a)-rank(b))
  // 首败的「内容哈希」在一轮里出现几次 —— 这个数才是判据：
  //   ×N 且只有一个路径 = 同一个文件被搜了 N 遍（排批/切片的问题）；
  //   ×N 而 N 个不同路径 = N 份**内容完全相同**的副本（前端判重没拦住，得看读盘）。
  // 以前标的是「同一路径出现几次」，可排批前已按路径去过重，那个数恒等于 1 ——
  // 于是十几批每批首败同一份源、日志里却一次都没提示过，白查了四个版本。
  const hashCount=new Map<string,{n:number,paths:Set<string>}>()
  const skipped=sources.length-targets.length
  if(!targets.length){
   setNotice('所有源都被标记为「不可搜索」：到「源库 → 整理 → 重置标记」清除后重试')
   pushDiag('所有源都已标记为不可搜索，请到「源库 → 整理 → 重置标记」清除标记')
   putItems([]);setPage(1);setPageCount(1);setTitle('全源搜索：'+key)
   return
  }
  // token 竞态防护：新会话直接替换旧会话。
  const token=++_gsToken
  const per:Array<null|{ok:boolean;items:CrossItem[];err?:string;ms?:number}>=new Array(targets.length).fill(null)
  let doneCount=0,failCount=0
  // 语法错误（编译失败）的源：重试没有意义，直接判死，只在末尾报一次总数。
  let synBad=0
  // 桥协议错误（拿回来的不是这批搜索的结果）：不是源的错，一个标记都不许动。
  let protoBad=0
  // 同源内重复 id 去重。以前这个集合是「全局」的：不同站点都用 1234 当 vod_id，
  // 谁先返回就把后面同 id 的结果全吞掉 —— 这是「结果莫名其妙少一半」的元凶。
  // 跨源合并交给 mergeCross（按片名合并、保留 __variants 供换源）。
  const seen=new Set<string>()
  // 先切段、再给进度：这样用户点下去立刻看到 0/N 和进度条，
  // 而不是盯着一个空结果页等第一批（以前进度只画在「首页」段，切走就看不见）。
  putItems([]);setPage(1);setPageCount(1)
  setTitle('全源搜索：'+key);setDetail(null);setEpisodes([]);setStage('home');setHistory([]);setHomeTab('result')
  setProgress(0);setProgressLabel('准备 '+String(targets.length)+' 个源…'+(dupSkipped?'（已合并 '+String(dupSkipped)+' 个重复源）':''))
  // 标题归一化：小写 + 去空白（全源搜索与单源搜索共用同一条规则）。
  const kw=String(key).toLowerCase().replace(/\s+/g,'')
  // 批量搜索：每批固定条数共用一次 Python 进程。
  // 提速三件事：
  //   ① 批更大 —— 进程冷启动是固定开销，24 源/进程比 12 源/进程少一半启动次数，
  //      而单批仍受「单源硬预算」保护，不会被个别死源拖到桥超时；
  //   ② 单源预算 —— 15 秒到点即判死，Python 侧同样
  //      12s 到点即记超时、不等待，慢源不再拖住整批；
  //   ③ 单请求不换腿 —— 请求层「直连 8s + 代理 15s」两跳会让死源成本翻倍，
  //      换出口交给下面「代理重试」那一轮（整源重跑）。
  // 批大小 = 并发 = 48：一批只排一轮。
  // 试过放大到 4 轮（192），真机直接否决：三批都顶到 52s 预算，
  // 每批只通 97/128/153，吞吐从 4.2 源/秒掉到 1.8 源/秒，还丢了结果。
  // 原因是加载是串行的（_load_lock）+ 48 个线程都在 GIL 上抢：
  // 队列一长，单源的「加载」耗时从 9ms 涨到 2.2s（加载合计 426s/192 源），
  // 越排越慢。所以「一批 48、一人一个」反而是这台机器上的最优解，
  // 真正的成本是单源本身的网络耗时（慢源 8–12s），不是批屏障。
  const BATCH=48
  // 并发：iOS 上 48 个线程起得来（真机 48/48、起线程 50ms），再高没试过也不敢试
  // （64 个线程直接 RuntimeError）。每批跑在 Shell 的 python
  // 子进程里，进程一退线程全没，所以不必再为「上一批线程没死」留余量。
  const CONC=48
  // 不再设降档安全值：diag.log 证明 48 源降到 24 并发后要跑两轮，单源预算仍是 12s，
  // 真机加载慢时第二轮大批源在截止前返回不了 → 整批全灭（降一次就再起不来，
  // 每批补测则耗时翻倍）。失败就记失败，全程保持 48 并发——这是真机唯一通 47/48 的配置。
  const PER_SOURCE=12 // 单源预算（秒），与 runtime.py 的 _SEARCH_SOURCE_BUDGET 对齐
  // 流式先出仍然默认关闭：批耗时减半后，首屏从「一批 10s」变成「一批 6s」，
  // 流式能再省下的那几秒不值得再冒一次「整批无输出」的风险。
  const LIVE_ON=false
  // 一批的预算：轮数 × 单源预算 + 进程启动/收尾余量（按实际并发算轮数）。
  // 轮数不能用「请求的 48 并发」算：diag.log 里同一次搜索前几批起线程 48/48 → 通 47，
  // 线程被前面的批次耗掉后只剩 24/48、25/48、5/48，一批 48 源得分 2–10 轮跑，
  // 而预算还是按 1 轮给的 16s —— 第二轮起跑时预算就见底，后半批全被判
  // 「单源预算 12s 内未返回」。日志里那几批「加载合计 0s · 最慢 0.0s · 快<2s 48/48」
  // 就是铁证：源根本没被跑过（超时记录没有 _ms/_load，统计出来全是 0）。
  // concBudget = 上一批实际起得来的线程数（下限 24、上限 CONC），只影响「算几轮」。
  let concBudget=CONC
  const batchBudget=(n:number,conc:number)=>{
   const eff=Math.max(1,Math.min(conc,concBudget))
   return Math.ceil(n/eff)*PER_SOURCE+4
  }
  // 流式文件是过程产物：搜索前后各扫一次，别让它们长期堆着
  // （一批一个文件，一次全源搜索十个左右）。目录改成 Documents/VideoHub/live，
  // 与脚本容器分开 —— 早先写在 Script.directory 里，真机上整批无输出。
  const clearLive=async()=>{
   if(!LIVE_ON)return
   const dir=docLiveDir()
   if(!dir)return
   try{
    const raw:any=await FileManager.readDirectory(dir)
    for(const n of (Array.isArray(raw)?raw:[])){
     const name=String(typeof n==='string'?n:((n&&n.name)||''))
     if(name.indexOf('.vh_live_')!==0)continue
     try{await FileManager.remove(Path.join(dir,name))}catch(e){}
    }
   }catch(e){}
  }
  // 必须在第一批 Python 起来之前清完：这时还没有文件在被写，删了不会打断流式。
  // （注意顺序：clearLive 是 const 箭头函数，调用点只能在它定义之后，否则 TDZ 报
  // 「Cannot access 'clearLive' before initialization」，最早那版就是这么挂的。）
  await clearLive()
  // 熄屏/切后台会让整个 App 被系统挂起：真机 diag.log 里批次 3 正好撞上熄屏，
  // 整批源全被判「预算超时」，通 0。开跑前先向系统要一份后台运行时间。
  await keeperStart()
  // retry=true 表示这是「失败源改用代理」的第二轮：失败不再累计 failCount，
  // 否则一次直连失败 + 一次代理失败会让好源被误标成不可搜。
  const absorb=(idx:number,s:Source,res:{ok:boolean;data?:any;error?:string},retry=false)=>{
   if(token!==_gsToken)return
   let entry:{ok:boolean;items:CrossItem[];err?:string;ms?:number}
   // 单源耗时（runtime 的 _ms）：换源列表按它排序，快的排前面。
   const sMs=Math.max(0,Number((res as any)?._ms??0))
   if(!res.ok){
    entry={ok:false,items:[],err:String(res.error??'').slice(0,120),ms:sMs}
    // 桥协议错误必须先拦：一次串 payload 就能把大批源记成「批量搜索无结果」，
    // 两轮下来整个源库都被标成不可搜 —— 那不是源的问题，是桥拿错了 payload。
    const proto=/桥协议异常/.test(String(res.error??''))
    if(proto)protoBad++
    // 语法错误不是「这次网络不好」：换出口、加并发、再跑一百遍都是同一个错误。
    // 真机上那个全角冒号的源每批都来占一个失败名额，就是因为它只被当成
    // 「失败一次」，要攒够两次才判死 —— 而它的十几份副本各算一条，谁也攒不够。
    // 编译失败直接记成不可搜；源文件改好后到「源库 → 重置」清掉标记即可重探。
    const fatal=/SyntaxError|IndentationError|TabError|invalid character|invalid syntax/i.test(String(res.error??''))
    // 本地预算到点（「单源预算 12s 内未返回」）不是网络失败：它是这批没跑完，
    // 换出口也没用。记进 failCount 会把好源标成不可搜，日志还会误报「网络 N 个」。
    const localBudget=/单源预算\s*\d+s\s*内未返回/.test(String(res.error??''))
    if(proto){
     // 什么都不记：下一轮还要重搜（源文件、能力标记都保持原样）。
    }else if(localBudget){
     // 同样不记：下一轮还会重搜，源文件与能力标记都保持原样。
    }else if(fatal&&!retry){
     caps[s.file]={searchable:false,checkedAt:Date.now(),failCount:2,why:'syntax'}
     failCount++
     synBad++
    }else if(!retry){
     failCount++
     // 失败归因：只有瞬时错误、且宿主已开代理时才记「跳过」：
     // 超时/断连这类「可能是网络抖」的失败，在没开代理时只记一次不计入淘汰，
     // 否则 12s 预算下几个慢站会被误标成永久不可搜，白丢好源。
     const transient=/Timeout|URLError|Connection|SSL|socket|超时|网络|gaierror|abort/i.test(String(res.error??''))
     const proxyOn=proxyMode==='proxy'||(proxyMode==='auto'&&!!proxyUrl.trim())
     if(!transient||proxyOn){
      const prev=caps[s.file]?.failCount??0
      const fc=prev+1
      caps[s.file]={searchable:fc>=2?false:undefined,checkedAt:Date.now(),failCount:fc,why:'net'}
     }
    }
   }else{
    const data=res.data??{}
    if(data.searchable===false){
     // 仅详情站：与早期实现同口径，记不可搜跳过。
     caps[s.file]={searchable:false,checkedAt:Date.now(),failCount:0,why:'detail'}
     entry={ok:true,items:[]}
    }else{
     const list:any[]=Array.isArray(data.list)?data.list:[]
     const items:CrossItem[]=[]
     for(const v of list){
      if(!v)continue
      const name=String(v?.vod_name??v?.name??v?.title??'').toLowerCase().replace(/\s+/g,'')
      if(name.indexOf(kw)<0)continue
      const id=String(v?.vod_id??v?.id??v?.vodId??v?.vod_name??v?.name??'')
      if(!id)continue
      const sk=s.file+'|'+id
      if(seen.has(sk))continue
      seen.add(sk)
      items.push({...v,__sourceName:s.name,__sourceFile:s.file,__sourceMs:sMs})
     }
     entry={ok:true,items,ms:sMs}
     caps[s.file]={searchable:true,checkedAt:Date.now(),failCount:0}
    }
   }
   per[idx]=entry
   // 第二轮是重搜失败源，不重复计入进度（否则百分比会超过 100%）。
   if(!retry)doneCount++
  }
  // ===== 流式通道 =====
  // Python 每完成一个源就往 .vh_live_<tag>.jsonl 追加一行 JSON；这里在 await 期间
  // 每 260ms 读一次增量，把已完成的源先 absorb 进 per 并刷新列表 —— 首屏不必等
  // 整批 48 源跑完，等最前面几个源跑完就能先出结果。
  // 三层保险：
  //   ① 宿主若在执行 Python 期间不跑 timer（一行都读不到），行为与不流式完全一致：
  //      收尾那次 pump 取到全部行，日志里「流式 0/48」能一眼看出没生效；
  //   ② 每个源只 absorb 一次（got），整批返回后只补没到过的，进度不会重复累加；
  //   ③ 读到的不再是上次内容的前缀（同名旧行 / 文件被重写）就整段重来，序号去重兜住。
  const refreshResult=()=>{
   if(token!==_gsToken)return
   const m:CrossItem[]=[]
   for(const p of per){if(p&&p.ok)m.push(...p.items)}
   putItems(thaw(mergeCross(m)),true)
   setProgress(Math.round((doneCount/targets.length)*100))
   setProgressLabel('全源搜索 '+String(doneCount)+'/'+String(targets.length))
  }
  // retry=true 表示这是失败源的重搜（现已不用降档；留着这个参数供流式通道兜底）：
  // 重搜的成功/失败不重复计入 failCount，免得把本来能搜的源记成「不可搜」。
  const streamBatch=async(idxList:number[],conc:number,retry=false):Promise<{okN:number,hit:number,mark:string}>=>{
   const paths=idxList.map(i=>targets[i])
   const tag=LIVE_ON?('b'+String(idxList[0])+'_'+String(token)):''
   const liveDir=tag?docLiveDir():''
   const file=liveDir?Path.join(liveDir,'.vh_live_'+tag+'.jsonl'):''
   const got=new Set<number>()
   let prev='',tail='',pumping=false,mark=''
   const pump=async()=>{
    // 已按停止：不再把这一批的新结果吸进 per，停在哪就是哪（否则收尾后结果还会继续冒出来）。
    if(!file||pumping||stopRef.current)return
    pumping=true
    try{
     let text=''
     try{text=await FileManager.readAsString(file)}catch(e){text=''}
     if(!text)return
     if(!text.startsWith(prev)){prev='';tail=''}
     if(text.length<=prev.length)return
     const delta=text.slice(prev.length)
     prev=text
     const lines=(tail+delta).split('\n')
     tail=lines.pop()??''
     let fresh=0
     for(const ln of lines){
      if(!ln)continue
      let rec:any=null
      try{rec=JSON.parse(ln)}catch(e){continue}
      // 阶段标记行（start / threads / done）：只记录，不当结果用。
      if(rec&&rec.t){
       if(rec.t==='start')mark='start'
       else if(rec.t==='threads')mark='threads '+String(rec.got)+'/'+String(rec.want)+(rec.fail?'（失败 '+String(rec.fail)+'）':'')
       else if(rec.t==='done')mark='done'
       continue
      }
      const i=Number(rec&&rec.i)
      if(!Number.isFinite(i)||i<0||i>=paths.length||got.has(i))continue
      got.add(i)
      absorb(idxList[i],paths[i],rec.r??{ok:false,error:'无结果'},retry)
      fresh++
     }
     if(fresh)refreshResult()
    }finally{pumping=false}
   }
   // 流式关闭时不建定时器：这条路径与不开流式时完全一致（只是多传了一个空 tag）。
   const iv=file?setInterval(()=>{void pump()},260):null
   let results:Array<{ok:boolean;data?:any;error?:string}>|null=null
   let err=''
   try{
    results=await searchMany(paths.map(s=>sourcePath(s.file)),key,Math.min(conc,paths.length),undefined,batchBudget(paths.length,conc),tag||undefined)
   }catch(e){
    err=String(e).slice(0,120)
   }
   if(iv!==null)clearInterval(iv)
   if(file)await pump()
   // 已按停止：这一批就停在这里，不再给没回来的源补「失败」终态
   // （补了会把「没跑到」记成「失败」，还可能在收尾合并之后偷改 per）。
   if(stopRef.current)return {okN:0,hit:got.size,mark}
   // 收尾补齐：流式没到过的源（含整批失败）在这里给终态，保证每个源都有结论。
   for(let i=0;i<paths.length;i++){
    if(!got.has(i))absorb(idxList[i],paths[i],results?results[i]??{ok:false,error:'无结果'}:{ok:false,error:err},retry)
   }
   let okN=0
   for(const i of idxList)if(per[i]?.ok)okN++
   return {okN,hit:got.size,mark}
  }
  let liveHit=0,liveTotal=0,liveWarned=false
  let batchNo=0
  const agg:Array<{load:number,start:number,span:number}>=[]
  // 超时构成（加载 / 请求 / 未开始）按批累加：这两个数决定下一步怎么修 ——
  // 卡在加载要去治「源在 import 时联网」，卡在请求才是网络出口的事。
  const tpAll:Record<string,number>={}
  const tpSample:Record<string,{f:string,s:number}>={}
  // 挂起检测：正常批间隔不到 0.2s。若两次之间空了几十秒，就是熄屏/切后台被系统挂起了
  // —— 这时候「本批 0 通」不是源坏了，得在日志里说清楚，别让人去删源。
  let prevEnd=Date.now()
  let pauseWarned=false
  // 用户点了「停止」：跳出批次循环，跳过兜底复搜与代理重试，直接合并已拿到的结果。
  let stopped=false
  for(let b=0;b<targets.length;b+=BATCH){
   if(token!==_gsToken)return
   if(stopRef.current){stopped=true;break}
   const slice=targets.slice(b,b+BATCH)
   // 面包屑：崩在搜索里时，下次启动能看到死在「第几批、第几个源」。
   crumb('全源搜索第 '+String(Math.floor(b/BATCH)+1)+'/'+String(Math.ceil(targets.length/BATCH))
    +' 批（第 '+String(b+1)+'-'+String(b+slice.length)+' 源）')
   const t0=Date.now()
   const paused=(t0-prevEnd)/1000
   if(paused>5&&!pauseWarned){
    pauseWarned=true
    pushDiag('检测到 '+paused.toFixed(0)+'s 中断（熄屏/切到后台/系统调度）：从第 '
     +String(Math.floor(b/BATCH)+1)+' 批继续，已完成批次的结果不受影响')
   }
   const idxAll=slice.map((_,k)=>b+k)
   // 全程 48 并发、一批只跑一轮：失败就记失败，不再降档补测。
   // diag.log 证明降到 24 后 48 源要分两轮、单源预算仍是 12s，真机加载慢时
   // 第二轮大批源在截止前没返回 → 整批全灭；补测只是把同样的失败再跑一遍、耗时翻倍。
   // 与停止信号 race：按键一停就返回，已到的流式结果保留（Python 那批会在自己的预算内结束）。
   const st=await Promise.race([streamBatch(idxAll,Math.min(CONC,slice.length)),stopSig.then(()=>null)])
   if(token!==_gsToken)return
   if(!st||stopRef.current){stopped=true;break}
   const cost=(Date.now()-t0)/1000
   liveHit+=st.hit;liveTotal+=slice.length
   // 开着流式却整批 0 命中：说明通道没通（或宿主执行 Python 期间不跑 timer），
   // 结果仍然按整批渲染，只是快不起来。只在 LIVE_ON 时提示，免得默认就报错。
   if(LIVE_ON&&!st.hit&&!liveWarned&&cost>2){
    liveWarned=true
    pushDiag('流式未生效（本批 0 命中，标记 '+(st.mark||'无')+'），已按整批结果渲染；不影响搜索结果')
   }
   refreshResult()
   batchNo++
   if(batchNo===1&&lastSearchChannel()!=='shell')pushDiag('子进程通道未生效（Shell 里跑不起 python），已回退内嵌解释器')
   // 耗时构成：真机上一批固定 10s、并发翻倍也不变 —— 只看总时长没法判断
   // 是「起线程卡住」「源加载吃满 GIL」还是「网络尾延迟」。前几批各记一行明细，
   // 后面用一行汇总，别把诊断页刷满。
   try{
    const bt:any=lastBatchStats()
    if(bt){
     const slow=Array.isArray(bt.slow)?bt.slow.map((x:any)=>((Number(x.ms)/1000).toFixed(1)+'s')):[]
     const bf=Array.isArray(bt.bad)&&bt.bad.length?bt.bad[0]:null
     for(const x of (Array.isArray(bt.bad)?bt.bad:[])){
      if(!x||!x.h)continue
      const k=String(x.h)
      const rec=hashCount.get(k)??{n:0,paths:new Set<string>()}
      rec.n++
      if(x.fp)rec.paths.add(String(x.fp))
      hashCount.set(k,rec)
     }
     const bk=bf&&bf.h?(hashCount.get(String(bf.h))?.n??0):0
     const bad=bf?(' · 首败 #'+String(bf.i??'-')+' '+String(bf.p||bf.f)
      +(bf.h?'·'+String(bf.h):'')+(bk>1?' ×'+String(bk):'')+'：'+String(bf.err).slice(0,56)):''
     const fix=Array.isArray(bt.sanitized)&&bt.sanitized.length?(' · 清洗 '+String(bt.sanitized.length)+' 处：'+String(bt.sanitized[0])):''
     // 耗时分布：p50 小、最慢大 = 在陪尾部空等；p50 也有 9s = 源本身就慢。
     const dist=(' · p50 '+(Number(bt.p50Ms??0)/1000).toFixed(1)+'s · 快<2s '+String(bt.fast??0)+'/'+String(bt.n??0))
     const dupS=bt.dup>0?(' · 同内容跳过 '+String(bt.dup)+'（'+String(bt.dupSample||'')+'）'):''
     const tp:any=bt.timeoutPhase||{}
     const tpParts=Object.keys(tp).map(k=>k+' '+String(tp[k]))
     const tpS=tpParts.length?(' · 超时构成 '+tpParts.join(' / ')):''
     // 并发加载计数：0 说明这一批退回了串行（整批源排在一把锁后面），
     // 与「加载合计」一起看，就能确认并发加载这条路有没有真的生效。
     const parS=bt.par!==undefined?(' · 并发加载 '+String(bt.par)+'/'+String(bt.n??0)):''
     if(batchNo<=3){
      pushDiag('批次 '+String(batchNo)+' 明细（第 '+String(b+1)+'–'+String(b+slice.length)+' 源）：起线程 '+String(bt.startMs??0)+'ms（'+String(bt.threads?.got??0)+'/'+String(bt.threads?.want??0)+'）'
       +' · 加载合计 '+String(bt.loadS??0)+'s · 最慢 '+slow.join(' / ')+dist+tpS+parS+dupS+bad+fix)
     }
     // 超时构成按批累加：整次搜索结束后给一行，说明「整批 0 通」到底卡在加载还是卡在请求。
     for(const k of Object.keys(tp))tpAll[k]=(tpAll[k]??0)+Number(tp[k]||0)
     const ts:any=bt.timeoutSample||{}
     for(const k of Object.keys(ts))if(!tpSample[k])tpSample[k]={f:String(ts[k]?.f??''),s:Number(ts[k]?.s??0)}
     agg.push({load:Number(bt.loadS??0),start:Number(bt.startMs??0),span:Number(bt.spanMs??0)/1000})
     // 线程不够时，把「后续批次按几轮算预算」调整过来：下限 24（再多轮就不是等网络、
     // 是等线程了，继续加预算只会让一批拖到一分钟）。只在变化时写一行，不刷屏。
     const gotN=Number(bt.threads?.got||0)
     if(gotN>0){
      const nb=Math.max(24,Math.min(CONC,gotN))
      if(nb!==concBudget){
       concBudget=nb
       pushDiag('本批只起了 '+String(gotN)+'/'+String(CONC)+' 个线程：后续批次预算改按 '+String(nb)
        +' 线程算轮数（'+String(BATCH)+' 源需 '+String(Math.ceil(BATCH/nb))+' 轮），避免第二轮被误判超时')
      }
     }
    }
   }catch(e){}
   // 每批一行：真机上「慢在进程启动、慢在死源超时、还是在传输」看这行就够。
   // 「通 N 个」看不出是网络塌了还是源自己坏：失败构成按 网络 / 源 / 预算 / 重复 分桶。
   let kindsStr=''
   let dupNow=0
   try{
    const bt2:any=lastBatchStats()
    if(bt2)dupNow=Number(bt2.dup||0)
    const kd=(bt2&&bt2.kinds)||{}
    const parts:Array<string>=[]
    for(const k of ['网络','源','预算','重复','其它'])if(kd[k])parts.push(k+' '+String(kd[k]))
    if(parts.length)kindsStr='（'+parts.join(' / ')+'）'
   }catch(e){}
   const okNow=idxAll.filter(i=>per[i]?.ok).length
   // 整批 0 通 + 耗时明显超预算：典型是熄屏被挂起（真机 09:54 批次 3，44.9s / 通 0）。
   // 这种情况源没被真正搜过，别当失败处理 —— 结尾的兜底复搜会把它们再确认一遍。
   if(!pauseWarned&&okNow===0&&cost>batchBudget(slice.length,Math.min(CONC,slice.length))+12){
    pauseWarned=true
    pushDiag('本批通 0 且耗时 '+cost.toFixed(0)+'s 超过预算（疑似熄屏/后台被挂起）：'
     +String(slice.length)+' 个源会在结尾兜底复搜，先不要删源')
   }
   const dupStr=dupNow>0?('，同内容跳过 '+String(dupNow)):''
   pushDiag('批次 '+String(batchNo)+'/'+String(Math.ceil(targets.length/BATCH))+'：'+String(slice.length)+' 源 / 通 '+String(okNow)
    +(LIVE_ON?'，流式 '+String(st.hit)+'/'+String(slice.length):'')+'，并发 '+String(CONC)+'，用时 '+cost.toFixed(1)+'s'
    +'，'+(lastSearchChannel()==='shell'?'子进程':'内嵌解释器')+'，失败 '+String(slice.length-okNow)+kindsStr+dupStr)
   // 等等上一批的守护线程真正退出再开下一批。
   // 真机实测：第 1 批 48 源通 47、12.5s；第 2 批通 33、28.1s 顶到预算；
   // 第 3 批通 6、28.0s。同一批大小、同一并发，只有「前面剩了多少线程」在变 ——
   // 预算到点只是让主线程不再等，卡在 socket 上的守护线程还活着，下一批建线程时
   // 跟它们抢 iOS 的线程名额。这里先问一下还剩几个，等它们走完再开工。
   // 子进程通道下线程随进程回收，不必等；内嵌解释器才需要等上一批的线程退出。
   if(b+BATCH<targets.length&&lastSearchChannel()!=='shell'){
    const tw=Date.now()
    let left=0
    for(let k=0;k<10;k++){
     if(stopRef.current)break
     let s2:any=null
     try{s2=await threadStats()}catch(e){break}
     left=Number(s2?.search??s2?.active??0)
     if(left<=2)break
     await new Promise<void>(r=>setTimeout(r,800))
    }
    const waited=(Date.now()-tw)/1000
    if(left>2)pushDiag('上一批还有 '+String(left)+' 个线程没退出（等了 '+waited.toFixed(1)+'s），下一批可能变慢')
    else if(waited>1.5)pushDiag('等待上一批线程回收 '+waited.toFixed(1)+'s')
   }
   prevEnd=Date.now()
  }
  if(synBad)pushDiag('语法错误源 '+String(synBad)+' 个：已直接标记为不可搜（编译失败不是网络问题，重试无意义；源文件修好后到「源库 → 整理 → 重置标记」重新探测）')
  if(protoBad)pushDiag('桥协议异常 '+String(protoBad)+' 个：这次拿回来的不是搜索结果的 payload（源标记未被改动，重搜即可）')
  // 一行汇总：加载合计 vs 批耗时。加载占比高 = 慢在源加载（GIL 串行，加并发没用）；
  // 批耗时明显大于加载 = 慢在网络尾延迟（少几个极慢的源就能翻倍提速）。
  if(agg.length){
   const n0=agg.length
   const loadAvg=agg.reduce((a,x)=>a+x.load,0)/n0
   const spanAvg=agg.reduce((a,x)=>a+x.span,0)/n0
   const startAvg=agg.reduce((a,x)=>a+x.start,0)/n0
   const share=spanAvg>0?Math.round((loadAvg/spanAvg)*100):0
   pushDiag('耗时构成（前 '+String(n0)+' 批平均）：起线程 '+(startAvg/1000).toFixed(2)+'s · 源加载 '+loadAvg.toFixed(1)+'s · 批耗时 '+spanAvg.toFixed(1)+'s（加载占 '+String(share)+'%）')
  }
  // 超时到底卡在哪一步：加载 = 源在 import 时就要联网（订阅源拉 config）；
  // 请求 = 搜索接口没回来；未开始 = 线程不够，源还没被取走。
  {
   const ks=Object.keys(tpAll)
   const parts=ks.map(k=>k+' '+String(tpAll[k]))
   const tot=ks.reduce((a,k)=>a+Number(tpAll[k]||0),0)
   if(tot>0){
    const smp=Object.keys(tpSample).map(k=>k+'：'+String(tpSample[k].f)+' 已 '+String(tpSample[k].s)+'s').join('；')
    pushDiag('超时构成（共 '+String(tot)+' 个）：'+parts.join(' / ')+(smp?'（'+smp+'）':''))
   }
  }
  // ===== 兜底复搜：批次结束后，只把「没真正跑完」的失败源再确认一遍 =====
  // 两道保险里的第二道（第一道是开跑前的后台保活）。熄屏/切后台被系统挂起、某一批
  // 正好撞上截止、线程不够只起了几个，都会把源记成失败但源本身没被搜过；这里单独
  // 再跑一轮：成功即恢复，失败也不累计失败次数（retry=true），不会把好源标成不可搜。
  // 但有两类失败不值得再跑（重试也只会白等 12s 占一个并发位）：
  // ① 网络不通：连不上 / SSL / 403,451,5xx / 真超时 —— 后面「代理重试」那一段会用代理
  //    再搜一轮，兜底复搜再跑一遍等于同一个源搜两次；
  // ② 不支持搜索：已知不可搜（仅详情站 / 编译不过）、或源自己抛「该源不支持关键词搜索」。
  // 只有「本地预算到点 / 线程起不来」这种没跑完的，才留给这一轮。
  // 并发与主搜索一致（48）：24 并发下勉强跑通的源，真去播也大概率播不出来，没有意义。
  const localBudget=/单源预算\s*\d+s\s*内未返回|线程起不来/
  const netDead=(m:string)=>!localBudget.test(m)
   &&/URLError|HTTPError|SSL|Connection|socket|gaierror|abort|网络|连接|超时|Timeout|40[13]|45[12]|5\d\d/i.test(m)
  const noSearch=(m:string)=>/不支持.{0,6}搜索|仅详情|searchable|未实现/i.test(m)
  let rescueOk=0
  {
   const badIdx:number[]=[]
   let skipNet=0
   let skipNo=0
   for(let i=0;i<per.length;i++){
    const p=per[i]
    if(!p||p.ok)continue
    // 已知不可搜（仅详情站 / 语法编译不过）：与关键词无关，重试没有意义。
    if(caps[targets[i].file]?.searchable===false){skipNo++;continue}
    const e=String(p.err??'')
    // 源自己声明不支持关键词搜索：换并发、换出口、换一百次都是同一句话。
    if(noSearch(e)){skipNo++;continue}
    // 网络不通：交给结尾的代理重试（直连失败改走代理再搜一轮）。
    if(netDead(e)){skipNet++;continue}
    badIdx.push(i)
   }
   const skips=skipNet||skipNo
    ?('（跳过 '+String(skipNet)+' 个网络不通、'+String(skipNo)+' 个不支持搜索）'):''
   if(!badIdx.length){
    if(skips&&token===_gsToken)pushDiag('兜底复搜：没有需要确认的源'+skips)
   }else if(token===_gsToken&&!stopRef.current){
    const t1=Date.now()
    pushDiag('兜底复搜：'+String(badIdx.length)+' 个源待确认'+skips
     +'（'+String(CONC)+' 并发，不累计失败次数）')
    const STEP=CONC
    for(let b=0;b<badIdx.length;b+=STEP){
     if(token!==_gsToken||stopRef.current)break
     const slice=badIdx.slice(b,b+STEP)
     setProgressLabel('兜底复搜 '+String(Math.min(b+slice.length,badIdx.length))+'/'+String(badIdx.length))
     let rr:Array<{ok:boolean;data?:any;error?:string}>
     try{
      // 同样与停止信号 race：复搜一轮也要几秒，按了停止就别再等它。
      const got=await Promise.race([searchMany(slice.map(i=>sourcePath(targets[i].file)),key,Math.min(CONC,slice.length),
       undefined,batchBudget(slice.length,Math.min(CONC,slice.length))),stopSig.then(()=>null)])
      rr=got??slice.map(()=>({ok:false,error:'已停止'}))
     }catch(e){
      rr=slice.map(()=>({ok:false,error:String(e).slice(0,120)}))
     }
     if(token!==_gsToken||stopRef.current)break
     for(let i=0;i<slice.length;i++){
      const idx=slice[i]
      const wasOk=per[idx]?.ok===true
      absorb(idx,targets[idx],rr[i]??{ok:false,error:'无结果'},true)
      if(!wasOk&&per[idx]?.ok)rescueOk++
     }
     const after:CrossItem[]=[]
     for(const p of per){if(p&&p.ok)after.push(...p.items)}
     putItems(thaw(mergeCross(after)),true)
    }
    if(token===_gsToken)pushDiag('兜底复搜完成：'+String(badIdx.length)+' 个源里 '+String(rescueOk)
     +' 个恢复（用时 '+((Date.now()-t1)/1000).toFixed(1)+'s）')
   }
  }
  // 直连失败的源改用代理再搜一轮。实测同一订阅：直连 18 条 / 代理 43 条，
  // 差的正是这批「直连被墙、或劫持后返回空页」的源——它们在单个请求层面换腿
  // 检测不出来（状态码仍是 200），只能整源换出口重跑。
  // 只在「自动」且填了代理地址时做：用户明确选「直连」就不偷偷走代理。
  let recovered=0
  // 只重试「像网络问题」的失败（超时 / 连不上 / 403 等）。源自身的代码错误
  // （ValueError、KeyError…）换出口也一样会错，重跑只是白等 12 秒。
  const canRetryErr=(msg:string)=>/Timeout|URLError|HTTPError|SSL|Connection|socket|网络|超时|40[13]|45[12]|5\d\d/i.test(String(msg??''))
  const retryIdxs=per.map((p,i)=>(p&&!p.ok?i:-1)).filter(i=>i>=0&&canRetryErr(String(per[i]?.err??''))).slice(0,48)
  if(retryIdxs.length&&proxyUrl.trim()&&proxyMode==='auto'&&!stopRef.current){
   for(let b=0;b<retryIdxs.length;b+=BATCH){
    if(token!==_gsToken||stopRef.current)break
    const slice=retryIdxs.slice(b,b+BATCH)
    setProgressLabel('代理重试 '+String(Math.min(b+slice.length,retryIdxs.length))+'/'+String(retryIdxs.length))
    let rr:Array<{ok:boolean;data?:any;error?:string}>
    try{
     const got=await Promise.race([searchMany(slice.map(i=>sourcePath(targets[i].file)),key,Math.min(CONC,slice.length),{proxyMode:'proxy'},batchBudget(slice.length,Math.min(CONC,slice.length))),stopSig.then(()=>null)])
     rr=got??slice.map(()=>({ok:false,error:'已停止'}))
    }catch(e){
     rr=slice.map(()=>({ok:false,error:String(e).slice(0,120)}))
    }
    if(stopRef.current)break
    for(let i=0;i<slice.length;i++){
     const idx=slice[i]
     const wasOk=per[idx]?.ok===true
     absorb(idx,targets[idx],rr[i]??{ok:false,error:'无结果'},true)
     if(!wasOk&&per[idx]?.ok)recovered++
    }
    if(token!==_gsToken)return
    const after:CrossItem[]=[]
    for(const p of per){if(p&&p.ok)after.push(...p.items)}
    putItems(thaw(mergeCross(after)),true)
   }
  }
  saveCaps(caps)
  // 最终汇总
  const merged:CrossItem[]=[]
  for(const p of per){if(p&&p.ok)merged.push(...p.items)}
  const mergedView=mergeCross(merged)
  // 收尾也保留当前页：搜完不该把正在看第 3 页的人弹回第 1 页。
  putItems(thaw(mergedView),true);setPage(1);setPageCount(1)
  // 存进短时记忆：下次同一个关键词直接拿这份结果（含每条的来源与源站列表）。
  // 0 条不记：那次可能是网络/代理一时不通，再搜一次应当真的重跑，而不是复用一个空结果。
  // 中途停下的不算：这份结果只跑了一部分，存进去等于让下次同一个关键词拿半份结果。
  if(mergedView.length&&!stopped){setGsKey(gsNorm(key));setGsAt(Date.now());gsPut(key,'全源搜索：'+key,mergedView)}
  const stillFail=per.filter(p=>p&&!p.ok).length
  const unsearchable=sources.filter(s=>caps[s.file]?.searchable===false).length
  pushDiag((stopped?'全源搜索已停止':'全源搜索完成')+'：'+String(merged.length)+' 条命中，合并同名后 '+String(mergedView.length)+' 部（'
   +(stopped?'已跑 '+String(batchNo)+'/'+String(Math.ceil(targets.length/BATCH))+' 批，':'遍历 '+String(targets.length)+' 个源')
   +(unsearchable?'，跳过 '+String(unsearchable)+' 个已知不可搜':'')
   +(dupSkipped?'，合并 '+String(dupSkipped)+' 个重复源':'')
   +'，'+String(stillFail)+' 个源失败'+(recovered?'，其中 '+String(recovered)+' 个经代理重试恢复':'')
   +(rescueOk?'，'+String(rescueOk)+' 个经兜底复搜恢复':'')
   +(LIVE_ON?'；流式先到 '+String(liveHit)+'/'+String(liveTotal)+' 个源':'')+'）')
  // 「跳过 12 个已知不可搜」这句以前是个黑箱：用户只看到 12 个源不见了，不知道是源坏了
  // 还是站点本来就没搜索接口。按 why 拆开：detail=仅详情站（正常，仍能浏览），
  // syntax=编译不过（该删），net=网络反复失败（可能是外部原因）。
  if(unsearchable){
   const byWhy={detail:0,syntax:0,net:0,other:0}
   for(const s of sources){
    if(caps[s.file]?.searchable!==false)continue
    const w=caps[s.file]?.why
    if(w==='detail')byWhy.detail++
    else if(w==='syntax')byWhy.syntax++
    else if(w==='net')byWhy.net++
    else byWhy.other++
   }
   pushDiag('不可搜 '+String(unsearchable)+' 个的构成：仅详情站（源没给搜索接口）'+String(byWhy.detail)
    +' / 编译不过 '+String(byWhy.syntax)+' / 网络失败 '+String(byWhy.net)
    +(byWhy.other?' / 旧标记 '+String(byWhy.other):'')
    +(byWhy.syntax?'；编译不过的可到「源库 → 坏源」一键删掉'
     :'；仅详情站仍能在首页浏览、点开看详情，只是不支持关键词搜索（与早期实现同口径）'))
  }
  void clearLive()
  // 失败原因聚合：只报「N 个源失败」没法定位（曾经把「源文件路径失效」
  // 也写成「连不上」，用户按提示去填代理当然没用）。这里把 TOP3 原因打进日志。
  const errCount:Record<string,number>={}
  for(const pp of per){
   if(pp&&!pp.ok){
    const k=String(pp.err??'未知错误').replace(/\s+/g,' ').slice(0,90)
    errCount[k]=(errCount[k]||0)+1
   }
  }
  const errTop=Object.entries(errCount).sort((x,y)=>y[1]-x[1]).slice(0,3)
  const netFail=per.filter(pp=>pp&&!pp.ok&&canRetryErr(String(pp.err??''))).length
  // 0 条时给出可行动的方向，而不是让用户对着空结果页猜。
  // 中途停下不算「0 命中失败」：没跑到的源根本没搜过，别报成源的问题。
  if(!merged.length&&!stopped){
   const pathBad=/不在允许的源目录|No such file|FileNotFoundError|PermissionError/i.test(String(errTop[0]?.[0]??''))
   setNotice(pathBad?'0 条命中：源文件路径失效（源库有条目但文件读不到），到「诊断」看失败原因，重新导入一次即可'
    :stillFail?'0 条命中：'+String(stillFail)+' 个源搜索失败，到「诊断」看失败原因 TOP3，必要时到「请求」页填代理'
    :'0 条命中：换个关键词试试，或确认源本身有这部资源')
  }
  // 停止后的可见反馈：说明停在第几批、已跑完的源结果都留着，再点一次全源搜索会重新遍历。
  if(stopped){
   const doneBatches=batchNo
   setNotice('已停止：跑完 '+String(doneBatches)+'/'+String(Math.ceil(targets.length/BATCH))+' 批，这些源的结果已保留')
  }
  if(errTop.length)pushDiag('失败原因 TOP'+String(errTop.length)+'：'+errTop.map(e=>String(e[1])+'× '+e[0]).join('  |  '))
  // 还有源直连不通：直接告诉用户下一步怎么做，不用去翻诊断猜。
  if(stillFail){
   // 只说还剩多少源连不上：后面那句「去填代理」既占屏又常常不对（有的源本来就失效），
   // 真正的动因和明细都在日志文件里。
   if(netFail*2>=stillFail)pushDiag('仍有 '+String(stillFail)+' 个源连不上')
   else pushDiag('仍有 '+String(stillFail)+' 个源失败，且不是网络问题（见上方失败原因 TOP）')
  }
  // 同一个内容哈希在多批里反复失败：把「几份副本、几个路径」直接写出来。
  // 12 批每批首败同一份源、×N 一直是 1（旧口径），就是这条线索缺位的后果。
  try{
   const rep=[...hashCount.entries()].filter(e=>e[1].n>1).sort((a,b)=>b[1].n-a[1].n)[0]
   if(rep){
    const ps=[...rep[1].paths]
    pushDiag('同内容失败累计 ×'+String(rep[1].n)+'（哈希 '+rep[0]+'）：涉及 '+String(ps.length)+' 个不同路径'
     +(ps.length===1?'，是同一个文件被搜了 '+String(rep[1].n)+' 遍（排批/切片的问题）':'，是 '+String(ps.length)+' 份内容完全相同的副本（如 '+ps[0].split('/').slice(-2).join('/')+' = '+(ps[1]||'').split('/').slice(-2).join('/')+'）'))
   }
  }catch(e){}
  setProgress(null);setProgressLabel('')
  // 搜索结束（含被停止）就把「停止中…」还原，下次搜索按钮回到「停止」。
  stopRef.current=false;setStopping(false)
  // 搜索结束就把后台运行时间还回去：保活靠后台音频，长时间占着会白耗电。
  void keeperStop()
  crumbDone()
 }
 async function openCategory(c:any){
  setMode({kind:'category',tid:String(c.type_id),name:String(c.type_name??'分类')})
  const data=(await req(source,'category',[String(c.type_id),'1',false,{}]))??{}
  putItems(thaw(data.list??[]));setPage(1);setPageCount(Math.max(1,Number(data.pagecount??1)))
  setTitle(String(c.type_name??'分类'));setDetail(null);setEpisodes([]);setStage('home');setHistory([]);setHomeTab('result')
  setGsKey('');setGsAt(0)
  pushDiag(String(c.type_name??'分类')+'：'+String((data.list??[]).length)+' 条')
 }
 // 从指定源站取详情与选集：同名合并后由用户点选源站时调用，单源结果也走这条。
 async function detailFrom(src:Source,vodId:string):Promise<boolean>{
  const my=++detailSeq.current
  setDetailErr('');setDetailWait('')
  // 先软后硬：12 秒还没回只写一行「仍在等待」，30 秒才真报错。
  // 慢源有时只是第一次加载源文件慢，一上来就判失败等于把能播的源放弃了。
  let done=false
  const soft=setTimeout(()=>{
   if(done||my!==detailSeq.current)return
   setDetailWait(String(src.name)+' 返回较慢，仍在等待…（最多再等 18 秒）')
  },DETAIL_TIMEOUT)
  let data:any
  try{
   data=await withTimeout(req(src,'detail',[[String(vodId)]]),DETAIL_GIVEUP,
    String(src.name)+' 获取剧集超时')
  }catch(e:any){
   done=true;clearTimeout(soft)
   // 等待期间用户又点了别的源站：这次的结果/报错一律作废，别盖到新选区上。
   if(my!==detailSeq.current)return false
   setDetailWait('')
   const raw=String(e?.raw??e?.message??e)
   setDetailErr(raw)
   throw e
  }
  done=true;clearTimeout(soft)
  if(my!==detailSeq.current)return false
  setDetailWait('')
  const v=data?.list?.[0];if(!v)throw new SourceError('source','详情为空'+diagHint('详情'))
  const eps=parseEpisodes(v);setDetail(thaw(v));setEpisodes(thaw(eps));setLine(bestLine(eps));setEpPage(1)
  // 详情拿到了但一集都没解析出来：明确说清楚，别让用户对着空白详情页猜。
  if(!eps.length)pushDiag('详情已返回但没有选集（'+src.name+'）：可能是该源详情页结构变化，或该源只提供搜索不提供选集')
  // 按 vodId 查历史：同一部剧上次看到第几集，自动定位并提示。
  const last=loadHistory().find(h=>h.vodId===String(vodId)&&h.epIndex<eps.length)
  const mark=String(v.vod_remarks??'')
  if(last)pushDiag((mark?mark+'　':'')+'上次看到第 '+(last.epIndex+1)+' 集《'+last.epName+'》')
  else pushDiag(String(v.vod_remarks??'')||('目录 '+String(eps.length)+' 集'))
  // 已经在详情页里换源/点源站时不要再压一层返回栈：否则「← 返回」要按两次才回到列表。
  if(stage!=='detail')go('detail')
 }
// 用户点了某个源站：只有这时才真正请求这个源（此前一个源都不碰）。
async function openVariant(v:any){
 const file=String(v?.file??'')
 const src=sources.find(s=>s.file===file)
 if(!src)throw new SourceError('source','该源已不存在（'+file+'），请到源库重新导入后重搜')
 setDetailSource(src)
 setPickPending(false)
 // 勾完源站就收起展开的源列表、把选集顶上来：这是「选源 → 看选集」的主线，
 // 别让用户勾完还留在一屏按钮里找选集在哪。
 setVsOpen(false)
 pushDiag('取选集：'+String(src.name))
 // detailFrom 返回 false = 等待期间又点了别的源站，这次结果已作废：不要再把人拽去选集。
 if(!await detailFrom(src,String(v?.item?.vod_id??'')))return
 setEpFocus(true)
 // List 没有 ScrollViewReader，换 key 让列表从顶部重建 —— 顶部现在正好是选集。
 setListEpoch(listEpoch+1)
}
// 源站列表：详情页的「换源」与播放中的「换源」共用同一套排序与重名标号。
// ① 用户置顶的源（★）无条件排最前，置顶之间的先后按置顶顺序；
// ② 上次搜索的连通耗时（快的在前 —— 慢源就算通，播起来也大概率卡）；
// ③ 以前搜通过的 → 没测过的 → 已知搜不通的（与源库共用 sourceCaps）；④ 站名。
function srcStations():Array<{v:any,nm:string,ms:number}>{
 const capsAll=capsView
 const msOf=(v:any)=>Number(v?.item?.__sourceMs??0)||1e9
 const rank=(v:any)=>{
  const c=capsAll[v.file]
  if(c&&c.searchable===false&&c.why!=='detail')return 2
  if(c&&c.searchable===true)return 0
  if(c&&c.failCount)return 2
  return 1
 }
 // 站名去掉 .py 后缀与「[动漫]」这类分组前缀；同名站补序号，否则一排「360 资源」分不清。
 const base=(v:any)=>String(v.name??'').replace(/\.(py|json|js)$/i,'').replace(/^\s*\[[^\]]*\]\s*/,'').trim()||'未命名'
 const pinOf=(v:any)=>pinRank(String(v?.file??''))
 const list:Array<{v:any,nm:string,ms:number}>=[]
 const seen:Record<string,number>={}
 for(const v of [...variants].sort((a,b)=>pinOf(a)-pinOf(b)||msOf(a)-msOf(b)||rank(a)-rank(b)||base(a).localeCompare(base(b)))){
  const key=base(v).slice(0,9)
  seen[key]=(seen[key]??0)+1
  const nm=seen[key]>1?key+'·'+String(seen[key]):key
  // ★ 只用来肉眼区分「置顶」，排序已由 pinOf 排好，不必再挤站名的字。
  list.push({v,nm:(pinOf(v)<999?'★':'')+nm,ms:msOf(v)})
 }
 return list
}
// 播放中换源：这个源卡住/播不出来时，就地换另一个源接着播同一集。
// 不退出播放器、不清进度（切换前先把当前进度落盘）；优先接同一集，
// 找不到同名集就按原序号夹到新源的范围里。
async function switchSource(v:any){
 const file=String(v?.file??'')
 const src=sources.find(s=>s.file===file)
 if(!src)throw new SourceError('source','该源已不存在（'+file+'），请到源库重新导入后重搜')
 const a=active.current
 const at=a?a.index:0
 const epName=a?a.episodes[at]?.name??'':''
 const vodId=String(v?.item?.vod_id??'')
 save()
 const data=await req(src,'detail',[[vodId]])
 const vv=data?.list?.[0]
 if(!vv)throw new SourceError('source','该源详情为空（'+src.name+'），换一个源站试试')
 const eps=parseEpisodes(vv)
 if(!eps.length)throw new SourceError('source','该源没有返回选集（'+src.name+'），换一个源站试试')
 let ni=epName?eps.findIndex(e=>e.name===epName):-1
 if(ni<0)ni=Math.min(at,eps.length-1)
 setDetailSource(src);setPickPending(false)
 setDetail(thaw(vv));setEpisodes(thaw(eps));setLine(bestLine(eps))
 setEpPage(Math.floor(ni/EP_PAGE)+1);setVsOpen(false);setSwOpen(false);setPlayErr('')
 pushDiag('播放中换源：'+src.name+' · 第 '+String(ni+1)+' 集《'+eps[ni].name+'》')
 await play(src,eps,ni,String(vv.vod_name??''),0,vodId)
}
 async function open(item:any){
  // 全源结果的详情必须走它自己的源：结果来自几十个源，若仍用当前源
  // （常见是内置源）去请求别人的 vod_id，会直接抛「目录不可用」。
  const ownFile=String((item as CrossItem).__sourceFile??'')
  const own=ownFile?sources.find(s=>s.file===ownFile):null
  // 同名合并带过来的「其他源站」，详情页里可用于选择与切换源站。
  const vs=Array.isArray((item as any).__variants)?thaw((item as any).__variants):[]
  setVariants(vs)
  // 换了部剧就把上一部的「展开全部」收回去，否则新剧一进来就是几十个按钮。
  setVsOpen(false)
  // 上一部剧的超时提示与「选集焦点」不能带进来。
  // 「当前播放第几集」同理：新剧还没播，标题不能挂着上一部的集数。
  setDetailErr('');setPlayErr('');setEpFocus(false);setPlayEp('')
  // 同名合并（好几个源都有这部）：进去先不碰任何源，只显示这部片和源站列表，
  // 用户点了哪个源站才去取它的详情与选集。免得一进来就默认挑一个慢源去请求，
  // 也免得几十个源同时被打开。
  if(vs.length>1){
   setPickPending(true)
   setDetail(thaw({...item}))
   setEpisodes([]);setLine('默认');setEpPage(1);setPlayEp('')
   pushDiag('同名合并 '+String(vs.length)+' 个源站：先在详情页选一个源站，再取选集')
   go('detail')
   return
  }
  setPickPending(false)
  // 带源标记却找不到该源（源已删除/重导入换了文件名）：明确报错，
  // 不要退回当前源——那会拿别的源请求这个 vod_id，报出误导性的「目录不可用」。
  if(ownFile&&!own)throw new SourceError('source','该结果的源已不存在（'+ownFile+'），请到源库重新导入后重搜')
  const src=own??source
  setDetailSource(src)
  await detailFrom(src,String(item.vod_id))
 }
 // 续播历史：按 vodId 反查详情后从 epIndex 起播。
 async function resumeFrom(h:HistoryEntry){
  // 脏数据兜底：旧版本误把单集 vid（v1_xxx）当 vodId 写进历史，这种数据没法反查 series_id，直接跳过并清理。
  if(!h.vodId||/^v\d+_/.test(h.vodId)){
   const cleaned=loadHistory().filter(x=>x.vodId!==h.vodId)
   Storage.set('history',cleaned);setHistoryList(cleaned)
   throw new Error('旧历史记录已失效（'+(h.title??'')+'），请重新打开剧集')
  }
  // 续播必须回到当时那个源：全源结果可能来自任意源，用当前源反查必然「详情为空」。
  const own=h.sourceFile?sources.find(s=>s.file===h.sourceFile):null
  const src=own??source
  setDetailSource(src)
  setVariants([])
  const data=await req(src,'detail',[[h.vodId]])
  const v=data?.list?.[0];if(!v)throw new SourceError('source','历史记录失效，详情为空'+diagHint('详情'))
  const eps=parseEpisodes(v);setDetail(thaw(v));setEpisodes(thaw(eps));setLine(bestLine(eps));setEpPage(1);go('detail')
  const i=Math.min(h.epIndex,eps.length-1)
  void task('play',()=>play(src,eps,i,h.title,h.seconds,h.vodId))
 }
 // 自检：只跑 home → category → detail → play 四步，跳过 search（多数源不支持），减少串行 Python 调用避免 JSContext 超时。
 // 源文件自检：Python 侧逐个确认「路径在白名单 + 文件存在 + 能打开」。
 // 覆盖安装 / 换目录后最容易出问题的就是这一层，而界面只会显示「全部源失败」。
 async function checkSourceFiles(){
  const paths=sources.filter(s=>s.file!==bi.file).map(s=>sourcePath(s.file))
  const r=await checkSources(paths)
  if(!r.bad.length){pushDiag('源文件自检：'+String(r.checked)+' 个全部可读（源目录 '+srcDirNow()+'）');return}
  pushDiag('源文件自检：'+String(r.checked)+' 个中 '+String(r.bad.length)+' 个读不到')
  for(const b of r.bad.slice(0,6))pushDiag('  ✗ '+String(b.path).split('/').pop()+'：'+b.reason)
  if(r.bad.length>6)pushDiag('  …其余 '+(r.bad.length-6)+' 个同类问题')
  pushDiag('Python 允许的源目录：'+r.roots.join('  ,  '))
  setNotice('有 '+String(r.bad.length)+' 个源文件读不到，按「诊断」列出的原因处理（多半重新导入即可）')
 }
 async function selfCheck(){
  const steps:string[]=[]
  let step='首页'
  try{
   const h=await req(source,'home',[false]);steps.push('分类 '+String((h?.class??[]).length))
   // 自检拿到的分类同步到 UI「分类」段，用户能直接看到。
   // 深拷贝避免 Scripting 冻结对象导致 setState 触发 callEffects readonly 错误。
   setCategories(thaw(h?.class??[]))
   // 首页推荐列表直接可用就不再调 category，省一次 Python 调用。
   let list:any[]=thaw(h?.list??[])
   if(list.length)steps.push('首页推荐 '+String(list.length)+' 条')
   // 首页列表为空（示例源以外的不少源就是这样）才走第一个分类兜底。
   if(!list.length){
    const c=(h?.class??[])[0]
    if(!c)throw new Error('首页无分类也无推荐内容')
    step='分类'
    const cat=await req(source,'category',[String(c.type_id),'1',false,{}])
    list=cat?.list??[]
    steps.push('分类「'+String(c.type_name??c.type_id)+'」'+String(list.length)+' 条')
   }
   if(!list.length)throw new Error('首页推荐和分类都没有可测内容（看「Python 日志」里的 [diag]：若显示 403/超时/SSLError，说明站点被墙或反爬，请到「请求」页配置代理后重试）')
   const d=await req(source,'detail',[[String(list[0].vod_id)]])
   const v=d?.list?.[0];if(!v)throw new Error('详情为空')
   const eps=parseEpisodes(v)
   if(!eps.length)throw new Error('目录为空')
   steps.push('目录 '+String(eps.length)+' 集 / '+String(eps.map(e=>e.flag).filter((f,i,all)=>all.indexOf(f)===i).length)+' 线路')
   step='取流'
   const pl=await req(source,'play',[eps[0].flag,eps[0].id,[]])
   steps.push(Number(pl?.parse??0)!==0?'取流 需二次解析':('取流 '+(pl?.url?'OK':'失败')))
   pushDiag('自检通过：'+steps.join(' · '))
  }catch(e){
   const done=steps.length?'（已通过：'+steps.join(' · ')+'）':''
   pushDiag('自检在「'+step+'」失败：'+String(e)+done)
  }
 }
// 线路按「直链比例」排序：直链线路不用再解析播放页，播放成功率高得多，先摆上来。
const flagsAll=episodes.map(e=>e.flag).filter((f,i,all)=>all.indexOf(f)===i)
const flagStat:Record<string,{ok:number,total:number,r:number}>={}
for(const f of flagsAll){const d=lineDirect(episodes,f);flagStat[f]={ok:d.ok,total:d.total,r:d.total?d.ok/d.total:0}}
const flags=[...flagsAll].sort((a,b)=>flagStat[b].r-flagStat[a].r)
// 没有播放地址的集点了必然报「源未返回 HTTP 视频地址」，干脆不画成按钮。
const usable=episodes.filter(e=>!!e.id)
const epNoUrl=episodes.length-usable.length
const shown=usable.filter(e=>e.flag===line)
const curStat=flagStat[line]??{ok:0,total:0,r:0}
 const epPageCount=Math.max(1,Math.ceil(shown.length/EP_PAGE))
 // 集数变少（切线路/换剧）时页码可能越界，夹到合法范围，避免翻出空白页。
 const epPageSafe=Math.min(Math.max(1,epPage),epPageCount)
 const epStart=(epPageSafe-1)*EP_PAGE
 const shownLimited=shown.slice(epStart,epStart+EP_PAGE)
 // 标签规范化（含同名剧集退回序号）在 labels.ts，纯函数，离线可测。
 // 按整条线路全量算再切片：翻页后「第49集」仍是第49集，不会从「第1集」重来。
 const shownLabels=epLabels(shown.map(e=>e.name)).slice(epStart,epStart+EP_PAGE)
 // 源库过滤：按名称大小写不敏感包含；空串不过滤。
 // 置顶的源排最前（稳定排序，其余保持源库原顺序）：几百条里置顶的那几个要一眼能找到。
const filteredSources=(libFilter.trim()?sources.filter(s=>s.name.toLowerCase().indexOf(libFilter.trim().toLowerCase())>=0):sources)
 .slice().sort((a,b)=>pinRank(a.file)-pinRank(b.file))
 // 源库一次最多画 200 行：几百条时每行两个 Button，List 一次全渲染会吃爆内存
 // （真机在源库页闪退过一次）。超出的靠上面的过滤框缩小范围。
 const LIB_MAX=200
 const libShown=filteredSources.slice(0,LIB_MAX)
// 只统计「还在源库里」的置顶：删掉的源不必把标题上的数字撑大。
const pinsLive=pins.filter(f=>sources.some(s=>s.file===f)).length
 const libMore=filteredSources.length-libShown.length
 // 「搜索」段里就地换源：点开就把**全部**源摊出来（按源库顺序），不截断 ——
 // 截断到一屏反而要用户猜「剩下的去哪儿找」。几百个源确实要画一会儿，
 // 但旁边的过滤框就在第一行，输入两个字立刻收窄。
 const homePickShown=filteredSources
// 源库首页只标「当前源」：具体切哪个源统一在「▶全部源」展开后的列表里点。
// （早先在这里摆过一排源名按钮，与展开列表重复，已经删掉。）
 // 用户自己导入的源数（不含内置示例源）：全删只清这批，按钮的文案与是否可点都用它。
 const userSourceCount=sources.filter(s=>s.file!==bi.file).length
 // 能力标记整棵树读一次：之前在每行里各调一次 loadCaps()，源一多每次渲染要读几百次 Storage。
 const capsView=loadCaps()
 // 编译不过的源（why=syntax）：只有这类才值得「清理坏源」，站点不支持搜索的不算。
 const badSrcCount=sources.filter(s=>s.file!==bi.file&&capsView[s.file]?.why==='syntax').length
 // 播放器里「换源」按钮的文案：单源结果时不该摆一个点不动的按钮，多源时显示源站数。
 const swTitle=variants.length>1?(swOpen?'收起换源':'换源 '+String(variants.length)):'换源'
 const playingView=playing?[
  <Section title="正在播放">
   {/* controller 模式（官方 3.2.2 文档默认推荐写法）：
       原生播放控件直接浮在视频上（播放/暂停/±10s/进度条/倍速/PiP/全屏），
       自带全屏转换与 PiP（切后台自动进入），不需要 pictureInPictureController。 */}
   <AVPlayerView player={player} pipStatus={pipStatus} renderingMode="controller" showsPlaybackControls canStartPictureInPictureAutomaticallyFromInline frame={{height:280}}/>
   {/* 四个按钮同一行：上一集 / 下一集 / 换源 / 收起。
       这里不再放「← 返回」：全源结果常驻之后「收起」就是回列表，两个键做的事几乎一样。 */}
   <HStack spacing={6}>
    <Button title="上一集" buttonStyle="bordered" controlSize="small" disabled={busy.play} action={()=>{const a=active.current;if(a&&a.index>0)void task('play',()=>play(a.source,a.episodes,a.index-1,a.title,0,a.vodId))}}/>
    <Button title="下一集" buttonStyle="bordered" controlSize="small" disabled={busy.play} action={()=>{const a=active.current;if(a&&a.index+1<a.episodes.length)void task('play',()=>play(a.source,a.episodes,a.index+1,a.title,0,a.vodId))}}/>
    <Button buttonStyle="bordered" controlSize="small" title={swTitle} disabled={variants.length<2} action={()=>setSwOpen(!swOpen)}/>
    <Button title="收起" buttonStyle="bordered" controlSize="small" action={()=>{
     // 「收起」= 结束这次观看：停播并回到列表。搜索结果不在这里清 ——
     // 除非用户再搜一次，全源结果要一直留着，回来还能接着点别的剧。
     player.pause();save();setPlaying(false);setSwOpen(false);setPlayErr('');setPlayEp('')
     const keep=homeTab==='result'&&items.length>0
     if(keep){setDetail(null);setEpisodes([]);setHistory([]);setStage('home')}
     else{
      setDetail(null);setEpisodes([]);setHistory([]);setStage('home');setHomeTab('home')
      void task('browse',browse)
     }
    }}/>
   </HStack>
   {/* 播放超时/失败就地显示在播放器下方：黑屏上方没有任何提示时，最容易被当成「点了没反应」。
        先橙色「仍在加载」（软提示），真超时/真失败才转红 —— 慢源常常只是首帧晚到。 */}
   {!playErr&&playWait?<Text font="caption" foregroundStyle="systemOrange">{playWait}</Text>:null}
   {playErr?<Text font="caption" foregroundStyle="systemRed">{playErr}</Text>:null}
   {swOpen&&variants.length>1?(function(){
    const keyOf=(v:any)=>String(v.file)+'|'+String(v.item?.vod_id)
    const curKey=String(detailSource.file)+'|'+String(detail?.vod_id)
    const list=srcStations()
    // 全部列出来：卡住的源往往排在后面，只给前 12 个等于逼用户退出去再找一遍。
    return <VStack alignment="leading" spacing={6}>
     <Text font="caption" foregroundStyle="systemGray">{'正在用：'+String(detailSource.name??'')+'，共 '+String(list.length)+' 个源站。点哪个就地换哪个，接着播同一集（找不到同名集就按原序号）。'}</Text>
     {chunk(list,2).map((row,ri)=><HStack key={'sw'+String(ri)} spacing={8}>
      {row.map(x=>{
       const cur=keyOf(x.v)===curKey
       const dead=capsView[x.v.file]?.searchable===false&&capsView[x.v.file]?.why!=='detail'
       const msTxt=x.ms<1e9?((x.ms/1000).toFixed(1)+'s'):''
       return <HStack key={'swb'+keyOf(x.v)} spacing={4}>
        <Button title={(cur?'✓ ':'')+x.nm+(dead?' ✕':'')} buttonStyle="bordered" controlSize="small" frame={{width:146}} disabled={busy.play} action={()=>{if(cur)return;void task('play',()=>switchSource(x.v))}}/>
        {msTxt?<Text font="caption2" foregroundStyle="systemGray" frame={{width:34}}>{msTxt}</Text>:null}
       </HStack>
      })}
     </HStack>)}
    </VStack>
   })():null}
  </Section>
 ]:[]
 const browseView=[
  // 顶部分段控件：四个模块一键切换，不再堆叠要上下滑。
  // 搜索/分类有结果时自动切到 result 段（search/crossSearch/openCategory 里 setHomeTab('result')）。
  <Section title="工作台">
   <Picker title="模块" pickerStyle="segmented" value={homeTab} onChanged={setHomeTab}>
    <Text tag="home">搜索</Text>
    <Text tag="category">分类{categories.length?String(categories.length):''}</Text>
    <Text tag="result">结果{items.length?String(items.length):''}</Text>
    <Text tag="history">历史{historyList.length?String(historyList.length):''}</Text>
   </Picker>
   {/* 提示与进度挂在顶部分段下面：全源搜索会把当前段切到「结果」，
       进度如果只放在「首页」段，用户切走后完全看不见，看起来就是「点了没反应」。 */}
   {notice?<Text font="caption" foregroundStyle="systemRed">{notice}</Text>:null}
   {/* 按下后的即时反馈：详情/播放要等 Python 子进程回包（几百毫秒起），
       这期间界面上什么都不变，看着就像「没按上」。这里先给一行状态。 */}
   {busy.detail?<Text font="caption2" foregroundStyle="systemOrange">⏳ 正在打开详情、取选集…</Text>:null}
   {busy.play?<Text font="caption2" foregroundStyle="systemOrange">⏳ 正在解析播放地址…</Text>:null}
   {/* 同步进度：覆盖安装后要把几百个源补进运行目录，这几秒里目录是空的。
        不给提示的话，用户点下去就是「所有源都失败」，以为源坏了。 */}
   {syncProg?<VStack alignment="leading" spacing={3}>
    <Text font="caption" foregroundStyle="systemOrange">{'⏳ 正在同步源文件 '+String(syncProg.done)+'/'+String(syncProg.total)+'（'+String(Math.round((syncProg.done/Math.max(1,syncProg.total))*100))+'%）'}</Text>
    <Text font="caption2" foregroundStyle="systemGray">{'正在把源文件补进运行目录。同步完成前请先不要搜索：这会儿目录里可能还没有文件，搜了会全部失败。'}</Text>
   </VStack>:null}
   {/* 搜索进度 + 停止：放在这个「工作台」段里，四段（首页/分类/结果/历史）都能看见。
        以前它挂在「首页」段，可搜索一开就自动跳到「结果」段，结果是：进度和停止键
        跟着首页一起消失，用户只看到结果页一片空白 —— 看起来就是「点了没反应」。
        停止的落点也在这里定：回「首页」段（工作台里的分段，不是底部 Tab），
        并把列表重建回顶部，光标处正好是搜索框。 */}
   {busy.result?(function(){
    const pct=progress!==null?String(progress)+'%':''
    const label=stopping?'正在停止…':((progressLabel||'搜索中…')+(pct&&!stopping?'  '+pct:''))
    return <HStack spacing={8}>
     <Text font="caption" foregroundStyle="systemOrange">{'⏳ '+label}</Text>
     <Spacer/>
     <Button title={stopping?'停止中…':'停止'} buttonStyle="bordered" role="destructive" disabled={stopping} action={()=>{
      // 同一帧做三件事：亮「停止中…」、置标记、放掉「等批次返回」的 await。
      setStopping(true);stopRef.current=true
      if(stopSignalRef.current)stopSignalRef.current()
      // 停止即回「首页」段（工作台里的分段 Picker，用 setHomeTab 就能切，底部 Tab 才切不动），
      // 并让 List 重建回顶部 —— 顶部第二块就是「搜索」段，搜索框就在那里。
      setHomeTab('home');setListEpoch(listEpoch+1)
     }}/>
    </HStack>
   })():null}
   {/* 进度条只留给导入/清理：搜索的进度改成上面「搜索中… + 停止」那一行，不再单独占一块。 */}
   {progress!==null&&busy.lib?<VStack alignment="leading" spacing={2}>
    <Text font="caption">{progressLabel}</Text>
    <Text font="caption2" foregroundStyle="systemGray">{String(progress)+'%'}</Text>
   </VStack>:null}
  </Section>,
  homeTab==='home'?<Section title="搜索">
   <HStack spacing={8}>
    <TextField title="🔍 搜索关键词" value={query} onChanged={setQuery}/>
    {/* ✕ = 放弃当前搜索：清关键词、清模式、回到「搜索」段。 */}
    <Button title="✕" buttonStyle="bordered" action={()=>{setQuery('');setMode(null);setNotice('');setHomePick(false);setHomeTab('home')}}/>
   </HStack>
   {/* 搜索进行中：刷新 / 搜索 / 全源搜索 / 换源 四个键整体消失（进度与停止在顶部「工作台」段，
        四段都能看见）。这四个键在搜索期间本来全是 disabled，摆着只会让人反复去点。 */}
   {busy.result?null:<HStack spacing={8}>
    {/* 刷新 = 丢掉当前搜索上下文，重新拉首页分类。 */}
    <Button title="🔄 刷新" buttonStyle="bordered" disabled={busy.browse||!!syncProg} action={()=>{setMode(null);setNotice('');setHomeTab('home');void task('browse',browse)}}/>
    {/* 同步源文件期间这四个键一律灰掉，一律显示自己的名字。
        以前写成「同步中…」×3：三个一模一样的按钮并排，既看不出哪个是搜索、也像是坏了。
        为什么在等，顶上那行「⏳ 正在同步源文件 408/689」已经说清楚了。 */}
    <Button title="搜索" buttonStyle="bordered" disabled={!!syncProg} action={()=>{setHomePick(false);void task('result',search)}}/>
    <Button title="全源搜索" buttonStyle="bordered" disabled={!!syncProg} action={()=>{setHomePick(false);void task('result',crossSearch)}}/>
    {/* 换源：不切 Tab —— TabView 的选中在按钮动作里改不动（赋 tabSel 无效，
        再试 setStage + tabSel 也无效，真机表现是「没跳过去，但列表被展开了」）。
        那就把源列表就地摊在这一段里：点完不用换页，选完就地收起，人还在原来的搜索框上。 */}
    <Button title={homePick?'收起':'换源'} buttonStyle="bordered" disabled={!!syncProg} action={()=>{
     setLibFilter('')
     setHomePick(!homePick)
     pushDiag(homePick?'换源：收起源列表':'换源：在「搜索」段就地展开源列表')
    }}/>
   </HStack>}
   {/* 就地换源列表：全部源一次摊开（点「换源」就是要挑，截断反而要人猜剩下在哪）。
        几百个源会先画一会儿，但过滤框就在第一行，输两个字立刻收窄。 */}
   {homePick&&!busy.result?<VStack alignment="leading" spacing={6}>
    <Text font="caption2" foregroundStyle="systemGray">{'当前源：'+source.name}</Text>
    <TextField title="按名称过滤源" value={libFilter} onChanged={setLibFilter}/>
    {homePickShown.map(s=><Button key={s.file} title={(source.file===s.file?'✓ ':'')+s.name} buttonStyle="bordered" disabled={busy.lib} action={()=>pickHomeSource(s)}/>)}
    <Text font="caption2" foregroundStyle="systemGray">
     {'共 '+String(filteredSources.length)+' 个源'+(libFilter.trim()?'（已按「'+libFilter.trim()+'」过滤）':'，点名字即切换')}
    </Text>
   </VStack>:null}
  </Section>:null,
  homeTab==='history'?<Section title={'⏱ 观看历史（'+String(historyList.length)+'）'}>
   {historyList.length?<HStack spacing={8}>
    <Button title="🗑 清空历史" buttonStyle="bordered" role="destructive" action={()=>{Storage.set('history',[]);setHistoryList([]);pushDiag('观看历史已清空')}}/>
   </HStack>:null}
   {historyList.length?historyList.slice(0,10).map(h=><HStack key={h.vodId+'-'+String(h.updatedAt)}>
    <Button title={h.title+' · 第'+String(h.epIndex+1)+'集《'+h.epName+'》'} buttonStyle="bordered" disabled={busy.play} action={()=>void task('play',()=>resumeFrom(h))}/>
   </HStack>):<Text font="footnote" foregroundStyle="systemGray">暂无历史记录。</Text>}
  </Section>:null,
  homeTab==='category'?<Section title={'📂 分类（'+String(categories.length)+'）'}>
   {categories.length?<VStack alignment="leading" spacing={8}>
    {chunk(categories,3).map((row,ri)=><HStack key={String(ri)} spacing={8}>
     {row.map((c,ci)=><Button key={String(c.type_id??ci)} buttonStyle="bordered" title={String(c.type_name??'')} disabled={busy.result} action={()=>void task('result',()=>openCategory(c))}/>)}
    </HStack>)}
   </VStack>:<Text font="footnote" foregroundStyle="systemGray">分类为空：先点「🔄 刷新」加载；还不行就到「诊断 → 自检当前源 / 检查源文件」确认源文件是否损毁。</Text>}
  </Section>:null,
  homeTab==='result'?(function(){
   // 两种翻页分工，界面上永远只有一套：
   //  · 全源结果（gsKey 有值 / 没走单源 mode）：所有结果都在内存里，按 RES_PAGE 本地切片翻页；
   //  · 单源搜索/分类（mode!=null）：源自己分页，一次只回一页，用源侧的页码翻页。
   // 之前全源结果既给「显示更多」又给源侧翻页，源侧 pageCount 常是 1 → 翻页点了没反应。
   // 全源搜索（mode.kind==='cross'，含搜索进行中）与缓存的 gsKey 结果都在内存里，
   // 一律本地分页 —— 以前用「!gsKey」判断，搜索途中还没写 gsKey，于是被当成单源结果，
   // 整份结果不分页地铺出来，等搜完才突然变成每页 30 条。
   const local=!!gsKey||(mode!=null&&mode.kind==='cross')
   const total=local?Math.max(1,Math.ceil(items.length/RES_PAGE)):Math.max(1,pageCount)
   const cur=local?Math.min(Math.max(1,resPage),total):Math.min(Math.max(1,page),total)
   const rows=chunk(local?items.slice((cur-1)*RES_PAGE,cur*RES_PAGE):items,2)
   const srcBusy=busy.result&&!local
   const down=srcBusy||(local?cur>=total:cur>=pageCount)
   return <Section title={title+'（'+String(items.length)+'）'}>
   {items.length?<VStack alignment="leading" spacing={12}>
    {rows.map((row,ri)=><HStack key={String(cur)+'-'+String(ri)} alignment="top" spacing={16}>
     {row.map((v,ci)=>{
      // 封面/剧名/源数三块全部定宽：剧名长短不再撑开列宽，也不会把封面挤成不同尺寸
      // （之前整列宽度由最长的那行文字决定，同一排两张封面的显示大小就不一样）。
      const vs=(v as CrossItem).__variants
      const vn=Array.isArray(vs)?vs.length:0
      // 列内居中：剧名按钮与「N 个源」在封面正下方对齐，不会一块靠左一块居中。
      return <VStack key={String(v.vod_id??ri*2+ci)} alignment="center" spacing={4} frame={{width:CARD_W}}>
      {/* 封面框定宽定高：无封面时同样占位，两列卡片不会高低错位。 */}
      {v.vod_pic
       ?<Image imageUrl={String(v.vod_pic)} resizable scaleToFit frame={{width:CARD_W,height:CARD_H}}/>
       :<VStack alignment="center" frame={{width:CARD_W,height:CARD_H}}>
          <Text font="caption" foregroundStyle="systemGray">（无封面）</Text>
         </VStack>}
      {/* 剧名区固定两行高：单行剧名与同排的多行剧名底边对齐，下一排封面不会被顶歪。 */}
      <Button title={shortName(String(v.vod_name??'未命名'))} buttonStyle="bordered" controlSize="small" frame={{width:CARD_W,height:CARD_TITLE_H}} disabled={busy.detail} action={()=>void task('detail',()=>open(v))}/>
      {/* 剧名下面只标「几个源」：来源文件名与集数已挪进详情页，列表只看剧名与可选源数。 */}
      {vn>0?<Text font="caption2" foregroundStyle="systemGray" frame={{width:CARD_W}}>{String(vn)+' 个源'}</Text>:null}
      </VStack>
     })}
    </HStack>)}
    {/* 只有一页就不显示翻页条：点了没反应的分页比没有更让人困惑。 */}
    {total>1?<HStack spacing={8}>
     <Button title="上一页" buttonStyle="bordered" controlSize="small" disabled={srcBusy||cur<=1} action={()=>{
      if(local)setResPage(cur-1)
      else void task('result',()=>loadPage(page-1))
     }}/>
     <Text font="caption" foregroundStyle="systemGray">{'第 '+String(cur)+' / '+String(total)+' 页'}</Text>
     <Button title="下一页" buttonStyle="bordered" controlSize="small" disabled={down} action={()=>{
      if(local)setResPage(cur+1)
      else void task('result',()=>loadPage(page+1))
     }}/>
    </HStack>:null}
   </VStack>:<Text font="footnote" foregroundStyle="systemGray">暂无结果：切到「首页」段搜索，或切到「分类」段选分类。</Text>}
   {gsKey?<VStack alignment="leading" spacing={4}>
    <Text font="caption2" foregroundStyle="systemGray">{'上次全源搜索 '+hhmm(gsAt)+'（同关键词 10 分钟内直接复用，不会再遍历源；结果只在重新搜索时才替换）'}</Text>
    <Button title="🔄 重新搜索（忽略缓存）" buttonStyle="bordered" controlSize="small" disabled={busy.result} action={()=>void task('result',()=>crossSearch(true))}/>
   </VStack>:null}
  </Section>
   })():null
 ]
 const detailView=[
  // 播放时隐藏详情（剧名/简介/返回键），但选集仍显示方便切集；播放器里只剩「收起」负责回列表。
  // 选完源（epFocus）后只留一行「返回 + 剧名」：简介有十几行，留着它选集就得往下滑两屏，
  // 返回入口也不能丢（不然想退回列表只能先点展开换源）。
  !playing&&epFocus?<Section title="详情">
   <HStack spacing={8}>
    <Button title="← 返回" buttonStyle="bordered" controlSize="small" action={back}/>
    <Text font="headline">{String(detail?.vod_name??'')}</Text>
   </HStack>
  </Section>:null,
  !playing&&!epFocus?<Section title="详情">
   <Button title="← 返回" buttonStyle="bordered" action={back}/>
   <HStack>
    {detail&&detail.vod_pic?<Image imageUrl={String(detail.vod_pic)} resizable scaleToFit frame={{width:96,height:132}}/>:null}
    <VStack alignment="leading">
     <Text font="headline">{String(detail?.vod_name??'')}</Text>
     <Text font="caption" foregroundStyle="systemGray">{String(detail?.vod_remarks??'')}</Text>
     <Text font="caption">{String(detail?.vod_content??'')}</Text>
    </VStack>
   </HStack>
  </Section>:null,
  // 源站列表：同一部剧可能在几十个源站都有。同名合并进来时这里是「选择源站」，
  // 选过之后变成「换源」；✓ 标出当前正在用的源站。默认只露 8 个 + 折叠展开，
  // 全量平铺会占满整屏、把选集挤到看不见。播放中隐藏（换源等于换一条流）。
  // 选完源进入「看选集」状态后，源站列表收成一行：想换源再点一下就展开。
  !playing&&epFocus&&variants.length>1?<Section title="换源">
   <HStack spacing={8}>
    <Text font="caption" foregroundStyle="systemGray">{'当前：'+String(detailSource.name??'')+'（'+String(variants.length)+' 个源站）'}</Text>
    <Button title="展开换源" buttonStyle="bordered" controlSize="small" disabled={busy.play} action={()=>setEpFocus(false)}/>
   </HStack>
  </Section>:null,
  !playing&&!epFocus&&variants.length>1?(function(){
   const keyOf=(v:any)=>String(v.file)+'|'+String(v.item?.vod_id)
   // 待选源站时一个源都还没用过：不能拿上一个页面残留的 detailSource 冒充「当前」。
   const curKey=pickPending?'':String(detailSource.file)+'|'+String(detail?.vod_id)
   const list=srcStations()
   const shown=vsOpen?list:list.slice(0,8)
   return <Section title={(pickPending?'选择源站（':'换源（')+String(list.length)+(pickPending?' 个）':' 个源站）')}>
    <Text font="caption" foregroundStyle="systemGray">{pickPending
      ?'点一个源站，才去它那里取详情和选集（★ 是置顶源，排最前；其余按上次搜索的连通速度排序）。等着的那个迟迟不回，直接点下一个就行，不用等它超时。'
      :'当前：'+String(detailSource.name??'')+'（★ 是置顶源，排最前；其余按上次搜索的连通速度排序）。'}</Text>
    <VStack alignment="leading" spacing={6}>
     {chunk(shown,2).map((row,ri)=><HStack key={'vs'+String(ri)} spacing={8}>
      {row.map(x=>{
       const cur=keyOf(x.v)===curKey
       // 仅详情站（why=detail）不是坏源，别打 ✕ —— 它只是不提供搜索，详情照样能开。
       const dead=capsView[x.v.file]?.searchable===false&&capsView[x.v.file]?.why!=='detail'
       // 耗时放在按钮后面：既看得出排序依据，也不至于把站名挤掉。
       const msTxt=x.ms<1e9?((x.ms/1000).toFixed(1)+'s'):''
       return <HStack key={keyOf(x.v)} spacing={4}>
        <Button title={(cur?'✓ ':'')+x.nm+(dead?' ✕':'')} buttonStyle="bordered" controlSize="small" frame={{width:146}} disabled={busy.play} action={()=>{if(cur)return;void taskDetail(()=>openVariant(x.v))}}/>
        {msTxt?<Text font="caption2" foregroundStyle="systemGray" frame={{width:34}}>{msTxt}</Text>:null}
       </HStack>
      })}
     </HStack>)}
    </VStack>
    {list.length>8?<Button title={vsOpen?'收起（只留 8 个）':'展开全部 '+String(list.length)+' 个站'} buttonStyle="bordered" controlSize="small" action={()=>setVsOpen(!vsOpen)}/>:null}
   </Section>
  })():null,
  pickPending?null:<Section title={'选集'+(playEp?' · 当前播放：'+playEp:'')}>
   {/* 详情超时/失败直接写在选集区顶上：这里正是用户等着出选集的地方。
        12 秒只给橙色「仍在等待」，30 秒才转红报超时。 */}
   {!detailErr&&detailWait?<Text font="footnote" foregroundStyle="systemOrange">{detailWait}</Text>:null}
   {detailErr?<Text font="footnote" foregroundStyle="systemRed">{detailErr}</Text>:null}
   {!detailErr&&!episodes.length?<Text font="footnote" foregroundStyle="systemRed">该源没有返回选集，无法播放。换一个来源的同一部剧，或到「诊断」看详情日志。</Text>:null}
   {/* 线路选择：只有 1 条时不占一整行按钮，改一行说明；多条时 3 列定宽，选中态高亮。 */}
   {flags.length>1?<VStack alignment="leading" spacing={6}>
    <Text font="caption" foregroundStyle="systemGray">播放线路（直链的排在前面，点选切换）</Text>
    {chunk(flags,3).map((row,ri)=><HStack key={'line'+String(ri)} spacing={8}>
     {row.map(f=><Button key={f} title={(f===line?'✓ ':'')+lineLabel(f,flags.indexOf(f))+(flagStat[f]?.r===1?' 直链':'')} buttonStyle="bordered" controlSize="small" frame={{width:104}} disabled={busy.play} action={()=>{setLine(f);setEpPage(1)}}/>)}
    </HStack>)}
    {/* 当前线路成色：直链比例低说明这条线路得靠源站现场解析，最容易「点开没反应」。 */}
    {curStat.total>0?<Text font="caption2" foregroundStyle={curStat.r>=1?'systemGreen':'systemGray'}>
     {'当前线路 '+String(curStat.ok)+'/'+String(curStat.total)+' 集本身是视频直链'+(curStat.r>=1?'，播放最稳':'，其余要靠源站现场解析，播不出来就换带「直链」的线路')}
    </Text>:null}
    {/* 线路标识被压成「线路N」时，原始值在这里回显，方便对照诊断。 */}
    {lineLabel(line,Math.max(0,flags.indexOf(line)))!==line?<Text font="caption2" foregroundStyle="systemGray">{'当前线路标识：'+String(line).slice(0,60)}</Text>:null}
   </VStack>:(flags.length?<Text font="caption" foregroundStyle="systemGray">{'播放线路：'+lineLabel(flags[0],0)}</Text>:null)}
   {/* 没有播放地址的集：点了必然报错，明说一句，别让人以为按钮坏了。 */}
   {epNoUrl>0?<Text font="footnote" foregroundStyle="systemOrange">{'另有 '+String(epNoUrl)+' 集源站没给播放地址，无法播放，已略过。'}</Text>:null}
   {usable.length?<VStack alignment="leading" spacing={8}>
    {chunk(shownLimited,EP_COLS).map((row,ri)=><HStack key={'ep'+String(ri)} spacing={8}>
     {row.map((e,ci)=><Button key={e.flag+'-'+String(ri*EP_COLS+ci)} buttonStyle="bordered" controlSize="small" title={shownLabels[ri*EP_COLS+ci]} frame={{width:EP_W}} disabled={busy.play} action={()=>{
      // 传整条可用列表：播放时才能在几条线路之间对照同一集。
      void task('play',()=>play(detailSource,usable,usable.indexOf(e),String(detail?.vod_name??''),0,String(detail?.vod_id??'')))
      // 集数多时选集在很下面，播起来后画面在顶部看不到 —— 点击像没反应。
      // List 没有 ScrollViewReader，换 key 重建即回到顶部（正好是播放器）。
      setListEpoch(listEpoch+1)
     }}/>)}
     {/* 末行补位：最后一行少几集时不让剩下的按钮被拉宽，整列保持对齐。 */}
     {Array.from({length:EP_COLS-row.length}).map((_,k)=><Text key={'pad'+String(ri)+'_'+String(k)} font="caption" frame={{width:EP_W}}>{' '}</Text>)}
    </HStack>)}
    {/* 翻页：每页 EP_PAGE 集，页码夹在中间，翻到哪页都只渲染一页按钮。 */}
    {epPageCount>1?<HStack spacing={8}>
     <Button title="上一页" buttonStyle="bordered" controlSize="small" disabled={busy.play||epPageSafe<=1} action={()=>setEpPage(epPageSafe-1)}/>
     <Text font="caption" foregroundStyle="systemGray">{'第 '+String(epPageSafe)+' / '+String(epPageCount)+' 页 · 共 '+String(shown.length)+' 集'}</Text>
     <Button title="下一页" buttonStyle="bordered" controlSize="small" disabled={busy.play||epPageSafe>=epPageCount} action={()=>setEpPage(epPageSafe+1)}/>
    </HStack>:null}
   </VStack>:null}
  </Section>
 ]
 // 导入源文件：选文件 → 解析（.json 订阅可能展开成几十个源）→ 自动比对去重 → 落盘。
 // 和「导入链接」共用同一个「导入」按钮（点开先选方式）。
 const importPickedFiles=async()=>{
  setProgress(0);setProgressLabel('准备导入…')
  const picked=await importSources((done,total,name)=>{
   setProgress(Math.round((done/total)*100))
   setProgressLabel('读取 '+String(done)+'/'+String(total)+'（'+name+'）')
  })
  if(!picked.length){setProgress(null);setProgressLabel('');pushDiag('没有选中可导入的源文件（.py/.js/.json）');return}
  // .py / .js 原样落盘；.json 订阅先展开（一份文件可能含上百个站点）。
  const entries:any[]=[]
  let jsonFiles=0
  let jsonEntryCount=0
  let expanded=0
  for(const f of picked){
   if(/\.json$/i.test(f.name)){
    jsonFiles++
    setProgressLabel('展开 JSON 订阅（'+f.name+'）…')
    const list=await jsonEntries(f.name,f.body)
    jsonEntryCount+=list.length
    if(list.length>1)expanded+=list.length
    entries.push(...list)
   }else entries.push(f)
  }
  setProgressLabel('比对并写入 '+String(entries.length)+' 个源…')
  const st=await saveSources(entries,(d,t)=>{setProgress(Math.round((d/Math.max(1,t))*100));setProgressLabel('比对并写入 '+String(d)+'/'+String(t)+' 个源…')})
  setProgress(100)
  setProgressLabel('完成：'+importSummary(st))
  if(st.files.length)setSource(st.files[st.files.length-1])
  setTimeout(()=>{setProgress(null);setProgressLabel('')},1500)
  pushDiag('导入完成：'+importSummary(st))
  pushDiag('源已就绪，可直接浏览首页或搜索')
  if(jsonFiles)pushDiag('JSON 订阅：'+String(jsonFiles)+' 份文件解析出 '+String(jsonEntryCount)+' 个条目'+(expanded?'（展开为 '+String(expanded)+' 个源）':''))
 }
 // 链接输入框的自动导入：输入/粘贴停下 1.2 秒、且每一段都像 http 链接，
 // 就直接开始导入（不用再点按钮）。不像链接时什么都不做，让用户继续填。
 const onLinkChange=(v:string)=>{
  setImportUrl(v)
  if(linkTimer.current)clearTimeout(linkTimer.current)
  const text=String(v??'').trim()
  if(!text)return
  linkTimer.current=setTimeout(()=>{
   const parts=text.split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean)
   const ok=parts.length>0&&parts.every(p=>/^https?:\/\/\S+\.\S+/i.test(p))
   if(!ok)return
   setLinkOpen(false)
   setImportUrl('')
   void task('lib',()=>importFromLinks(parts))
  },1200)
 }
 // 切换当前源（源库页里点源名）：留在源库，只把列表收起来。
 // 不切 Tab：TabView 的选中在按钮动作里改不动，别假装切了。
 function pickSource(s:Source){
  setSource(s);setHistory([]);clearList();setMode(null)
  // 选完就收起「全部源」列表：勾完还留在一屏源名里，得再找一次列表在哪。
  setLibExpanded(false)
  setNotice('已切到 '+s.name+'。点「搜索」或「全源搜索」就能搜这个源')
  pushDiag('已切到 '+s.name)
 }
 // 「搜索」段就地换源：选完立刻收起列表，再重建 List 回顶部 ——
 // 人不用换页，眼前还是那个搜索框，关键词也还在。
 function pickHomeSource(s:Source){
  setSource(s);setHistory([]);clearList();setMode(null)
  setHomePick(false);setLibFilter('')
  setHomeTab('home');setListEpoch(listEpoch+1)
  setNotice('已切到 '+s.name+'。填关键词就能搜这个源')
  pushDiag('已切到 '+s.name+'（搜索段就地换源）')
 }
 const libView=[
  <Section title={'源库（'+String(sources.length)+'）'+(pinsLive?'· 置顶 '+String(pinsLive):'')}>
   {/* 一排七个按钮会挤成两行、还让「全删」和「展开」长得很像。现在只留三件事：
        导入（最常用）、列表展开、整理（低频与破坏性操作全收进去）。 */}
   <HStack spacing={6}>
    <Button title="导入" buttonStyle="bordered" disabled={busy.lib} action={()=>setImportMenu(true)}/>
    <Button title={libExpanded?'▼收起列表':'▶全部源'} buttonStyle="bordered" action={()=>setLibExpanded(!libExpanded)}/>
    <Button title={libTools?'▲整理':'▼整理'} buttonStyle="bordered" action={()=>setLibTools(!libTools)}/>
   </HStack>
   {/* 只留「当前源」一行：切换源统一走「▶全部源」展开后的列表。
        这里原来还摆 8 个源名按钮 + 一句说明，和展开列表是两份一样的源名，
        还把这页顶得很长 —— 删掉，选源只有一处入口。 */}
   <Text font="caption" foregroundStyle="systemGray">{'当前源：'+source.name}</Text>
   {/* 导入/清理的进度贴在按钮下面：原先只挂在列表末尾，源一多就得滑到底才看得见，
        导入时等于「点了没反应」。这里给到具体步骤：读到第几个文件、展开到第几条、写入几个源。
        只认 busy.lib：搜索进度归「工作台」段里那一行，跑到源库页不该冒出搜索进度。 */}
   {progress!==null&&busy.lib?<VStack alignment="leading" spacing={2}>
    <Text font="caption" foregroundStyle="systemOrange">{'⏳ '+progressLabel}</Text>
    <Text font="caption2" foregroundStyle="systemGray">{String(progress)+'%'}</Text>
   </VStack>:null}
   {/* 整理：去重 / 重置标记 / 全删。全是低频且不可逆的操作，
        平时收起来，展开后每个都还是走确认弹窗。
        以前拆成两行（第二行只有「全删」），看着像漏了一个按钮；现在挤成一行 ——
        文案压到 2-4 字一行放得下。 */}
   {libTools?<HStack spacing={6}>
    {/* 坏源入口从顶部行内挪到这里：顶上只留三键，清理类的都收进「整理」。 */}
    {badSrcCount>0?<Button title={'坏源'+String(badSrcCount)} buttonStyle="bordered" role="destructive" disabled={busy.lib} action={()=>setDelBad(true)}/>:null}
    {userSourceCount>1?<Button title="去重" buttonStyle="bordered" role="destructive" disabled={busy.lib} action={()=>setDelDup(true)}/>:null}
    <Button title="重置标记" buttonStyle="bordered" disabled={busy.lib} action={()=>{
     saveCaps({});crumbDone();pushDiag('已重置所有源的可搜性标记')
    }}/>
    {userSourceCount>0?<Button title="全删" buttonStyle="bordered" role="destructive" disabled={busy.lib} action={()=>setDelAll(true)}/>:null}
   </HStack>:null}
   {/* 链接导入：只在点了「导入 → 导入链接」后才出现输入框，填完自动导入，
        平时不占位置。订阅地址、CMS 订阅直链、单份 v2 .json 地址都能填，
        多行 = 一次导入多个。 */}
   {linkOpen?<VStack spacing={4}>
    <TextField title="订阅/源链接（可多行）" value={importUrl} onChanged={onLinkChange}/>
    <HStack spacing={6}>
     <Text font="caption2" foregroundStyle="systemGray">填好后自动开始导入，不用再点按钮</Text>
     <Spacer/>
     <Button title="取消" buttonStyle="bordered" action={()=>{if(linkTimer.current)clearTimeout(linkTimer.current);setLinkOpen(false);setImportUrl('')}}/>
    </HStack>
   </VStack>:null}
   {libExpanded?<VStack spacing={4}>
    <TextField title="按名称过滤源" value={libFilter} onChanged={setLibFilter}/>
    {/* 置顶是「多选」：点一次置顶、再点取消，置顶的排到列表最前并带 ★。
        放在最左边，因为它比「删除」更常用、误触也不会丢东西。 */}
    {libShown.map(s=><HStack key={s.file}>
     <Button title={pinRank(s.file)<999?'★':'☆'} buttonStyle="bordered" controlSize="small" frame={{width:36}} disabled={busy.lib} action={()=>togglePin(s.file)}/>
     <Button title={(source.file===s.file?'✓ ':'')+s.name+(capsView[s.file]?.searchable===false?(capsView[s.file]?.why==='detail'?'（仅详情）':'（不可搜）'):'')} buttonStyle="bordered" disabled={busy.lib} action={()=>pickSource(s)}/>
     <Button title="删除" buttonStyle="bordered" role="destructive" disabled={busy.lib} action={()=>setDelTarget(s)}/>
    </HStack>)}
    {libMore>0?<Text font="caption" foregroundStyle="systemGray">{'还有 '+String(libMore)+' 条未显示（一次最多列 '+String(LIB_MAX)+' 条），用上面的过滤框缩小范围'}</Text>:null}
    <Text font="caption" foregroundStyle="systemGray">{'★ = 置顶（可置顶多个，按置顶先后排）：全源搜索会先搜它们，结果里的源站列表也把它们排最前。'}</Text>
    <Text font="caption" foregroundStyle="systemGray">{'当前：'+source.name+'。导入的 .py / .js 会在本机执行，.json 订阅会展开成多个源，仅导入可信文件。'}</Text>
   </VStack>:null}
  </Section>
 ]
 // 请求头模块：独立页面，底部导航进入。
 // 请求头与代理本来分成两节，可保存按钮只在第二节 —— 改完 UA 不点下面的「保存设置」
 // 等于没改，而第一节又没有任何可点的东西。合成一节，一个按钮保存全部。
 const reqView=[
  <Section title="请求与代理">
   <Picker title="代理策略" pickerStyle="segmented" value={proxyMode} onChanged={setProxyMode}>
    <Text tag="auto">自动</Text>
    <Text tag="direct">直连</Text>
    <Text tag="proxy">代理</Text>
   </Picker>
   <TextField title="代理地址（如 http://127.0.0.1:1087）" value={proxyUrl} onChanged={setProxyUrl}/>
   <TextField title="User-Agent（留空用源默认）" value={ua} onChanged={setUa}/>
   <TextField title="Referer（留空用源默认）" value={referer} onChanged={setReferer}/>
   <Button title="保存设置" buttonStyle="bordered" action={()=>{
    Storage.set('http',{ua:ua.trim(),referer:referer.trim(),proxyUrl:proxyUrl.trim(),proxyMode})
    pushDiag('设置已保存：代理 '+proxyMode+(proxyUrl.trim()?'（'+proxyUrl.trim()+'）':'（未填地址）'))
   }}/>
   <Text font="caption2" foregroundStyle="systemGray">「自动」= 先直连，直连失败的源再用代理补一轮；改完记得点保存。</Text>
  </Section>
 ]
 // 诊断模块：所有运行日志（操作记录 + 自检 + Python 日志）集中在这里。
 const diagView=[
  <Section title="诊断">
   <Text font="caption" foregroundStyle="systemGray">{'当前源：'+source.name}</Text>
   <HStack spacing={8}>
    <Button title={busy.lib?'自检中…':'自检当前源'} buttonStyle="bordered" disabled={busy.lib} action={()=>void task('lib',selfCheck)}/>
    <Button title={busy.lib?'检查中…':'检查源文件'} buttonStyle="bordered" disabled={busy.lib} action={()=>void task('lib',checkSourceFiles)}/>
   </HStack>
  </Section>,
  <Section title="运行日志">
   {/* 界面只留「最近几条关键记录」当个进度感；批次明细、耗时构成、Python 调用这些细节
        一律只进日志文件 —— 手机上翻几十行日志既看不懂也占屏。 */}
   <HStack spacing={8}>
    <Button title={logTip?'收起位置':'日志位置'} buttonStyle="bordered" action={()=>{setLogTip(!logTip);showLogPath()}}/>
    <Button title="清空" buttonStyle="bordered" role="destructive" disabled={!diagAll.length} action={clearDiag}/>
   </HStack>
   {/* 只给「主界面怎么点进去」：沙盒绝对路径（/var/mobile/Containers/...）用户根本走不到，
        写在界面上只会让人以为要去输地址。 */}
   {logTip?<Text font="caption">Scripting 主界面 → 更多 → 浏览应用文件 → App 根目录 → Documents → VideoHub → logs</Text>:null}
   {diagLog.slice(0,4).map((l,i)=>{
    // 错误/失败/超时这类用红色，其余常规条目保持默认色。
    const bad=/错误|失败|异常|超时|Error|Exception|timeout|403|502/i.test(l)
    // 每行压到 60 字：一屏能同时看到「最近发生了什么」，原文在日志文件里。
    const shown=l.length<=60?l:l.slice(0,60)+'…'
    return <Text key={String(i)} font="caption" foregroundStyle={bad?'systemRed':'systemPrimary'}>{shown}</Text>
   })}
   {!diagLog.length?<Text font="caption" foregroundStyle="systemGray">（最近没有需要留意的记录；完整日志在文件里）</Text>:null}
  </Section>,
  <Section title="版本">
   <Text font="caption">{'VideoHub 工作台 '+VER_TAG}</Text>
   {/* 版本页只写本版改动，历史看 CHANGELOG。
        注意：JSX 文本里的 { } 是表达式容器，说明文字一律放进字符串里，
        否则首屏会去求值不存在的变量、整页黑屏（真机）。 */}
   <VStack alignment="leading" spacing={3}>
    <Text font="caption2" foregroundStyle="systemGray">· 首版：第一个对外发布版本，版本号 1.0.0。</Text>
    <Text font="caption2" foregroundStyle="systemGray">· 能做什么：导入源；按当前源搜索、全源搜索（同名剧合并成一条，可展开换源）；选集与原生播放；代理与请求头；诊断与运行日志</Text>
    <Text font="caption2" foregroundStyle="systemGray">· 怎么上手：用法见下方「使用说明」；装好先看一遍「开始前请先看这一段」，遇到问题看「诊断」的最近记录，完整日志点「日志位置」</Text>
   </VStack>
  </Section>,
  <Section title="使用说明">
   <Text font="caption">· 导入：源库「导入」→ 文件或链接（订阅会展开成多个源）。覆盖安装不丢。</Text>
   <Text font="caption">· 换源：搜索段点「换源」，点名字即切换、选完自动收起（✓ 是当前源）；也可在源库「▶全部源」里点。</Text>
   <Text font="caption">· 搜索：「搜索」只搜当前这一个源；「全源搜索」跑全部源并合并同名剧（源库点 ☆ 置顶的源会先搜、源站列表也排最前）。搜索时可点「停止」；同关键词 10 分钟内秒回。</Text>
   <Text font="caption">· 播放：点剧名 → 勾选源站 → 选集；慢源会先提示「仍在等待」，迟迟不出才报超时。</Text>
   <Text font="caption">· 代理：请求页填地址，策略「自动」= 直连失败再走代理。排查用诊断页自检，详细日志点「日志位置」。</Text>
  </Section>,
 ]
 // 首次安装 / 每次覆盖更新后的提醒页：只讲一件最容易被卡住的事 ——
 // 启动时如果出现「正在下载文件」，不要等，重启 Scripting 后把 sources 文件夹删掉再打开。
 // 默认盖住「首页」模块（不挡详情/播放），点「我知道了」按版本记一次；
 // 点「稍后」不写标记，下次启动还会出现。
 const guideView=[
  <Section title="开始前请先看这一段">
   <Text font="headline">{'首次安装，以及每次覆盖更新后，都会出现这一页'}</Text>
   <Text font="caption">{'打开脚本后如果看到「正在下载文件」的提示：不要等它下载完。按下面四步处理，源不会丢。'}</Text>
   <VStack alignment="leading" spacing={5}>
    <Text font="caption">{'1. 直接重启 Scripting 软件（从后台划掉，再重新打开）。'}</Text>
    <Text font="caption">{'2. 打开 更多 → 浏览应用文件 → iCloud → Documents → Scripts → VideoHub-Demo。'}</Text>
    <Text font="caption">{'3. 把里面的 sources 文件夹删除。'}</Text>
    <Text font="caption">{'4. 重新打开本脚本，就正常了（源会自动补回来，不用重新导入）。'}</Text>
   </VStack>
   <Text font="caption2" foregroundStyle="systemGray">{'为什么要这样：覆盖更新后 Scripting 会尝试重新下载脚本目录里的文件，卡在下载时源文件是缺的，搜索会全部失败。删掉 sources 再打开，脚本会从自己的存档把源同步回去。'}</Text>
   {syncProg?<Text font="caption" foregroundStyle="systemOrange">{'⏳ 启动同步：'+String(syncProg.done)+'/'+String(syncProg.total)+'（这一步在本脚本内完成，与上面的下载提示无关）'}</Text>:null}
   <HStack spacing={8}>
    <Button title="我知道了" buttonStyle="bordered" action={()=>{
     try{Storage.set('seenVer',VER)}catch(e){}
     setGuideOn(false)
     pushDiag('已阅读更新提醒（'+VER_TAG+'）')
    }}/>
    <Button title="稍后（下次启动再提示）" buttonStyle="bordered" action={()=>{setGuideOn(false);pushDiag('更新提醒：用户选择稍后，下次启动再提示')}}/>
   </HStack>
  </Section>
 ]
 // TabView 选中用 useObservable（Scripting 官方推荐给 TabView 的方式，.value 赋值会触发刷新）。
 const tabSel=useObservable<string>(stage==='detail'?'home':stage)
 // stage 变化时同步 TabView 选中。detail 不是独立 tab（详情/播放在 home tab 内渲染），
 // 映射回 home，否则 tabSel='detail' 找不到 Tab，AVPlayerView 被卸载、PiP 失效。
 useEffect(()=>{try{tabSel.value=stage==='detail'?'home':stage}catch(e){}},[stage])
 const topJump=homeTab==='result'&&stage==='home'&&!playing&&items.length>8
 return <TabView selection={tabSel}>
  <Tab title="首页" systemImage="house" value="home">
   <NavigationStack>
   <ZStack alignment="bottomTrailing">
    <List key={'vhList'+String(listEpoch)} navigationTitle="VideoHub 工作台" navigationBarTitleDisplayMode="inline" toolbar={{cancellationAction:<Button title="关闭" buttonStyle="bordered" action={dismiss}/>}}>
     {playingView}
     {/* detailView 内部已处理：播放时只显示选集、隐藏详情。 */}
     {stage==='detail'?detailView:(guideOn?guideView:browseView)}
    </List>
    {/* 结果一多就要一路滑回顶部；右下角常驻一个浮钮，点它重建 List 直接回到最上方。 */}
    {topJump?<VStack alignment="trailing" padding={16}>
     <Button title="▲ 顶部" buttonStyle="bordered" controlSize="small" action={()=>setListEpoch(listEpoch+1)}/>
    </VStack>:null}
   </ZStack>
   </NavigationStack>
  </Tab>
  <Tab title="源库" systemImage="square.stack.3d.up" value="lib">
   <NavigationStack>
   <List navigationTitle="源库" navigationBarTitleDisplayMode="inline"
     confirmationDialog={{
      // 一个 List 只能挂一个 confirmationDialog：导入 / 删一个 / 全删 / 清重复共用它，
      // 由 delTarget、delAll、delDup 决定这次是哪一个（Scripting 没有多弹窗叠加）。
      title:delBad?'清理坏源':(delDup?'清理重复源':(delAll?'彻底删除全部源':(delTarget?'彻底删除源':'导入源'))),
      isPresented:importMenu||delTarget!==null||delAll||delDup||delBad,
      onChanged:(v:boolean)=>{if(!v){setImportMenu(false);setDelTarget(null);setDelAll(false);setDelDup(false);setDelBad(false)}},
      actions:delBad?
       <VStack spacing={8}>
        <Button title={'删除 '+String(badSrcCount)+' 个编译不过的源（连文件一起）'} buttonStyle="bordered" role="destructive" action={()=>{
         setDelBad(false);void task('lib',purgeBadSources)
        }}/>
        <Button title="取消" buttonStyle="bordered" action={()=>setDelBad(false)}/>
       </VStack>
       :delDup?
       <VStack spacing={8}>
        <Button title="按内容比对，每组只留一条，其余连文件删掉" buttonStyle="bordered" role="destructive" action={()=>{
         setDelDup(false);void task('lib',purgeDupSources)
        }}/>
        <Button title="取消" buttonStyle="bordered" action={()=>setDelDup(false)}/>
       </VStack>
       :delAll?
       <VStack spacing={8}>
        <Button title={'删除全部 '+String(userSourceCount)+' 个源的文件与备份'} buttonStyle="bordered" role="destructive" action={()=>{
         setDelAll(false);void task('lib',purgeAllSources)
        }}/>
        <Button title="取消" buttonStyle="bordered" action={()=>setDelAll(false)}/>
       </VStack>
       :delTarget?
       <VStack spacing={8}>
        <Button title={'删除「'+String(delTarget.name)+'」的文件与备份'} buttonStyle="bordered" role="destructive" action={()=>{
         const t=delTarget;setDelTarget(null);if(t)void task('lib',()=>purgeSource(t))
        }}/>
        <Button title="取消" buttonStyle="bordered" action={()=>setDelTarget(null)}/>
       </VStack>
       :
       <VStack spacing={8}>
        <Button title="导入源文件（.py/.js/.json）" buttonStyle="bordered" action={()=>{setImportMenu(false);void task('lib',importPickedFiles)}}/>
        <Button title="导入链接（订阅/v2 源）" buttonStyle="bordered" action={()=>{
         setImportMenu(false)
         // 这里只负责把输入框呼出来：链接填好后由 onLinkChange 自动开始导入。
         setImportUrl('')
         setLinkOpen(true)
        }}/>
       </VStack>
     }}>
    {libView}
   </List>
   </NavigationStack>
  </Tab>
  <Tab title="请求" systemImage="globe" value="req">
   <NavigationStack>
   <List navigationTitle="请求头" navigationBarTitleDisplayMode="inline">
    {reqView}
   </List>
   </NavigationStack>
  </Tab>
  <Tab title="诊断" systemImage="stethoscope" value="diag">
   <NavigationStack>
   <List navigationTitle="诊断" navigationBarTitleDisplayMode="inline">
    {diagView}
   </List>
   </NavigationStack>
  </Tab>
 </TabView>
}
async function run(){try{
 // modalPresentationStyle 默认 pageSheet（半屏，下滑直接退出脚本）；
 // 改成 fullScreen 全屏进入主界面，下滑不再误退出。
 await Navigation.present({element:<App/>,modalPresentationStyle:'fullScreen'})
}finally{Script.exit()}}void run()
