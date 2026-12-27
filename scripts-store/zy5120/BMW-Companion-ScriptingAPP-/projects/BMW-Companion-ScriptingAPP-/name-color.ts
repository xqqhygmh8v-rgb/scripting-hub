import type { Color } from "scripting"

type Run = { text:string; color?:string }
export type DayColors = {light:string[];dark:string[]}
export type NamePaint = string[] | Run[] | (DayColors & {tone:"light"|"dark"})
type Names = {customDisplayNames?:Record<string,string>;customDisplayName?:string}
const named:Record<string,string>={
  红:"FF0000",橙:"FF8200",黄:"FFCC00",绿:"00A65A",青:"00B9CC",蓝:"0000FF",紫:"9546DD",粉:"FF5797",
  黑:"000000",白:"FFFFFF",灰:"888888",金:"E9AF41",银:"BEC6D5",深蓝:"103590",天蓝:"2595FF",浅蓝:"66BFFF",
}
function hex(token:string):string|undefined {
  const v=token.toUpperCase().replace(/\s/g,"")
  const key=v.replace(/色$/,"")
  if(Object.prototype.hasOwnProperty.call(named,key))return "#"+named[key]
  if(/^#?[0-9A-F]{6}$/.test(v))return "#"+v.replace(/^#/,"")
  const rgb=/^RGB\((\d{1,3}),(\d{1,3}),(\d{1,3})\)$/.exec(v)
  if(!rgb || rgb.slice(1).some(c=>Number(c)>255))return
  return "#"+rgb.slice(1).map(c=>Number(c).toString(16).padStart(2,"0")).join("").toUpperCase()
}
// 完整配对才生效。保留未完成的标签、原有方括号昵称和纯文本。
export function parseName(value:string) {
  const raw=value.trim(), runs:Run[]=[]
  const tag=/\[([^\[\]\/\r\n]{1,32})\]([^\[\]\r\n]+)\[\/([^\[\]\/\r\n]{1,32})\]/g
  let cursor=0,m:RegExpExecArray|null
  if(raw.length<=1024)while((m=tag.exec(raw))){
    const color=hex(m[1])
    if(!color || (hex(m[3])!==color && !(/^RGB\(/i.test(m[1])&&/^RGB$/i.test(m[3]))))continue
    if(cursor<m.index)runs.push({text:raw.slice(cursor,m.index)})
    runs.push({text:m[2],color})
    cursor=tag.lastIndex
  }
  if(!cursor)return {text:raw,runs:undefined}
  if(cursor<raw.length)runs.push({text:raw.slice(cursor)})
  while(runs.length && !runs[0].text.trim())runs.shift()
  while(runs.length && !runs[runs.length-1].text.trim())runs.pop()
  if(!runs.length)return {text:"",runs:undefined}
  runs[0].text=runs[0].text.trimStart()
  const last=runs[runs.length-1]
  last.text=last.text.trimEnd()
  return {text:runs.map(r=>r.text).join(""),runs}
}

export function vehicleColors(settings:Names,vin?:string,theme?:NamePaint):NamePaint|undefined {
  const key=vin?.trim().toUpperCase()
  const raw=(key?settings.customDisplayNames?.[key]:undefined)??settings.customDisplayName??""
  return parseName(raw).runs??theme
}
export function validPalette(v:unknown):v is string[] {
  return Array.isArray(v) && v.length>=1 && v.length<=3 && v.every(c=>typeof c==="string"&&/^#[a-fA-F0-9]{6}$/.test(c))
}
export function nameProps(name:string,paint?:NamePaint,ink?:unknown) {
  if(paint && !Array.isArray(paint)){
    // 插画里可能是白天的夜空，或深色主题中的浅底铭牌。按车名原字色选择可读的一组。
    let tone=paint.tone
    if(typeof ink==="string" && /^#([a-f0-9]{3}|[a-f0-9]{6})$/i.test(ink)){
      const rgb=ink.length===4?ink.slice(1).split("").map(c=>c+c).join(""):ink.slice(1)
      const n=parseInt(rgb,16)
      tone=(n>>16)*.2126+((n>>8)&255)*.7152+(n&255)*.0722>145?"dark":"light"
    }
    paint=paint[tone]
  }
  if(!paint?.length)return {children:name}
  let runs:Run[]
  if(validPalette(paint)){
    const words=name.match(/\s*\S+\s*/g)??[name]
    runs=words.map((text,i)=>({text,color:paint[Math.min(i,paint.length-1)]}))
  }else{
    runs=paint as Run[]
    // 车辆切换、隐私名称和示例数据不能用另一辆车的文字替换。
    if(runs.map(r=>r.text).join("")!==name)return {children:name}
  }
  return {styledText:{content:runs.map(r=>r.color?{content:r.text,foregroundColor:r.color as Color}:r.text)}}
}
