import {orgKey,getOrg,orgs} from "./org"
import {picture} from "./picture"
import { Notification } from "scripting"
import type { Stream } from "./types"
import { loadFollowed,matchFollowed,memberChannel } from "./data"

const shared={shared:true}
const alertKey="holo_alerts"
export function alertsEnabled() {
  return (Storage.get<boolean>(alertKey,shared)??Storage.get<boolean>(alertKey))!==false
}
export function setAlerts(on:boolean) {
  Storage.set(alertKey,on,shared)
  Storage.set(alertKey,on)
}
// Retain just the last announced minute per video. A move back to the
// original time is still a change, whereas a title edit is not.
const previewVersion=(s:Stream)=>"preview:"+s.id+"@"+(s.start?Math.floor(s.start/60000):"pending")
const signatureKey="follow_notification_signature"
// A collapsed iOS banner requires image bytes at scheduling time.
function bannerLinks(){
  const icons=new Map<string,Promise<Data|null>>()
  let deadline=0
  function icon(url:string){
    const hit=icons.get(url)
    if(hit)return hit
    if(!deadline)deadline=Date.now()+1500
    const job=new Promise<Data|null>(resolve=>{
      let done=false
      const timer=setTimeout(()=>finish(null),Math.max(0,deadline-Date.now()))
      function finish(image:UIImage|null){
        if(done)return
        done=true
        clearTimeout(timer)
        try{resolve(image?.renderedInCircle(48,false).toPNGData()||null)}catch{resolve(null)}
      }
      void picture(url,finish,()=>!done,true).then(finish,()=>finish(null))
    })
    icons.set(url,job)
    return job
  }
  return async(s:Stream,org:string,status:string,before?:number)=>{
    const member=org===getOrg()?memberChannel?.(s.talent):undefined
    const id=s.channel||Storage.get<Record<string,string>>(orgKey("follow_channel_ids",org),shared)?.[s.talent]||member?.id||""
    const fallback=/^UC[\w-]{22}$/.test(id)?"https://holodex.net/statics/channelImg/"+id+"/200.png":""
    const known=Storage.get<Record<string,string>>(orgKey("holo_images",org))?.[s.talent]
    const candidates=[s.avatar,member?.id===id?member?.photo:undefined,known,fallback].filter((url):url is string=>!!url&&/^https:\/\/(?:yt3\.(?:ggpht|googleusercontent)\.com|holodex\.net|hololive\.hololivepro\.com|schedule\.hololive\.tv)\//i.test(url))
    let avatar=candidates[0]||"",data:Data|null=null
    for(const url of new Set(candidates)){
      if(deadline&&Date.now()>=deadline&&!icons.has(url))break
      data=await icon(url).catch(()=>null)
      if(data){avatar=url;break}
    }
    return {customUI:true,threadIdentifier:"hololive-followed",...(data?{iconImageData:data}:{}),
      userInfo:{rich:1,portrait:!!data,videoID:s.id,talent:s.talent,org,status,channel:id,
        avatar,start:s.start||0,before:before||0},
      tapAction:{type:"openURL" as const,url:s.url}}
  }
}

async function scheduleBanner(request:Parameters<typeof Notification.schedule>[0],fallback=true){
  try{if(await Notification.schedule(request))return true}catch{}
  if(!fallback||!request.iconImageData||!alertsEnabled())return false
  const {iconImageData,...plain}=request
  return Notification.schedule({...plain,userInfo:{...plain.userInfo,portrait:false}}).catch(()=>false)
}

// Serialize refreshes and follow edits so an older rebuild can't restore cancelled alerts.
let queue=Promise.resolve()
export function syncFollowNotifications(streams:Stream[],detect=false,monitor=false,partial=false){
  const owner=getOrg()
  queue=queue.then(async()=>{
    if(owner!==getOrg())return
    const names=new Set(loadFollowed())
    const selected=new Map<string,Stream>()
    for(const s of matchFollowed(streams,[...names]))if(names.has(s.talent)&&!selected.get(s.id)?.isLive)selected.set(s.id,s)
    const current=[...selected.values()]
    const on=alertsEnabled()
    if(!monitor&&Storage.get(alertKey,shared)==null)Storage.set(alertKey,on,shared)
    const signature=Storage.get<string>(signatureKey,shared)??""
    const link=bannerLinks()
    let failed=false
    const key=orgKey("follow_events_v2")
    // A follow or bell edit can be the last foreground action before suspension.
    // Seed the baseline now, so the next widget pass recognizes a new live.
    if(!detect&&!monitor&&on&&Storage.get(key,shared)==null&&Storage.get(key)==null){
      Storage.set(key,current.map(s=>s.isLive?"live:"+s.id:previewVersion(s)),shared)
    }
    const previous=Storage.get<string[]>(key,shared)??Storage.get<string[]>(key)
    const seen=new Set(previous||[])
    if(detect){
      const scheduled=new Map(signature.split("\n").map(line=>{
        const [id,time]=line.split("|")
        return [id,Number(time)] as const
      }))
      const versions=new Map<string,string>()
      for(const event of seen)if(event.startsWith("preview:"))versions.set(event.split("@")[0],event)
      for(const s of current){
        const base="preview:"+s.id
        const event=s.isLive?"live:"+s.id:previewVersion(s)
        const prior=versions.get(base)
        const due=scheduled.get(s.id)
        if(seen.has(event)||(!s.isLive&&(seen.has("live:"+s.id)||(s.start&&s.start<=Date.now()))))continue
        // Migrate legacy ID-only history silently, except for a known time change.
        const known=prior===base&&(!due||!s.start||Math.floor(due/60000)===Math.floor(s.start/60000))
        if(!s.isLive&&prior&&!s.start)continue
        if(previous&&on&&alertsEnabled()&&!known&&!(s.isLive&&due&&due<=Date.now())){
          const title=s.isLive?"开播了":!prior?"发布了直播预告":
            prior.endsWith("@pending")?"确定了开播时间":"更改了开播时间"
          const before=prior===base?due:Number(prior?.split("@")[1])*60000
          const status=s.isLive?"直播中":!prior?"直播预告":before?"直播改期":"开播定档"
          const banner=await link(s,owner,status,before)
          if(owner!==getOrg()||!alertsEnabled())return
          const ok=await scheduleBanner({...banner,
            title:s.talent+" "+title,
            subtitle:s.isLive?"正在直播":s.start?new Date(s.start).toLocaleString()+" 开播":"开播时间待定",
            body:s.title|| (s.isLive?"点击进入直播间":"点击查看直播预告")
          })
          if(!ok){failed=true;continue}
        }
        if(prior&&!s.isLive)seen.delete(prior)
        seen.add(event)
      }
      Storage.set(key,[...seen].slice(-750),shared)
    }
    if(!monitor){
      for(const s of current)if(!s.isLive&&seen.has("live:"+s.id))selected.delete(s.id)
      const owners=new Map<string,string>()
      for(const org of orgs){
        if(org===owner)continue
        const others=Storage.get<string[]>(orgKey("followed_idols",org),shared)||[]
        const byChannel=Storage.get<Record<string,string>>(orgKey("follow_channel_ids",org),shared)||{}
        if(others.length)for(const s of Storage.get<Stream[]>(orgKey("latest_streams",org),shared)||[]){
          if((others.includes(s.talent)||others.some(n=>s.channel&&byChannel[n]===s.channel))&&!selected.has(s.id)){selected.set(s.id,s);owners.set(s.id,org)}
        }
      }
      // A short widget run may only have the first page. Never infer a
      // cancellation from a missing page, or from a failed cache write.
      if(partial)for(const s of matchFollowed(Storage.get<Stream[]>(orgKey("latest_streams"),shared)||[],[...names])){
        if(names.has(s.talent)&&!seen.has("live:"+s.id)&&!selected.has(s.id))selected.set(s.id,s)
      }
      const candidates=on?[...selected.values()].filter(s=>!s.isLive&&s.start&&s.start>Date.now()+1000)
        .sort((a,b)=>a.start!-b.start!).slice(0,24):[]
      const entry=(s:Stream)=>`${s.id}|${s.start}`
      // OS requests can disappear independently of local storage. Keep unrelated
      // notifications and unchanged reminders intact, including during a reschedule.
      const pending=await Notification.getAllPendingsOfCurrentScript().catch(()=>null)
      if(!pending&&signature)throw Error("无法核对待发提醒")
      if(owner!==getOrg()||on!==alertsEnabled())return
      const wanted=new Set(candidates.map(entry))
      const kept=new Set<string>(),remove:string[]=[],reserved=new Set<string>()
      const upgrades=new Map<string,string>(),richOnly=new Set<string>()
      const legacy=new Map(signature.split("\n").map(k=>[k.split("|")[0],k]))
      for(const r of pending||[]){
        const info=r.content.userInfo
        if(!r.trigger||r.content.threadIdentifier!=="hololive-followed"||!info?.videoID)continue
        const k=info.start?info.videoID+"|"+info.start:legacy.get(info.videoID)
        if(k&&wanted.has(k)){
          if(info.rich===1&&info.portrait===true&&!kept.has(k))kept.add(k)
          else if(!info.portrait&&!upgrades.has(k)){
            upgrades.set(k,r.identifier)
            if(info.rich===1)richOnly.add(k)
          }else remove.push(r.identifier)
        }
        else if(partial&&on&&!selected.has(info.videoID)){
          if(k)reserved.add(k)
        }
        else remove.push(r.identifier)
      }
      if(remove.length)await Notification.removePendings(remove)
      const added:string[]=[...reserved]
      for(const s of candidates){
        if(owner!==getOrg()||!alertsEnabled())return
        const prior=upgrades.get(entry(s))
        if(kept.delete(entry(s))){
          if(prior)await Notification.removePendings([prior])
          added.push(entry(s));continue
        }
        if(added.length+kept.size>=24&&partial)continue
        const banner=await link(s,owners.get(s.id)||owner,"预定开播")
        if(owner!==getOrg()||!alertsEnabled())return
        if(prior&&richOnly.has(entry(s))&&!banner.iconImageData){added.push(entry(s));continue}
        const seconds=Math.ceil((s.start!-Date.now())/1000)
        if(seconds<=0)continue
        if(prior&&seconds<60){added.push(entry(s));continue}
        const ok=await scheduleBanner({...banner,
          title:s.talent+" 到预定开播时间了",body:s.title||"点击查看直播间",
          trigger:new TimeIntervalNotificationTrigger({timeInterval:seconds,repeats:false})
        },!prior)
        if(ok&&prior)await Notification.removePendings([prior])
        if(ok||prior)added.push(entry(s))
        if(!ok)failed=true
      }
      Storage.set(signatureKey,added.join("\n"),shared)
    }
    Storage.set("holo_alert_failed",failed,shared)
  }).catch(()=>{Storage.set("holo_alert_failed",true,shared)})
  return queue
}


// Query the OS instead of reporting the number of cached schedule entries.
export async function pendingReminderCount(){
  const requests=await Notification.getAllPendingsOfCurrentScript()
  return requests.filter(r=>r.trigger&&r.content.threadIdentifier==="hololive-followed"&&r.content.userInfo?.videoID).length
}
