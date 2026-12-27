import { validateStudio, type StudioPlan } from "./lab-studio-plan"
import { safeVector } from "./lab-vector"
import { validateDial, type DialPlan } from "./lab-dial-plan"

type Box=[number,number,number,number]
export type Look={
  ink:string;accent:string;mark:string;paper:string;good:string;alert:string
  photo:Box;flip:boolean;shade:string;letters:string;stamp:Box;car:Box
  sprite?:string;warningX:number;slots:Record<string,Box>
}
export type Tune={sprite?:string;hideCar?:boolean;car?:[number,number];okSize?:number;lockWidth?:number}
export type Meter={parts:string[];frames:number[][]}
export type Extras={tuning?:Tune;meter?:Meter}
export type Edition={
  mini?:Record<string,StudioPlan>;engine:"studio2";layer:"wide"|"tire"|"panorama";classic:Record<string,Look>;layers:Record<string,unknown>
  tuning:Record<string,Tune>;meters:Record<string,Meter>;dial?:DialPlan;studio?:boolean
}
const keys=["wide-light","wide-dark","small-light","small-dark","tire-light","tire-dark"]
const panels=["medium-light","medium-dark","small-light","small-dark","tires-light","tires-dark"]
const obj=(v:unknown)=>v!==null&&typeof v==="object"&&!Array.isArray(v)
const has=(v:object,all:string[])=>obj(v)&&Object.keys(v).every(k=>all.includes(k))
const num=(v:number,min:number,max:number)=>Number.isFinite(v)&&v>=min&&v<=max
const bounds=(a:number[],width:number)=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)
  &&a[2]>=1&&a[3]>=1&&num(a[0],a[2]/2,width-a[2]/2)&&num(a[1],a[3]/2,158-a[3]/2)
const hex=(v:string)=>typeof v==="string"&&/^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(v)
export function validLook(v:Look,small:boolean) {
  const w=small?158:338
  if(!has(v,["ink","accent","mark","paper","good","alert","photo","flip","shade","letters","stamp","car","sprite","warningX","slots"])||
    ![v.ink,v.accent,v.mark,v.paper,v.good,v.alert].every(hex)||(v.sprite!==undefined&&(!small||!safeVector(v.sprite)))||!bounds(v.stamp,w)||!bounds(v.car,w)||
    typeof v.flip!=="boolean"||!num(v.warningX,37,301)||!obj(v.slots)||Object.keys(v.slots).length>80||
    !Object.entries(v.slots).every(([k,a])=>/^[it]\d{1,3}x\d{1,3}$/.test(k)&&bounds(a,w)&&num(a[3],6,36)))return false
  const a=v.photo
  return Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&num(a[2],1,1800)&&num(a[3],1,880)&&
    Math.abs(a[0])<=(a[2]+w)/2&&Math.abs(a[1])<=(a[3]+158)/2&&safeVector(v.shade)&&safeVector(v.letters)
}
function meter(m:Meter){
  return has(m,["parts","frames"])&&Array.isArray(m.parts)&&m.parts.length<=6500&&m.parts.every(safeVector)&&
    Array.isArray(m.frames)&&m.frames.length===101&&m.frames.every(f=>Array.isArray(f)&&f.length<=192&&
      f.every(i=>Number.isInteger(i)&&i>=0&&i<m.parts.length)&&f.reduce((n,i)=>n+m.parts[i].length,0)<=100000)
}
function tune(t:Tune,k:string){
  const c=t.car
  return has(t,["car","okSize","lockWidth","hideCar","sprite"])&&(t.hideCar===undefined||typeof t.hideCar==="boolean")&&(t.sprite===undefined||safeVector(t.sprite))&&(!c||(Array.isArray(c)&&c.length===2&&num(c[1],10,158)&&
    num(c[0],c[1]/2,(k.startsWith("small")?158:338)-c[1]/2)))&&
    (t.okSize===undefined||num(t.okSize,7,26))&&(t.lockWidth===undefined||num(t.lockWidth,30,145))
}
export function validEdition(raw:unknown):raw is Edition {
  try {
    const d=raw as Edition
    if(!has(d,["engine","layer","classic","layers","meters","tuning","dial","studio","mini"])||d.engine!=="studio2"||
      !["wide","tire","panorama"].includes(d.layer)||!has(d.classic,panels)||!has(d.tuning,keys)||!has(d.meters,keys)||
      (d.studio!==undefined&&typeof d.studio!=="boolean")||!obj(d.layers))return false
    if(d.mini!==undefined&&(!has(d.mini,["light","dark"])||!["light","dark"].every(k=>{
      const plan=d.mini?.[k]
      return validateStudio(plan,true)&&["tire0","tire1","tire2","tire3"].every(field=>plan.text.some(t=>t.field===field))
    })))return false
    if(d.dial!==undefined&&(d.studio||!validateDial(d.dial)))return false
    if(d.studio&&(Object.keys(d.tuning).length||Object.keys(d.meters).length))return false
    return panels.every(k=>validLook(d.classic[k],!k.startsWith("medium"))&&(k.startsWith("tires")||!d.classic[k].sprite)) &&
      Object.entries(d.meters).every(([,v])=>meter(v)) && Object.entries(d.tuning).every(([k,v])=>tune(v,k))
  } catch {return false}
}

// 下载时按尺寸、布局和明暗分开，桌面每次只取当前面板和一张对应清晰度的底图。
export function unpackEdition(d:Edition) {
  const parts:Record<string,Data>={}
  function add(name:string,value:unknown){
    const data=Data.fromRawString(JSON.stringify(value),"utf8")
    if(!data||data.size>1024*1024)throw Error("主题图层过大")
    parts[name]=data
  }
  for(const k of panels)add("classic-"+k,d.classic[k])
  for(const k of keys)add("effects-"+k,{tuning:d.tuning[k],meter:d.meters[k]})
  if(d.mini)for(const k of ["light","dark"])add("mini-"+k,d.mini[k])
  if(d.dial)add("dial",d.dial)
  return parts
}
export function progressFrame(m:Meter,small:boolean,pct:number|null){
  const w=small?158:338
  // 缺油电量时只保留每帧共有的装饰。真实 0% 仍显示完整第零帧。
  const f=pct==null
    ?m.frames[0].filter(i=>m.frames.every(frame=>frame.includes(i)))
    :m.frames[Math.min(100,Math.max(0,Math.round(pct)))]
  if(!f?.length)return null
  const inner=f.map(i=>m.parts[i]).join("")
  return safeVector(inner)?'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="158" viewBox="0 0 '+w+' 158">'+inner+'</svg>':null
}
