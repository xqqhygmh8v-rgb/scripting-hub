import { safeVector } from "./lab-vector"
import type { KnownState } from "./domain"

// 商店只决定各车况分支显示哪一组几何元素、哪些本机字段以及排版。
// 各层引用同一张元素表。独立变化的车窗、能源、状态不会展开成整图的笛卡尔积。
const counts = { state:4, digits:6, pct:102, low:2, energy:2, car:2, ev:2, ajar:2,
  win0:3, win1:3, win2:3, win3:3, firstOpen:5, distance:0 }
type Axis = keyof typeof counts
type Layer = { on: Axis[]; frames: number[][] }
type CaptionKey = "model" | "stamp" | "status" | "energy" | "pct" | "main" | "unit" | "shortUnit"
  | "full" | "km" | "rangeLabel" | "digit0" | "digit1" | "digit2" | "digit3" | "code"
type Caption = {
  key: CaptionKey; code?: string; x: number; y: number; w: number; size: number
  weight: "regular" | "medium" | "semibold" | "bold" | "heavy" | "black"; color: string
}
export type DialPlan = {
  design: "serif" | "rounded" | "default" | "monospaced"
  car: [number, number, number, number]
  hideCar?: boolean
  km: number[]
  vectors: string[]; layers: Layer[]
  captions: Caption[]; text: Layer[]
}
export type DialReadings = {
  range: number | null; pct: number | null; model: string; ev: boolean; car: boolean
  label: string; state: "warn" | "low" | "ok" | "unknown"; stamp: string
  main: string; unit: string; windows: KnownState[]; ajar: boolean
}
const fields = new Set("model stamp status energy pct main unit shortUnit full km rangeLabel digit0 digit1 digit2 digit3 code".split(" "))
const within = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi
const exact = (obj: object, keys: string[]) => Object.keys(obj).every(k=>keys.includes(k))
function caption(c: Caption) {
  return !!c && typeof c === "object" && fields.has(c.key) &&
    exact(c,["key","code","x","y","w","size","weight","color"]) &&
    (c.key==="code" ? typeof c.code==="string" && /^[A-Z0-9 ·-]{1,12}$/.test(c.code) : c.code===undefined) &&
    within(c.size,5,72) && within(c.w,1,338) && within(c.x,c.w/2,338-c.w/2) &&
    within(c.y,c.size/2,158-c.size/2) && typeof c.color==="string" && /^#[a-fA-F0-9]{6}$/.test(c.color) &&
    ["regular","medium","semibold","bold","heavy","black"].includes(c.weight)
}
function count(axis: Axis, p: DialPlan) {
  return axis==="distance" ? p.km.length + 1 : counts[axis]
}
// 每个词条恰好是一个标签。开标签补齐对应结束标签送审，闭标签用栈核对。
function tag(t: string) {
  if (typeof t !== "string" || t.length>8192) return null
  const m = /^<(\/?)([A-Za-z]+)([^<>]*?)(\/?)>$/.exec(t)
  if (!m || m[2]==="svg") return null
  const name = m[2]
  if(m[1]) return t==="</"+name+">" && safeVector("<"+name+">"+t) ? "/"+name : null
  if(m[4]) return safeVector(t) ? "" : null
  return safeVector(t+"</"+name+">") ? name : null
}
function layersValid(p: DialPlan, text: boolean) {
  const layers = text ? p.text : p.layers
  const size = text ? p.captions.length : p.vectors.length
  if (!Array.isArray(layers) || !layers.length || layers.length>64) return false
  const tags = text ? [] : p.vectors.map(tag)
  if(tags.includes(null)) return false
  let stack: string[] = []
  let total = 0, bytes = 0, items = 0, hasStatus = false
  for(const l of layers) {
    if(!l || typeof l!=="object" || !exact(l,["on","frames"]) ||
       !Array.isArray(l.on) || l.on.length>4 || new Set(l.on).size!==l.on.length ||
       !Array.isArray(l.frames)) return false
    let n=1
    for(const axis of l.on) {
      if(typeof axis!=="string" || !Object.prototype.hasOwnProperty.call(counts,axis)) return false
      n*=count(axis,p)
    }
    if(n>2048 || l.frames.length!==n) return false
    let next: string[] | undefined
    let longest=0, largest=0, statusEveryFrame = true
    for(const frame of l.frames) {
      if(!Array.isArray(frame) || frame.length>1200 || (total+=frame.length)>60000) return false
      let length=0, status=false
      const end=stack.slice()
      for(const i of frame) {
        if(!Number.isInteger(i) || i<0 || i>=size) return false
        if(text) {
          if(p.captions[i].key==="status") status=true
          continue
        }
        length+=p.vectors[i].length
        const token=tags[i]
        if(!token) continue
        if(token[0]==="/") {
          if(end.pop()!==token.slice(1)) return false
        } else if(end.push(token)>19) return false
      }
      if(!status) statusEveryFrame=false
      // 同层所有候选帧必须从同一嵌套深度开始、以相同的分组栈结束。
      if(next && (next.length!==end.length || next.some((v,i)=>v!==end[i]))) return false
      next=end
      largest=Math.max(largest,frame.length)
      longest=Math.max(longest,length)
    }
    if(statusEveryFrame) hasStatus=true
    stack=next ?? []
    items+=largest
    bytes+=longest
  }
  return !stack.length && (text ? hasStatus && items<=32 : items<=2198 && bytes<=102000)
}
export function validateDial(obj: unknown): obj is DialPlan {
  if(!obj || typeof obj!=="object" || !exact(obj,["design","km","car","hideCar","vectors","layers","captions","text"])) return false
  const p=obj as DialPlan
  if(p.hideCar!==undefined && typeof p.hideCar!=="boolean") return false
  if(!["serif","default","rounded","monospaced"].includes(p.design) ||
     !Array.isArray(p.car) || p.car.length!==4 || !Array.isArray(p.km) || p.km.length>2047 ||
     !Array.isArray(p.vectors) || !p.vectors.length || p.vectors.length>5000 ||
     !Array.isArray(p.captions) || p.captions.length>600 || !p.captions.every(caption)) return false
  const [x,y,w,h]=p.car
  if(!within(w,1,338) || !within(h,1,158) || !within(x,w/2,338-w/2) || !within(y,h/2,158-h/2)) return false
  for(let i=0;i<p.km.length;i++) {
    if(!within(p.km[i],0,100000) || (i>0 && p.km[i]<=p.km[i-1])) return false
  }
  let bytes=0
  for(const v of p.vectors) if(typeof v!=="string" || (bytes+=v.length)>900000) return false
  return layersValid(p,false) && layersValid(p,true)
}
function closest(km: number[], value: number|null) {
  if(value==null) return km.length
  let best=0
  while(best+1<km.length && value >= (km[best]+km[best+1])/2) best++
  return best
}
export function dialFrame(p: DialPlan, d: DialReadings) {
  const digits = d.range==null ? "" : String(d.range)
  const pane = (i: number) => d.windows[i]==="closed" ? 0 : d.windows[i]==="open" ? 1 : 2
  const first=d.windows.indexOf("open")
  const selection: Record<Axis,number> = {
    state: d.state==="ok" ? 0 : d.state==="warn" ? 1 : d.state==="low" ? 2 : 3,
    low: Number(d.state==="low"), ev: Number(d.ev), car: Number(d.car), ajar: Number(d.ajar),
    pct: d.pct ?? 101, energy: Number(d.pct!=null), digits: Math.min(5,digits.length),
    distance: closest(p.km,d.range), firstOpen: first>=0 && d.label.includes("车窗") ? first : 4,
    win0:pane(0), win1:pane(1), win2:pane(2), win3:pane(3),
  }
  const frame = (l: Layer) => l.frames[l.on.reduce((i,a)=>i*count(a,p)+selection[a],0)]
  const values: Record<CaptionKey,string> = {
    model:d.model, stamp:d.stamp, status:d.state==="ok"?d.label:"", energy:d.ev?"电量":"油量", pct:d.pct==null?"—":d.pct+"%",
    main:d.main, unit:d.unit, shortUnit:d.unit.replace(/车辆|时间/,""), full:d.main+" "+d.unit,
    km:"km", rangeLabel:"续航 km", code:"",
    digit0:digits[0], digit1:digits[1], digit2:digits[2], digit3:digits[3],
  }
  const lines: (Caption & {value:string})[] = []
  for(const layer of p.text) for(const i of frame(layer)) {
    const c=p.captions[i], value=c.key==="code"?c.code:values[c.key]
    if(value) lines.push({...c,value})
  }
  const tags:string[]=[]
  for(const l of p.layers) for(const i of frame(l)) tags.push(p.vectors[i])
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="338" height="158" viewBox="0 0 338 158">'+tags.join("")+"</svg>"
  return {lines,svg:safeVector(svg) ? svg : ""}
}
