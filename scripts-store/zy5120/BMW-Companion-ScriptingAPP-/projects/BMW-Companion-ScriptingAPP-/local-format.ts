// 工坊和小助手共用的文件格式。包里没有文件路径、脚本、SVG 或车况。
import { validPalette } from "./name-color"
import { validPositions } from "./local-placement"
import type { Style } from "./local-style"

export type Layout = "classic" | "signature" | "tires"
export type Tone = "light" | "dark"
export type Project = {
  name: string; author: string; tone: Tone; layout: Layout; style: Style; nameColors?:string[]
}
export type LocalPack = Project & {
  format: "BMW-MINI-Linker/Theme"; schema: 1
  images: Record<string,string>; cover: string
}

export function packageData(p:Project, images:Record<string,string>, cover:string):Data {
  // 逐字段输出，编辑草稿、原图和私有配置不能被意外带入。
  const {accent,pattern,strength,positions}=p.style
  const selected:LocalPack={format:"BMW-MINI-Linker/Theme", schema:1,
    name:p.name.trim(), author:p.author.trim(), layout:p.layout, tone:p.tone,
    style:{accent,pattern,strength,...(positions?{positions}:{})},images,cover,...(p.nameColors?{nameColors:p.nameColors}:{})}
  const data=Data.fromRawString(JSON.stringify(selected),"utf8")
  if(!data) throw Error("无法生成主题包")
  readPackage(data)
  return data
}

function check(ok:unknown, message="请选择工坊导出的 .bmwtheme.json 主题包"): asserts ok {
  if(!ok)throw Error(message)
}
function exact(value:unknown, keys:string[]) {
  check(value && typeof value==="object" && !Array.isArray(value)
    && Object.keys(value).length===keys.length && keys.every(k=>Object.prototype.hasOwnProperty.call(value,k)))
}
export function checkNames(name:string,author:string) {
  const valid=(v:string,n:number)=>typeof v==="string"&&v===v.trim()&&Array.from(v).length<=n&&
    !/[\x00-\x1f\x7f\u2028-\u202e\u2066-\u2069]/.test(v)
  check(valid(name,22)&&name.length>0,"请填写主题名称，最多 22 个字")
  check(valid(author,24),"署名最多 24 个字，可留空")
}
export function readPackage(data:Data):LocalPack {
  check(data && data.size>0 && data.size<=2*1024*1024,"主题包为空或超过 2 MB")
  let v:LocalPack
  try{v=JSON.parse(data.toRawString("utf8") || "")}catch{throw Error("文件无法读取，请重新导出主题包")}
  const palette=v?.nameColors
  exact(v,["format","schema","name","author","layout","tone","style","images","cover",...(palette===undefined?[]:["nameColors"])])
  check(palette===undefined||validPalette(palette),"车名颜色无效")
  check(v.format==="BMW-MINI-Linker/Theme")
  check(v.schema===1,"当前版本暂不支持这个主题包")
  checkNames(v.name,v.author)
  check(["classic","signature","tires"].includes(v.layout) && ["light","dark"].includes(v.tone))
  const positions=v.style?.positions
  exact(v.style,["accent","pattern","strength",...(positions===undefined?[]:["positions"])])
  check(positions===undefined||validPositions(positions),"车图或车名的位置无效，请重新导出")
  const {accent,pattern,strength}=v.style
  check(typeof accent==="string"&&/^#[0-9a-fA-F]{6}$/.test(accent)&&["bolt","heart","bar","star"].includes(pattern)
    &&Number.isFinite(strength)&&strength>=0&&strength<=100,"主题样式无效")
  const keys=["compact","clear","original"].flatMap(q=>[q+"-wide",q+"-small"])
  if(v.images?.["compact-large"]!==undefined)keys.push("compact-large","clear-large","original-large")
  exact(v.images,keys)
  for(const k of ["cover",...keys]){
    const raw=k==="cover"?v.cover:v.images[k]
    check(typeof raw==="string"&&raw.length<=175000&&raw.startsWith("/9j/"),"主题图片缺失或无效")
  }
  return v
}
