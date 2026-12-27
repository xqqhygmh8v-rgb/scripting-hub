import type { Color, FontDesign, FontWeight } from "scripting"

// 每个设计对应一张 158×158 或 338×158 的本地静态背景。文本和车图按中心定位，
// 矩形按左上角定位。商店只选择本地字段和图形，不传文案、图片地址、脚本或模板。
const required = { car: 38, range: 36, pct: 28, status: 54, stamp: 38 } as const
const fields = ["car","range","pct","status","stamp","km","type","lock","door","window","mileage",
  "consumption","tire0","tire1","tire2","tire3","report","sync","bar","roof","hood","trunk"] as const
const conditions = ["ok","warn","unknown","low","alert","ev","fuel","car","noCar","hasRange","noRange",
  "hasPct","noPct","locked","unlocked","windowOpen","doorOpen","frontLeft","frontRight","rearLeft","rearRight",
  "failed","driving","doorFrontLeft","doorFrontRight","doorRearLeft","doorRearRight","roofOpen","hoodOpen",
  "trunkOpen","tireWarning","charging","full","empty"] as const
export type Field = typeof fields[number]
export type Condition = typeof conditions[number]
type Position = {x:number; y:number}
type Box = Position & {w:number; h:number}
type Caption = Position & {
  field:Field; w:number; size:number; color:Color; warn?:Color; unknown?:Color
  font?:FontDesign; weight?:FontWeight; align?:"center"|"leading"|"trailing"; when?:Condition
}
type Style = {
  fill?:Color; stroke?:Color; sw?:number; opacity?:number; when?:Condition
  lit?:Color; at?:number; by?:"pct"|"range"; max?:number
  meter?:"up"|"down"|"left"|"right"|"phase"
  motion?:{dx:number;dy:number;turn?:number;cx?:number;cy?:number}
}
export type Art = Style & (
  | ({kind:"circle"; r:number} & Position)
  | ({kind:"rect"; r?:number} & Box)
  | ({kind:"arc"; r:number; start:number; end:number} & Position)
  | ({kind:"sector"; r:number; start:number; end:number} & Position)
  | ({kind:"path"; d:string} & Partial<Box>)
)
export type StudioPlan = {engine:"studio1"; text:Caption[]; art?:Art[]; car?:Box}

type Obj = Record<string,unknown>
const own = (a:object,k:string) => Object.prototype.hasOwnProperty.call(a,k)
const num = (n:unknown,min:number,max:number):n is number =>
  typeof n==="number" && Number.isFinite(n) && n>=min && n<=max
const color = (c:unknown) => typeof c==="string" && /^#[a-fA-F0-9]{6}$/.test(c)
const one = (v:unknown, choices:readonly string[]) => typeof v==="string" && choices.includes(v)
function record(v:unknown,allowed:readonly string[]):v is Obj {
  if(v==null || typeof v!=="object" || Array.isArray(v))return false
  const proto=Object.getPrototypeOf(v)
  if(proto!==null && proto!==Object.prototype)return false
  return Reflect.ownKeys(v).every(k=>{
    if(typeof k!=="string" || !allowed.includes(k))return false
    const prop=Object.getOwnPropertyDescriptor(v,k)
    return prop?.enumerable===true && "value" in prop && prop.value!==undefined
  })
}
function list(v:unknown,cap:number):v is unknown[]{
  if(!Array.isArray(v) || v.length>cap || Reflect.ownKeys(v).length!==v.length+1)return false
  for(let i=0;i<v.length;i++){
    const prop=Object.getOwnPropertyDescriptor(v,i)
    if(!prop || !("value" in prop))return false
  }
  return true
}

// 解析数值及固定参数个数，检查相对指令累加后的端点和控制点。无 XML 属性、
// 链接、表达式或外部资源。按每个路径、整张图两个层级限制复杂度。
function curve(v:unknown):boolean {
  if(typeof v!=="string" || v.length>2048 || !/^\s*[Mm]/.test(v) ||
    /[^MmLlHhVvCcSsQqTtAaZz0-9.,+\- \t\n\r]/.test(v) || /,\s*(?:,|[a-z]|$)|[a-z]\s*,/i.test(v))return false
  const items=v.match(/[A-Za-z]|[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g)
  if(!items || items.length>512)return false
  const arity:Record<string,number>={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7}
  let x=0,y=0,mx=0,my=0,i=0,cmd="",segments=0
  while(i<items.length){
    if(/[A-Za-z]/.test(items[i]))cmd=items[i++]
    const op=cmd.toUpperCase(),rel=cmd!==op
    if(op==="Z"){x=mx;y=my;cmd="";continue}
    const n=arity[op]
    if(!n || i+n>items.length || ++segments>160)return false
    const args=items.slice(i,i+n).map(Number);i+=n
    if(!args.every(v=>num(v,-676,676)))return false
    if(op==="A" && (args[0]<0 || args[1]<0 || ![0,1].includes(args[3]) || ![0,1].includes(args[4])))return false
    if(op==="H")x=(rel?x:0)+args[0]
    else if(op==="V")y=(rel?y:0)+args[0]
    else for(let j=op==="A"?5:0;j<n;j+=2){
      const px=args[j]+(rel?x:0),py=args[j+1]+(rel?y:0)
      if(!num(px,-338,676) || !num(py,-338,676))return false
      if(j===n-2){x=px;y=py}
    }
    if(!num(x,-338,676) || !num(y,-338,676))return false
    if(op==="M"){mx=x;my=y;cmd=rel?"l":"L"}
  }
  return segments>0
}

const styles=["kind","fill","stroke","sw","opacity","when","lit","at","meter","by","max","motion"]
const geometry:Record<string,string[]>={
  rect:["x","y","w","h","r"],circle:["x","y","r"],path:["d","x","y","w","h"],
  arc:["x","y","r","start","end"],sector:["x","y","r","start","end"]
}
function shape(v:unknown,width:number):boolean {
  if(!record(v,[...styles,"x","y","r","d","w","h","start","end"]) || typeof v.kind!=="string" || !own(geometry,v.kind))return false
  if(!Object.keys(v).every(k=>styles.includes(k)||geometry[v.kind as string].includes(k)))return false
  if(!("fill" in v || "stroke" in v) || ["fill","stroke","lit"].some(k=>k in v&&!color(v[k])))return false
  if(("sw" in v && !num(v.sw,.1,48)) || ("opacity" in v && !num(v.opacity,0,1)) ||
    ("when" in v&&!one(v.when,conditions)) || ("by" in v&&!one(v.by,["pct","range"])))return false
  const maximum=v.max??(v.by==="range"?1056:100)
  if(!num(maximum,1,v.by==="range"?10000:100) || ("at" in v&&!num(v.at,0,maximum)))return false
  if("motion" in v){
    const m=v.motion
    if(!record(m,["dx","dy","turn","cx","cy"]) || !num(m.dx,-width,width) || !num(m.dy,-158,158))return false
    if("turn" in m || "cx" in m || "cy" in m){
      if(!num(m.turn,-360,360)||!num(m.cx,0,width)||!num(m.cy,0,158))return false
    }
  }
  const radial=v.kind==="arc"||v.kind==="sector"
  if("meter" in v && (!one(v.meter,["right","left","up","down","phase"]) || radial ||
    (v.meter==="phase"&&v.kind!=="circle") || !("fill" in v)))return false
  if("at" in v && ("meter" in v||radial))return false
  if(("lit" in v)!==(radial||"at" in v||"meter" in v))return false
  if(("by" in v||"max" in v)&&!("lit" in v||"motion" in v))return false
  if(v.kind==="path"){
    if(!curve(v.d))return false
    if(!("meter" in v))return !["x","y","w","h"].some(k=>k in v)
  }
  if(!num(v.x,0,width)||!num(v.y,0,158))return false
  if(v.kind==="rect"||v.kind==="path"){
    return num(v.w,.1,width-v.x+.0001)&&num(v.h,.1,158-v.y+.0001) &&
      (!("r" in v)||num(v.r,0,Math.max(v.w,v.h)))
  }
  if(!num(v.r,.1,Math.min(width,158)))return false
  if(v.kind==="circle")return true
  return num(v.start,-720,720) && num(v.end,-720,720) && num(Math.abs(v.start-v.end),.01,360) &&
    (v.kind==="arc"?color(v.stroke)&&!("fill" in v):color(v.fill))
}

function check(plan:unknown,small:boolean):plan is StudioPlan {
  const width=small?158:338
  if(!record(plan,["engine","text","art","car"]) || plan.engine!=="studio1" || !list(plan.text,24))return false
  if("car" in plan){
    const c=plan.car
    if(!record(c,["x","y","w","h"])||!num(c.w,12,width)||!num(c.h,8,158)||
      !num(c.x,c.w/2,width-c.w/2)||!num(c.y,c.h/2,158-c.h/2))return false
  }
  const seen=new Set<string>()
  for(const t of plan.text){
    if(!record(t,["field","x","y","w","size","color","font","weight","align","when","warn","unknown"]) ||
      typeof t.field!=="string"||!one(t.field,fields)||!color(t.color)||!num(t.size,8,54))return false
    const essential=own(required,t.field)
    if(essential && (seen.has(t.field)||"when" in t))return false
    const min=essential?required[t.field as keyof typeof required]:6
    if(!num(t.w,min,width)||!num(t.x,t.w/2,width-t.w/2)||!num(t.y,t.size/2,158-t.size/2))return false
    if(("font" in t&&!one(t.font,["default","rounded","serif","monospaced"]))||
      ("weight" in t&&!one(t.weight,["regular","medium","semibold","bold","heavy","black"]))||
      ("align" in t&&!one(t.align,["leading","center","trailing"]))||
      ("warn" in t&&!color(t.warn))||("unknown" in t&&!color(t.unknown))||
      ("when" in t&&!one(t.when,conditions)))return false
    seen.add(t.field)
  }
  if(!Object.keys(required).every(k=>seen.has(k)))return false
  // 主读数和告警需要各自可以排版的区域。次要字段即使有条件也不能覆盖主字段。
  const lines=plan.text as Caption[]
  for(let i=0;i<lines.length;i++){
    const a=lines[i]
    if(!own(required,a.field))continue
    for(let j=0;j<lines.length;j++){
      if(i===j)continue
      const b=lines[j]
      const overlap=(a.w+b.w)/2-Math.abs(a.x-b.x)
      if(overlap>Math.min(a.w,b.w)*.22 && Math.abs(a.y-b.y)<(a.size+b.size)*.395)return false
    }
  }
  if("art" in plan){
    if(!list(plan.art,128))return false
    let budget=16384
    for(const a of plan.art){
      if(!shape(a,width))return false
      const node=a as Art
      if(node.kind==="path" && (budget-=node.d.length)<0)return false
    }
  }
  return true
}

export function validateStudio(plan:unknown,small:boolean):plan is StudioPlan {
  try { return check(plan,small) } catch { return false }
}
