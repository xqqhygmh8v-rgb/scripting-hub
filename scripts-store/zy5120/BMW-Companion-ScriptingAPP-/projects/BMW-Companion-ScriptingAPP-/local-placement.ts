import type { Layout } from "./local-format"
import type { Look } from "./lab-profile"
import type { StudioPlan } from "./lab-studio-plan"
import { layoutGuide, type Style } from "./local-style"

export type ElementKey = "car" | "name"
type Family = "small" | "medium" | "large"
type Key = `${Layout}.${Family}.${ElementKey}`
type Shift = { x:number; y:number; scale:number }
export type Positions = Partial<Record<Key, [number, number, number]>>
const zero = (): Shift => ({ x:0, y:0, scale:1 })
const guides = new Map<string, ReturnType<typeof layoutGuide>>()
function guide(layout: Layout, family: Family) {
  const small = family === "small", key = layout + (small ? ".s" : ".w")
  let g = guides.get(key)
  if (!g) { g = layoutGuide(layout, small); guides.set(key, g) }
  return g
}
const clamp = (n:number, lo:number, hi:number) => Math.max(lo, Math.min(hi, n))
const precision = (n:number) => Math.round(n*1000)/1000

// 位移在 158 或 338 的原稿坐标计算，深色和浅色复用。文字放到读数或告警上时，
// 就近靠到空位，避免导出后因重要字段互相遮挡而被小助手拒绝显示。
function constrain(layout: Layout, family: Family, element: ElementKey, next: Shift, importing=false): Shift {
  if (![next.x,next.y,next.scale].every(Number.isFinite)) return zero()
  const g = guide(layout, family)
  const [cx,cy,w,h] = g[element], width = family === "small" ? 158 : 338
  const name = element === "name"
  const inset = name ? 9 : 4
  // 老包仍按原始画布范围验证。展示和拖动都要给胎压示意图留出空间。
  const protect = !importing && layout==="tires" && !name
  const edge = protect && family!=="small" ? 187 : width-inset
  const floor = protect && family==="small" ? 85 : 137.5
  const scale = clamp(precision(next.scale), .65, Math.min(1.25, Math.floor((edge-inset)/w*1000)/1000))
  const sw = w*scale, sh = h*scale
  const left = sw/2+inset, top = name ? sh*.64+5 : sh/2+4
  const right = edge-sw/2, bottom = name ? 133-sh*.64 : floor-sh/2
  const x = clamp(cx+next.x,left,right), y = clamp(cy+next.y,top,bottom)
  if (!name) return { x:precision(x-cx), y:precision(y-cy), scale }
  const avoid = g.reserved.map(([tx,ty,tw,th])=>({
    tx,ty,dx:(sw+tw)*.5-.08*Math.min(sw,tw),dy:(sh+th)*.46,
  }))
  const free = (x:number,y:number) => avoid.every(b=>Math.abs(b.tx-x)>=b.dx-.001 || Math.abs(b.ty-y)>=b.dy-.001)
  if (free(x,y)) return {x:precision(x-cx),y:precision(y-cy),scale}
  let best = Infinity, result = zero()
  const xs = [x,left,right], ys = [y,top,bottom]
  for (const b of avoid) { xs.push(b.tx-b.dx,b.tx+b.dx); ys.push(b.ty-b.dy,b.ty+b.dy) }
  for (const px of xs) for (const py of ys) {
    if (px<left || py<top || px>right || py>bottom) continue
    const d = (px-x)**2+(py-y)**2
    if (d < best && free(px,py)) {
      best = d
      result = {x:precision(px-cx),y:precision(py-cy),scale}
    }
  }
  return result
}

export function validPositions(v:unknown):v is Positions {
  if (!v || typeof v!=="object" || Array.isArray(v) || Object.getPrototypeOf(v)!==Object.prototype) return false
  const keys = Reflect.ownKeys(v)
  if (!keys.length || keys.length>18) return false
  return keys.every(k=>{
    if (typeof k!=="string" || !/^(classic|signature|tires)\.(small|medium|large)\.(car|name)$/.test(k)) return false
    const a = Object.getOwnPropertyDescriptor(v,k)?.value
    if (!Array.isArray(a) || a.length!==3 || Reflect.ownKeys(a).length!==4 ||
      ![a[0],a[1],a[2]].every(Number.isFinite)) return false
    const [layout,family,element] = k.split(".") as [Layout,Family,ElementKey]
    const p = constrain(layout,family,element,{x:a[0], y:a[1], scale:a[2]})
    return p.x===a[0] && p.y===a[1] && p.scale===a[2]
  })
}

export function hasPlacement(positions:Positions|undefined,layout:Layout,family:Family):boolean {
  return !!(positions?.[`${layout}.${family}.car`] || positions?.[`${layout}.${family}.name`])
}

export function placement(style:Style,layout:Layout,family:Family,element:ElementKey):Shift {
  const a=style.positions?.[`${layout}.${family}.${element}`]
  return a ? constrain(layout,family,element,{x:a[0],y:a[1],scale:a[2]}) : zero()
}
export function moveElement(style:Style,layout:Layout,family:Family,element:ElementKey,next:Shift):Style {
  const key:Key = `${layout}.${family}.${element}`
  const {x,y,scale}=constrain(layout,family,element,next)
  const positions = {...style.positions}
  if (x===0 && y===0 && scale===1) delete positions[key]
  else positions[key]=[x,y,scale]
  const updated: Style={...style,positions}
  if (!Object.keys(positions).length) delete updated.positions
  return updated
}

function box(positions:Positions,layout:Layout,family:Family,element:ElementKey):Look["car"]|null {
  const a = positions[`${layout}.${family}.${element}`]
  if (!a) return null
  const {x,y,scale}=constrain(layout,family,element,{x:a[0],y:a[1],scale:a[2]})
  const [cx,cy,w,h]=guide(layout,family)[element]
  return [cx+x,cy+y,w*scale,h*scale]
}

export function placedLook(look:Look,positions:Positions|undefined,family:Family):Look {
  if (!positions) return look
  const car=box(positions,"classic",family,"car"), name=box(positions,"classic",family,"name")
  if (!car && !name) return look
  const slots={...look.slots}
  if (name) {
    const [x,y,w,size]=name
    if (family==="small") {
      slots.t10x14=name
      slots.t10x17=name
    } else {
      const plateWidth=Math.max(40,44*size/20)
      const nameWidth=w-plateWidth-1
      slots.t11x21=[x-(plateWidth+1)/2,y,nameWidth,size]
      slots.t129x21=[x+(w-plateWidth)/2,y,plateWidth,Math.max(8,8.4*size/20)]
    }
  }
  return {...look,car:car??look.car,slots}
}

export function placedPlan(plan:StudioPlan,positions:Positions|undefined,layout:"signature"|"tires",family:Family):StudioPlan {
  if (!positions) return plan
  const car=box(positions,layout,family,"car"), name=box(positions,layout,family,"name")
  if (!car && !name) return plan
  return {...plan,
    car:car ? {x:car[0],y:car[1],w:car[2],h:car[3]} : plan.car,
    text:name ? plan.text.map(t=>t.field==="car" ? {...t,x:name[0],y:name[1],w:name[2],size:name[3]} : t) : plan.text,
  }
}
