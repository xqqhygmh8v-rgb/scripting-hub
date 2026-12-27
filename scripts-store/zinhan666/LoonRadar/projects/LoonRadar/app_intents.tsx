// Loon 面板 app_intents.tsx — 小组件按钮动作
import { AppIntentManager, AppIntentProtocol, Widget } from 'scripting'
import { measureSelected, measureDownload } from './client'
import { chooseData620, resume610, finishLight549, noteTap, queue532, recordProbe } from './lifecycle'
import { refreshIP, refreshZone } from './platforms'
import { capture532, fastNext, manualBase, refreshBoard } from './snapshots'
import { begin527, end527 } from './storage'
import { chooseScope, flowScope, savedBoard } from './traffic'


type LightTap549={family:string,slot?:string,stamp?:number,frame?:number}
async function tap(name:string,work:(step:(phase:string)=>void)=>Promise<any>,display?:LightTap549){
 const received=Date.now()
 const tag=Date.now()+'-'+Math.random()
 noteTap(tag,name,'收到点击')
 const owner=begin527()
 let msg='未取得新结果'
 try{
   noteTap(tag,name,'执行中')
   const res=await work(phase=>noteTap(tag,name,phase))
   if(typeof res==='string'&&res)msg=res
 }catch{msg='操作异常，请检查本机 MCP 和授权'}
 finally{end527(owner)}
 // Persist the result before asking for a timeline. Older widgets supply no payload.
 if(name==='下载轻测'&&display?.family){
   try{
     if(!finishLight549(display,tag,received,msg))msg+=' · 尺寸登记失败'
   }catch{msg+=' · 尺寸登记异常'}
 }
 if(name==='IP 检测'&&display?.family&&['systemMedium','systemLarge','systemExtraLargePortrait'].includes(display.family)){
   try{if(!queue532(display.family,name,tag,{...display,ipStart560:received},received))msg+=' · 尺寸登记失败'}
   catch{msg+=' · 尺寸登记异常'}
 }
 if(name!=='基础按钮')fastNext(name==='切换统计范围'?'节点流量':name,name==='IP 检测'?received:0)
 if(name==='节点延迟'&&display?.family&&['systemLarge','systemExtraLargePortrait'].includes(display.family)){
   try{if(!queue532(display.family,name,tag,display,received))msg+=' · 尺寸登记失败'}
   catch{msg+=' · 尺寸登记异常'}
 }
 noteTap(tag,name,'执行结束',msg)
 noteTap(tag,name,'正在请求桌面刷新',msg)
 try{await Widget.reloadAll();noteTap(tag,name,'已请求桌面刷新',msg)}
 catch{noteTap(tag,name,'桌面重载失败',msg)}
}
async function boardAction(switchRange=false){
 const scope=(flowScope()+(switchRange?1:0))%3
 if(switchRange&&!chooseScope(scope))return '切换范围失败'
 const old=savedBoard(scope)?.at
 await refreshBoard(scope)
 const now=savedBoard(scope)?.at
 return now&&now!==old?'排行已更新':'未取得新排行'
}
// Keep the measured fast path. Defer the expensive per-node ranking to the portrait timeline.
async function refresh532(p:{family:string,slot?:string,scope?:number,stamp?:number,frame?:number},source:string){
 const tag=Date.now()+'-'+Math.random()
 noteTap(tag,source,'收到点击')
 let message=''
 try{
   if(source==='切换统计范围'&&!chooseScope((flowScope()+1)%3))message='切换范围失败'
   if(!message){
     if(queue532(p.family,source,tag,p)){
       noteTap(tag,source,'已登记，采集基础快照')
       message=await capture532()
     }else message='登记失败，请检查存储'
   }
 }catch{message='登记异常'}
 noteTap(tag,source,'请求重载',message)
 try{await Widget.reloadAll();noteTap(tag,source,'已请求桌面刷新',message)}
 catch{noteTap(tag,source,'桌面重载失败',message)}
}
export const MediaIntent=AppIntentManager.register({name:'LoonRadar504ShareMedia',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('流媒体分区',()=>refreshZone('media'))})
export const AIIntent=AppIntentManager.register({name:'LoonRadar504ShareAI',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('AI 分区',()=>refreshZone('ai'))})
export const IPRefreshIntent=AppIntentManager.register({name:'LoonRadar504ShareIPRefreshIntent',protocol:AppIntentProtocol.AppIntent,perform:async(p:LightTap549|undefined)=>tap('IP 检测',()=>refreshIP(()=>{},true),p)})
export const RefreshIntent=AppIntentManager.register({name:'LoonRadar504ShareLatencyIntent',protocol:AppIntentProtocol.AppIntent,perform:async(p:LightTap549|undefined)=>tap('节点延迟',()=>measureSelected(),p)})
export const DownloadIntent=AppIntentManager.register({name:'LoonRadar504ShareDownloadIntent',protocol:AppIntentProtocol.AppIntent,perform:async(p:LightTap549|undefined)=>tap('下载轻测',step=>measureDownload(4,step),p)})
export const BaseIntent=AppIntentManager.register({name:'LoonRadar504ShareBase451',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('基础按钮',()=>manualBase())})
export const Base532Intent=AppIntentManager.register({name:'LoonRadar504ShareBase451V532',protocol:AppIntentProtocol.AppIntent,perform:async(p:{family:string,slot?:string,scope?:number,stamp?:number,frame?:number,resume610?:string,standard620?:string})=>{
 if(p?.family==='systemExtraLargePortrait'&&p.standard620){
   await chooseData620(p.slot||'默认',false,()=>Widget.reloadAll(),p.standard620)
   return
 }
 if(p?.family==='systemExtraLargePortrait'&&p.resume610){
   await resume610(p.slot||'默认',p.resume610,()=>Widget.reloadAll())
   return
 }
 return refresh532(p,'基础按钮')
}})
export const RangeIntent=AppIntentManager.register({name:'LoonRadar504shareRange511',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('切换统计范围',()=>boardAction(true))})
export const Range532Intent=AppIntentManager.register({name:'LoonRadar504shareRange511V532',protocol:AppIntentProtocol.AppIntent,perform:async(p:{family:string,slot?:string,scope?:number,stamp?:number,frame?:number})=>refresh532(p,'切换统计范围')})
export const BoardIntent=AppIntentManager.register({name:'LoonRadar504shareBoardStable',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('节点流量',()=>boardAction())})
export const Board532Intent=AppIntentManager.register({name:'LoonRadar504shareBoardStableV532',protocol:AppIntentProtocol.AppIntent,perform:async(p:{family:string,slot?:string,scope?:number,stamp?:number,frame?:number})=>refresh532(p,'节点流量')})

export const PreviousBoard5224=AppIntentManager.register({name:'LoonRadar504shareBoard5224',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('节点流量',()=>boardAction())})

export const PreviousBoard5225=AppIntentManager.register({name:'LoonRadar504shareBoard5225',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('节点流量',()=>boardAction())})

export const PreviousBoard5226=AppIntentManager.register({name:'LoonRadar504shareBoard5226',protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>tap('节点流量',()=>boardAction())})

export const DirectIntent=AppIntentManager.register({
 name:'LoonRadar504ShareDirectActions',protocol:AppIntentProtocol.AppIntent,
 perform:async (p:{action:string})=>{
   switch(p?.action){
    case 'probe':recordProbe();try{await Widget.reloadAll()}catch{}return
    case 'base':return tap('基础按钮',()=>manualBase())
    case 'latency':return tap('节点延迟',()=>measureSelected())
    case 'download':return tap('下载轻测',()=>measureDownload())
    case 'ip':return tap('IP 检测',()=>refreshIP(()=>{},true))
    case 'range':return tap('切换统计范围',()=>boardAction(true))
    case 'board':return tap('节点流量',()=>boardAction())
    case 'ai':return tap('AI 分区',()=>refreshZone('ai'))
    case 'media':return tap('流媒体分区',()=>refreshZone('media'))
   }
 }
})
