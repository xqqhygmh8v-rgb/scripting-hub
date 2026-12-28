import * as Host from 'scripting'
import * as Service from './service'
import { NavigationSession, PageState } from './navigation'
const encode=(value:unknown)=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')
async function startup<T>(stage:string,operation:Promise<T>):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined
 try{return await Promise.race([operation,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error(stage+'等待超过30秒')),30000)})])}
 finally{if(timer)clearTimeout(timer)}
}
async function diagnostic(title:string,stage:string,error:unknown){
 const reason=error instanceof Error?error.message:String(error)
 console.error(`汇率：${title}（${stage}）：${error instanceof Error?error.stack||reason:reason}`)
 try{await Dialog.alert({title,message:`步骤：${stage}\n${reason}\n${title==='原生导航失败'?'将退回兼容网页窗口；子页以网页返回操作，不是原生返回。':'请截图反馈，并检查脚本文件是否完整。'}`})}catch{console.error('错误弹窗展示失败，请查看上述日志')}
}
async function request(action:string,value:unknown):Promise<unknown>{
 switch(action){
  case 'widgetConfig':return Service.readWidget()
  case 'widgetSave':{
   const saved=Service.saveWidget(value)
   try{await Host.Widget.reloadAll()}catch{return {saved,warning:'设置已保存，请稍后手动刷新小组件'}}
   return {saved}
  }
  case 'widgetPreview':
   await Host.Widget.preview({family:'systemSmall',parameters:{options:{'当前设置':'{}'},default:'当前设置'}})
   return true
  case 'widgetRefresh':{
   const config=Service.readWidget(),source=Service.readSettings().source
   const previous=Service.lastDayIssue(config,source)
   const data=await Service.widgetData(config,source,true,true,15000)
   await Host.Widget.reloadAll()
   const result=data.offline?'已请求重载，汇率使用缓存':data.records.length<2?'已请求重载，暂无走势':data.staleTrend?'已请求重载，走势使用缓存':'已获取数据并请求重载'
   return previous?`上次桌面：${previous}。本次${result}`:result
  }
  case 'config':return Service.readConfig()
  case 'save':return Service.saveConfig(value)
  case 'settings':return Service.readSettings()
  case 'saveSettings':{
   const saved=await Service.saveSettings(value)
   // 落盘即确认，不让系统组件重载的耗时或失败影响设置提交顺序。
   void Promise.resolve().then(()=>Host.Widget.reloadAll()).catch(()=>console.warn('小组件未能立即重载'))
   return saved
  }
  case 'latest':return Service.latest(value as string|undefined)
  case 'history':return Service.history(value as Parameters<typeof Service.history>[0])
  case 'intraday':return Service.intraday(value as Parameters<typeof Service.intraday>[0])
  default:throw new Error('不支持的操作')
 }
}
async function run(){
 let stage='读取本地文件',session:NavigationSession|undefined,closed=false
 let fallbackState:PageState|null=null,nativeRunning=true
 const alive=new Set<WebViewController>(),loading=new Map<WebViewController,Promise<void>>()
 const attached=new Set<WebViewController>(),retired=new Set<WebViewController>(),pending=new Map<WebViewController,number>()
 const release=(v:WebViewController)=>{if(!closed&&(attached.has(v)||pending.has(v))){retired.add(v);return}retired.delete(v);v.dispose()}
 const usingView=async<T,>(v:WebViewController,operation:()=>Promise<T>):Promise<T>=>{
  pending.set(v,(pending.get(v)||0)+1)
  try{return await operation()}finally{const n=pending.get(v)!-1;if(n)pending.set(v,n);else pending.delete(v);if(retired.has(v))release(v)}
 }
 const loaders=new Map<string,()=>Promise<void>>(),viewIds=new Map<WebViewController,string>(),appearanceTimers=new Map<WebViewController,ReturnType<typeof setTimeout>>()
 let parts:string[]=[],baseHtml='',safeUi=''
 const escapeScript=(s:string)=>s.replace(/<\/script/gi,'<\\/script')
 const html=(boot:unknown)=>baseHtml.replace('/* 界面入口 */',()=>escapeScript(`window.__exchangeBoot=${encode(boot)};`)+safeUi)
 const dispose=(c:unknown)=>{const v=c as WebViewController;if(alive.delete(v)){loading.delete(v);const timer=appearanceTimers.get(v);if(timer)clearTimeout(timer);appearanceTimers.delete(v);const id=viewIds.get(v);if(id)loaders.delete(id);viewIds.delete(v);release(v)}}
 try{
  parts=await startup(stage,Promise.all(['web/index.html','web/style.css','web/core.js','web/ui.js'].map(f=>FileManager.readAsString(Host.Script.directory+'/'+f))))
  const [template,style,core,ui]=parts
  baseHtml=template.replace('/* 样式入口 */',()=>style).replace('/* 业务入口 */',()=>escapeScript(core))
  safeUi=escapeScript(ui)
  let nativeError:unknown=null,dismiss:(()=>void)|undefined,signalFailure:(error:unknown)=>void=()=>{}
  const failure=new Promise<never>((_,reject)=>{signalFailure=reject});failure.catch(()=>{})
  const fail=(error:unknown)=>{if(nativeError||closed||!nativeRunning)return;nativeError=error;console.error('原生页面错误：'+String(error));dismiss?.();signalFailure(error)}
  const create=(id:string,page:string,state:PageState|null)=>{
   const view=new WebViewController();alive.add(view);viewIds.set(view,id)
   appearanceTimers.set(view,setTimeout(()=>{if(alive.has(view)&&!loading.has(view))fail(new Error(page+'原生页面onAppear等待超过30秒'))},30000))
   // 只创建控制器；等原生视图onAppear后安装桥并loadHTML，不在present前等待根页面加载。
   const load=()=>{
    if(!alive.has(view))return Promise.resolve()
    if(loading.has(view))return loading.get(view)!
    const timer=appearanceTimers.get(view);if(timer)clearTimeout(timer);appearanceTimers.delete(view)
    const ready=(async()=>{
     await startup(page+'安装消息桥',usingView(view,()=>view.addScriptMessageHandler('exchange',(m:{id:number;action:string;value?:unknown})=>{
      if(!alive.has(view)||!session?.pages.has(id))return true
      if(m.action==='navigate'&&!session.isActive(id))return true
      session.handle(id,m.action,m.value).then(value=>({ok:true,value}),e=>{if(m.action==='navigate')fail(e);return {ok:false,error:e instanceof Error?e.message:String(e)}}).then(result=>{
       if(alive.has(view)&&(session?.pages.has(id)||m.action==='navigate'))return usingView(view,()=>view.evaluateJavaScript(`window.__exchangeReply(${encode({id:m.id,...result})})`)).catch(fail)
      }).catch(fail)
      return true
     })))
     if(!alive.has(view))return
     if(!await startup(page+'加载本地页面',usingView(view,()=>view.loadHTML(html({native:true,page,state})))))throw new Error(page+'本地页面加载失败')
    })()
    loading.set(view,ready);ready.catch(fail);return ready
   }
   loaders.set(id,load);return view
  }
  stage='检查原生导航接口'
  for(const [key,value] of Object.entries({Navigation:Host.Navigation,NavigationStack:Host.NavigationStack,VStack:Host.VStack,WebView:Host.WebView,Text:Host.Text,Button:Host.Button,useState:Host.useState,useEffect:Host.useEffect}))if(value==null)throw new Error('当前Scripting缺少 '+key)
  stage='构造原生根页'
  session=new NavigationSession({create,dispose,
   pause:async c=>{await loading.get(c as WebViewController);if(alive.has(c as WebViewController))await startup('暂停原生网页',usingView(c as WebViewController,()=>(c as WebViewController).evaluateJavaScript('window.__exchangePause()')))},
   sync:async(c,state)=>{await loading.get(c as WebViewController);if(alive.has(c as WebViewController))await startup('同步原生网页',usingView(c as WebViewController,()=>(c as WebViewController).evaluateJavaScript(`window.__exchangeResume(${encode(state)})`)))},request})
  const {Navigation,NavigationStack,VStack,WebView,Text,Button,useState,useEffect}=Host
  // pop只撤销业务所有权；原生退出转场仍可持有WebView，卸载后才释放资源。
  function OwnedWebView({controller}:{controller:WebViewController}){
   useEffect(()=>{
    attached.add(controller)
    return ()=>{attached.delete(controller);if(retired.has(controller))release(controller)}
   },[controller])
   return <WebView controller={controller} frame={{maxWidth:'infinity',maxHeight:'infinity'}}/>
  }
  // 每个父页都持有固定Destination组件；isPresented只控制呈现，不替换content。
  function Destination({id}:{id:string|null}){
   return id?<Screen id={id}/>:<Text>正在准备页面…</Text>
  }
  function Screen({id}:{id:string}){
   const [presented,setPresented]=useState(false)
   session!.bind(id,setPresented)
   const record=session!.pages.get(id)
   if(!record)return <Text>页面已关闭</Text>
   const title=record.title,childId=record.child
   return <VStack frame={{maxWidth:'infinity',maxHeight:'infinity'}} navigationTitle={title} navigationBarTitleDisplayMode="inline"
    // 选币页让键盘覆盖列表，末项由网页预留可滚动空间；其他页面保持系统避让。
    ignoresSafeArea={{regions:record.page==='selector'?'all':'container',edges:'bottom'}}
    // 根页工具栏持续归属根页，由系统随导航转场切换；不随isPresented提前拆装。
    toolbar={id==='root'?{
     cancellationAction:<Button title="" systemImage="xmark" action={()=>dismiss?.()}/>,
     primaryAction:<Button title="" systemImage="ellipsis" action={()=>{
      if(!session?.isActive(id))return
      const view=record.controller as WebViewController
      loading.get(view)?.then(()=>{if(alive.has(view)&&session?.isActive(id))return usingView(view,()=>view.evaluateJavaScript('window.__exchangeOpenSettings()'))}).catch(fail)
     }}/>
    } : undefined}
    onAppear={()=>{loaders.get(id)?.().catch(fail)}}
    navigationDestination={{isPresented:presented,onChanged:value=>{if(!value&&session?.pages.get(id)?.child===childId){setPresented(false);if(childId)session.pop(childId).catch(fail)}},content:<Destination id={childId}/>}}>
    <OwnedWebView controller={record.controller as WebViewController}/>
   </VStack>
  }
  function App(){dismiss=Navigation.useDismiss();return <NavigationStack><Screen id="root"/></NavigationStack>}
  stage='展示原生导航'
  // 壳先展示，再在onAppear加载网页；30秒内未出现回调也有可诊断失败，不会永远无反应。
  await Promise.race([Navigation.present({element:<App/>,modalPresentationStyle:'fullScreen'}),failure]);if(nativeError)throw nativeError
 }catch(error){
  nativeRunning=false
  fallbackState=session?.state||null;session?.dispose();session=undefined
  for(const v of [...alive])dispose(v)
  await diagnostic(parts.length?'原生导航失败':'汇率启动失败',stage,error)
  if(parts.length){
   // 回退复用已确认的单WebView路径，不需要任何原生导航导出。保留最近共享业务状态。
   let fallback:WebViewController|undefined
   try{
    stage='创建兼容WebView';fallback=new WebViewController();alive.add(fallback);const view=fallback
    stage='兼容模式安装消息桥'
    await startup(stage,view.addScriptMessageHandler('exchange',(m:{id:number;action:string;value?:unknown})=>{
     request(m.action,m.value).then(value=>({ok:true,value}),e=>({ok:false,error:e instanceof Error?e.message:String(e)})).then(result=>{if(!closed&&alive.has(view))return view.evaluateJavaScript(`window.__exchangeReply(${encode({id:m.id,...result})})`).catch(()=>undefined)})
     return true
    }))
    stage='兼容模式加载本地页面'
    if(!await startup(stage,view.loadHTML(html({native:false,page:'home',state:fallbackState}))))throw new Error('本地页面加载失败')
    stage='展示兼容WebView';await view.present({fullscreen:true})
   }catch(e){await diagnostic('汇率启动失败',stage,e)}finally{if(fallback)dispose(fallback)}
  }
 }finally{closed=true;session?.dispose();for(const v of [...alive])dispose(v);attached.clear();for(const v of [...retired])release(v);Host.Script.exit()}
}
run()
