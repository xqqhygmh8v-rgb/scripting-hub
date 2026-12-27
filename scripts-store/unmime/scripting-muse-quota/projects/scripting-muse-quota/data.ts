export const key="muse.direct.clean.v13"
export type Quota={used:number,at:number,reset:number,plan:string,extra:string,name:string}
export function parse(raw:any):Quota{
  const used=raw.percent_used, at=Date.parse(raw.updated_at),reset=Date.parse(raw.resets_at)
  if(!Number.isFinite(used)||used<0||used>100||!at||!reset||at>Date.now()+300000) throw Error("额度数据异常")
  const label=String(raw.additional_tokens?.left_label??"").trim().replace(/\s*tokens? left$/i,"")
  const m=/^([\d,.]+)\s*([KMBT]?)$/i.exec(label)
  const n=m?Number(m[1].replace(/,/g,""))*10**(" KMBT".indexOf(m[2].toUpperCase())*3):NaN
  const extra=Number.isFinite(n)?(n>=1e8?+(n/1e8).toFixed(8)+"亿":n>=1e4?+(n/1e4).toFixed(4)+"万":String(n))+"词元":label||"待同步"
  return {used,at,reset,extra,plan:raw.plan||"Muse",name:raw.avatar_name||"Muse"}
}
const pad=(n:number)=>String(n).padStart(2,"0")
export function stamp(t:number,full=true){
  const d=new Date(t)
  return (full? (d.getMonth()+1)+"/"+d.getDate()+" ":"")+pad(d.getHours())+":"+pad(d.getMinutes())
}
export function avatarName(values:unknown[]):string{
 for(const value of values){
   if(typeof value!=="string")continue
   const name=value.replace(/[\u200b\u200e\u200f\ufeff]/g,"").trim()
   if(!name||name.length>64||/[\r\n]/.test(name))continue
   const compact=name.replace(/[\s·:：.…_-]+/g,"")
   if(/^(正在|加载|載入|预热|預熱|准备中|連線中|连接中|loading|warmingup|connecting|initializing|startingup)|^(虚拟形象|虛擬形象|头像|頭像|avatar).*(加载中|載入中|loading)/i.test(compact))continue
   if(/^(?:(?:muse|ai)?(?:智能体|智能體|助手|代理|agent|assistant|用户|用戶|user)?(?:的)?(?:虚拟形象|虛擬形象|形象|头像|頭像|avatar|virtualavatar|profilepicture|profileimage)|在线|已连接|设置|菜单|online|connected|settings|menu|more|加载中|loading|智能体|智能體|agent|muse)$/i.test(compact))continue
   if(/^(打开|查看|编辑|切换|open |view |edit |change ).*(头像|形象|avatar|profile)$/i.test(name))continue
   return name
 }
 return ""
}
const identityKey=key+".identity"
function knownName(){return avatarName([Storage.get<string>(identityKey,{shared:true})])}
export function cached(){
 const q=Storage.get<Quota>(key,{shared:true})
 return q?{...q,name:avatarName([q.name,knownName()])||"Muse"}:null
}
// Only inspect attributes in the avatar region. No conversation or profile text.
const collectNames=`
const nodes=Array.from(document.querySelectorAll('[class*="status-avatar"]')).slice(0,8)
const labels=nodes.flatMap(root=>[...root.querySelectorAll(':scope > div[aria-label],[data-avatar-name],div[role="img"][aria-label],img[alt]')]).slice(0,40)
const names=['data-avatar-name','aria-label','alt'].flatMap(k=>labels.map(el=>el.getAttribute(k))).filter(Boolean)
`
const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(()=>resolve(),ms))
// Login only observes the official page. Never run the settings navigation here.
async function signedIn(page:WebViewController){
 try{
   return (await page.evaluateJavaScript(`
if(location.origin!=="https://muse.ai")return false
const dock=document.querySelector('button[data-testid="hatch-dock-more"]')
const avatar=document.querySelector('[class*="status-avatar"] [aria-label]')
const composer=document.querySelector('button[aria-label="附加文件"],button[aria-label="Attach files"],[contenteditable="true"]')
return !!(avatar || (dock && composer))`))===true
 }catch{return false}
}
async function showLogin(page:WebViewController){
 let closed=false
 const presentation=page.present({navigationTitle:"登录后自动返回"}).finally(()=>{closed=true})
 const finished=presentation.then(()=>true)
 while(!closed){
   if(await Promise.race([finished,sleep(450).then(()=>false)]))break
   if(!closed && await signedIn(page)){
     if(!closed)page.dismiss()
     await presentation
     return true
   }
 }
 await presentation
 return signedIn(page)
}
export async function loginPage(){
 const page=new WebViewController({ephemeral:true})
 Storage.set(key+".manual",Date.now(),{shared:true})
 try{
   await page.loadURL(home)
   if(!await showLogin(page)){
     Storage.remove(key+".manual",{shared:true})
     return {q:cached(),msg:"未确认登录，请等 Muse 主页加载后再关闭"}
   }
   let identity=""
   try{
     const raw=await page.evaluateJavaScript(`if(location.origin!=="https://muse.ai")return "[]";
${collectNames}
return JSON.stringify(names)`)
     identity=avatarName(JSON.parse(String(raw||"[]")))
   }catch{}
   await saveSession(page,true)
   clearUsage()
   Storage.remove(identityKey,{shared:true})
   if(identity)Storage.set(identityKey,identity,{shared:true})
   Storage.remove(key,{shared:true})
   Storage.remove(key+".auth",{shared:true})
   enable()
   Storage.set(key+".ready",true,{shared:true})
   Storage.set(key+".manual",Date.now(),{shared:true})
   return {q:null,msg:"已登录，点刷新读取额度"}
 }catch(e){
   Storage.remove(key+".manual",{shared:true})
   return {q:cached(),msg:String(e).includes("钥匙串")?"登录会话保存失败":"未完成登录，请重试"}
 }finally{page.dispose()}
}
function manual(){
 return Date.now()-(Storage.get<number>(key+".manual",{shared:true})||0)<900000
}
export async function read(login=false,background=false,force=false){
 if(login)return loginPage()
 if(background&&manual())return {q:cached(),msg:"待手动同步"}
 if(!background)Storage.remove(key+".manual",{shared:true})
 let prev=cached()
 if(!enrolled())return {q:prev,msg:"请先登录 Muse"}
 if(background&&!force&&Date.now()-(Storage.get<number>(key+".reading",{shared:true})||0)<21000)return {q:prev,msg:""}
 if(background&&disabled())return {q:prev,msg:"已暂停"}
 if(background&&!force&&!needsLogin()&&prev&&prev.name!=="Muse"&&Date.now()-prev.at<60000&&prev.reset>Date.now())return {q:prev,msg:""}
 if(!background)Storage.set(key+".reading",Date.now(),{shared:true})
 let web:WebViewController|undefined
 let timer:any
 try{
   web=new WebViewController({ephemeral:true,settings:{inactiveSchedulingPolicy:"none"}})
   const view=web
   await restoreSession(view)
   await view.addUserScript({source:viewport})
   const deadline=Date.now()+(background?14500:19500)
   const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("读取超时")),background?14500:19500)})
   await Promise.race([view.loadURL("https://muse.ai/"),timeout])
   const q=await Promise.race([inspect(view,deadline),timeout])
   if(manual()||!enrolled())throw Error("暂停")
   const resolved=avatarName([q.name,prev?.name,knownName()])
   if(resolved)Storage.set(identityKey,resolved,{shared:true})
   q.name=resolved||"Muse"
   Storage.set(key,q,{shared:true})
   try{recordUsage(q,prev)}catch{/* A history write must not block live quota. */}
   Storage.remove(key+".auth",{shared:true})
   if(!background&&!manual()&&!disabled()){try{await saveSession(view)}catch{return {q,msg:"会话保存失败"}}}
   return {q,msg:q.name==="Muse"?"未识别形象名，可手动填写":""}
 }catch(e){
   const message=String(e)
   if(message.includes("请登录")||(!background&&message.includes("未同步")))Storage.set(key+".auth",true,{shared:true})
   if(message.includes("未同步"))return {q:prev,msg:"会话不可用，请重新登录"}
   return {q:cached()||prev,msg:message.includes("请登录")?"请登录 Muse":message.includes("额度页")?"未读到额度页":message.includes("读取超时")?"刷新超时":"连接失败，请打开 Muse 重试"}
 }finally{if(!background)Storage.remove(key+".reading",{shared:true});clearTimeout(timer);web?.dispose()}
}
export function fromPage(t:string,name:string,now=new Date()){
 const pct=/(?:已使用|已用|使用了)\s*([\d.]+)\s*%|([\d.]+)\s*%\s*(?:used|已用|已使用)/i.exec(t)
 const extra=/(?:剩余|还剩)?\s*([\d,.]+)\s*(亿|万|[TBMK])?\s*(?:个?词元|tokens? left)/i.exec(t)
 const date=/重置时间[：:]?\s*(\d{1,2})月\s*(\d{1,2})日/.exec(t)
 const en=/resets?\s+(?:on\s+)?([a-z]{3})[a-z]*\s+(\d{1,2})/i.exec(t)
 if(!pct||!extra||(!date&&!en))return null
 const month=date?+date[1]-1:"jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(en![1].toLowerCase())
 const d=new Date(now.getFullYear(),month,Number((date||en)![2]),23,59,59,999)
 if(d.getMonth()!==month||d.getDate()!==Number((date||en)![2]))return null
 if(d.getTime()<now.getTime())d.setFullYear(d.getFullYear()+1)
 if(month<0||d.getTime()-now.getTime()>9*86400000)return null
 const unit=extra[2]||""
 return parse({percent_used:Number(pct[1]||pct[2]),resets_at:d.toISOString(),updated_at:now.toISOString(),avatar_name:name,plan:/Free|Power|Maximum|免费版/i.exec(t)?.[0],additional_tokens:{left_label:extra[1]+unit+(/[亿万]/.test(unit)?"词元":"")}})
}
export function day(t:number){
 const d=new Date(t)
 return (d.getMonth()+1)+"月"+d.getDate()+"日"
}
export function days(t:number){
 const at=(d:Date)=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())
 const n=(at(new Date(t))-at(new Date()))/86400000
 return n<0?"待更新":n===0?"今天":n===1?"明天":n+"天后"
}
// Give the offscreen view a phone-sized viewport and a layout clock.
const viewport=`if(location.origin==="https://muse.ai"&&innerWidth===0){Object.defineProperty(window,"innerWidth",{get:()=>390});Object.defineProperty(window,"innerHeight",{get:()=>844});if(document.hidden){Object.defineProperty(document,"hidden",{get:()=>false});Object.defineProperty(document,"visibilityState",{get:()=>"visible"});document.dispatchEvent(new Event("visibilitychange"));window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),32);window.cancelAnimationFrame=clearTimeout}}`
async function inspect(w:WebViewController,deadline:number){
 let pending:Quota|null=null
 let name="",stage=0
 await sleep(1650)
 for(let i=0;i<34;i++){
   if(manual()||w.isAttached)throw Error("暂停")
   const value=await w.evaluateJavaScript(`
if(location.hostname==="auth.muse.ai")return JSON.stringify({login:true})
if(location.origin!=="https://muse.ai")return "{}"
if(document.querySelector("input")&&Array.from(document.querySelectorAll("span,h1,h2,label")).some(x=>/^(登录或创建|登入或建立|Log in or create|手机号或邮箱|Mobile number or email)/i.test(x.textContent.trim())))return JSON.stringify({login:true})
const dialogs=Array.from(document.querySelectorAll('[role=dialog]'))
const avatar=document.querySelector('[class*="status-avatar"] [aria-label]')
${collectNames}
const result={names,stage:${stage}}
const safe=b=>!!b&&!b.closest('[class*="status-avatar"],[role="img"],picture,figure')&&!b.querySelector('[class*="status-avatar"],picture,img,video,canvas')
const quota=Array.from(document.querySelectorAll("span")).find(x=>/^(周限额重置时间|weekly limit|weekly usage)/i.test(x.textContent.trim()))
if(quota){
 let root=quota;while(root.parentElement&&root.parentElement!==document.body&&!/词元|tokens? left/i.test(root.textContent))root=root.parentElement;if(root!==document.body&&root.textContent.length<1200)result.text=(root.innerText||root.textContent).split(/语言|Language/)[0].slice(-550)
}else if(result.stage===0){
 const b=document.querySelector('button[data-testid="hatch-dock-more"][aria-label="设置"],button[data-testid="hatch-dock-more"][aria-label="Settings"]')
 if(${i}>=4&&safe(b)&&(avatar||${i}>6)){b.click();result.stage=1}
 else if(!b&&/登录或创建|Log in or create/i.test(document.body.innerText)) result.login=true
}else if(result.stage===1){
 const b=dialogs.flatMap(d=>Array.from(d.querySelectorAll("button"))).find(x=>/^(设置|Settings)$/i.test(x.textContent.trim()))
 if(safe(b)){b.click();result.stage=2}
}else if(result.stage===2){
 const b=dialogs.flatMap(d=>Array.from(d.querySelectorAll("*"))).find(x=>/^(通用|General)$/i.test(x.textContent.trim()))
 if(safe(b)){b.click();result.stage=3}
}
return JSON.stringify(result)`)
   const o=JSON.parse(String(value||"{}"))
   if(o.login&&i>0)throw Error("请登录")
   if(o.login){await sleep(500);continue}
   name=avatarName(o.names||[o.name])||name
   stage=Math.max(stage,Number(o.stage)||0)
   if(o.text){
     const q=fromPage(o.text,name)
     if(q)pending=q
   }
   if(pending&&(name||i===33||deadline-Date.now()<900))return {...pending,name:name||"Muse"}
   await sleep(400)
 }
 throw Error("额度页")
}
export function needsLogin(){return !!Storage.get<boolean>(key+".auth",{shared:true})}
export type Entry={at:number,status:string}
export function history(){return Storage.get<Entry[]>(key+".timeline",{shared:true})||[]}
export function requestRefresh(){
 Storage.set(key+".tap",Date.now(),{shared:true})
}
export async function timeline(){
 const at=Date.now(), before=cached()?.at
 const log=(status:string)=>Storage.set(key+".timeline",[{at,status},...history().filter(e=>e.at!==at)].slice(0,10),{shared:true})
 const tap=Storage.get<number>(key+".tap",{shared:true})
 const forced=typeof tap==="number"&&at-tap<120000
 if(tap)Storage.remove(key+".tap",{shared:true})
 if(at-(Storage.get<number>(key+".fetching",{shared:true})||0)<21000)return {q:cached(),msg:""}
 Storage.set(key+".fetching",at,{shared:true})
 const prefix=forced?"手动 · ":""
 try{
   log(prefix+"已启动")
   const result=await read(false,true,forced)
   Storage.remove(key+".check",{shared:true})
   log(prefix+(needsLogin()?"需登录":result.msg||(before===result.q?.at?"缓存":"直连成功")))
   return result
 }finally{Storage.remove(key+".fetching",{shared:true})}
}

// Shared only by this script's app and widget on this device.
const sessionKey="muse.direct.clean.session.v13"
const home="https://muse.ai/"
const allowed=(c:Cookie)=>c.isSecure&&/^\.?muse\.ai$/i.test(c.domain)&&c.path==="/"
export function enrolled(){return !!Storage.get(key+".ready",{shared:true})}
export function removeSession(){
 clearUsage()
 Storage.remove(identityKey,{shared:true})
 Storage.remove(key+".ready",{shared:true})
 Keychain.remove(sessionKey)
 Storage.set(key+".disabled",true,{shared:true})
}
export function disabled(){return !!Storage.get(key+".disabled",{shared:true})}
export function enable(){Storage.remove(key+".disabled",{shared:true})}
async function saveSession(view:WebViewController,initial=false){
 if(!initial&&disabled())return
 const jar=(await view.getCookies(home)).filter(allowed)
 if(!jar.length)throw Error("钥匙串")
 if(!Keychain.set(sessionKey,JSON.stringify(jar),{accessibility:"first_unlock_this_device",synchronizable:false}))throw Error("钥匙串")
}
async function restoreSession(view:WebViewController){
 const raw=Keychain.get(sessionKey)
 if(!raw)throw Error("未同步")
 let jar:Cookie[]
 try{jar=JSON.parse(raw)}catch{throw Error("请登录")}
 if(!Array.isArray(jar)||jar.some(c=>!c||typeof c!=="object"))throw Error("请登录")
 let loaded=false
 for(const c of jar.filter(allowed)){
   if(c.expiresDate){
     c.expiresDate=new Date(c.expiresDate)
     if(!(c.expiresDate.getTime()>Date.now()))continue
   }
   if(await view.setCookie(c))loaded=true
 }
 if(!loaded)throw Error("请登录")
}

// Calendar-day summaries only. No profile, session or page content is stored here.
const usageKey=key+".usage140"
type UsageDay={id:number,first:number,last:number,used:number,reset:number,plan:string,spent:number,pairs:number,breaks:number}
function localDay(at:number){
 const d=new Date(at)
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
}
export function clearUsage(){Storage.remove(usageKey,{shared:true})}
function summaries(today:number){
 return (Storage.get<UsageDay[]>(usageKey,{shared:true})||[]).filter(d=>d.id>today-30&&d.id<=today)
}
export function recordUsage(q:Quota,prev:Quota|null=null){
 const today=localDay(q.at), rows=summaries(today)
 for(const point of [prev,q]){
   if(!point||point.at>q.at||localDay(point.at)!==today)continue
   const id=today,reset=localDay(point.reset),{at,used,plan}=point
   let r=rows.find(d=>d.id===id)
   if(!r){
     rows.push({id,first:at,last:at,used,reset,plan,spent:0,pairs:0,breaks:0})
     continue
   }
   if(at<=r.last)continue
   if(reset===r.reset&&plan===r.plan&&used>=r.used){
     r.spent=+(r.spent+used-r.used).toFixed(2)
     r.pairs++
   }else r.breaks++
   r.last=at;r.used=used;r.reset=reset;r.plan=plan
 }
 Storage.set(usageKey,rows,{shared:true})
}
export function usageStats(count=7,now=Date.now()){
 const today=localDay(now), rows=summaries(today)
 const list=Array.from({length:count},(_,i)=>{
   const id=today-count+1+i,r=rows.find(d=>d.id===id),d=new Date(id*86400000)
   return {id,label:(d.getUTCMonth()+1)+"/"+d.getUTCDate(),tick:id===today?"今":String(d.getUTCDate()),
     value:r?.pairs?r.spent:null,range:r?stamp(r.first,false)+(r.first===r.last?"":"–"+stamp(r.last,false)):"",changed:!!r?.breaks}
 })
 const valid=list.filter(d=>d.value!==null)
 const sum=+valid.reduce((n,d)=>n+(d.value??0),0).toFixed(2)
 return {list,valid:valid.length,sum:valid.length?sum:null,mean:valid.length?+(sum/valid.length).toFixed(2):null,
   today:list[count-1].value,yesterday:list[count-2]?.value??null}
}
export function pct(n:number|null){return n===null?"—":n+"%"}

const permanentPreference=key+".showPermanent"
export function showPermanent(){return Storage.get<boolean>(permanentPreference,{shared:true})!==false}
export function setShowPermanent(value:boolean){Storage.set(permanentPreference,value,{shared:true})}

const stylePreference=key+".capsuleStyle"
export function capsuleStyle():number{
 const value=Storage.get<number>(stylePreference,{shared:true})
 return value===1||value===2?value:0
}
export function saveCapsuleStyle(value:number){Storage.set(stylePreference,value,{shared:true})}
