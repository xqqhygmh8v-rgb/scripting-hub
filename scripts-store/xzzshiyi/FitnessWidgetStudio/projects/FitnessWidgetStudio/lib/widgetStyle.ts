import { Script } from "scripting"
import type { Style, Settings } from "./settings"
import type { Swatch } from "./types"

// Backward-compatible: use the existing app preference as the single source
// of truth. Never read the full library or write a separate selected state.
const PREFS = "fitness-widget-studio.appearance.v1"
const ASSETS = "lib/widget-assets"

function decodeID(value:unknown):{id:string, family:string, index:number} {
  if(typeof value==="string" && /^[A-F]$/.test(value))return {id:value,family:"base",index:value.charCodeAt(0)-65}
  if(typeof value==="string" && /^[A-Z][1-6]$/.test(value))return {id:value,family:value[0],index:Number(value[1])-1}
  return {id:"U2",family:"U",index:1}
}

function paletteNumber(value: unknown) {
  if(typeof value!=="string" || !/^P[0-9]{3}$/.test(value))return 0
  const number=Number(value.slice(1))
  return number>=1 && number<=198?number:0
}

function readSelected(file:string,index:number) {
  // File names are constructed exclusively from validated built-in identifiers.
  // The generated files are immutable script assets, never user-supplied code.
  const raw=FileManager.readAsStringSync(Script.directory+"/"+ASSETS+"/"+file)
  return JSON.parse(raw.split(String.fromCharCode(10))[index]??"")
}

const hex=(v:unknown)=>typeof v==="string" && /^#[0-9a-fA-F]{6}$/.test(v)
function validPigments(p:any) {
  return !!p && ["bg","end","ink","muted","line","pane"].every(k=>hex(p[k])) &&
    ["acc","read","pale"].every(k=>Array.isArray(p[k]) && p[k].length===3 && p[k].every(hex))
}

export function loadWidgetSelection() {
  let input:Partial<Settings>={}
  try {
    const raw=Storage.get<unknown>(PREFS)
    const value=typeof raw==="string"?JSON.parse(raw):raw
    if(value!==null && typeof value==="object")input=value
  }catch{ /* settings unavailable: use original U2 default */ }
  return resolveWidgetSelection(input)
}
export function resolveWidgetSelection(input:Partial<Settings>) {
  const {id,family,index}=decodeID(input.style)
  const style:Style=readSelected("styles-"+family+".jsonl",index)
  const badge=id==="U2"?"rings":id==="U6"?"tracks":id==="F2"?"icons":"vector"
  if(!style || style.id!==id || style.family!==family || style.index!==index ||
    style.badge!==badge || !paletteNumber(style.palette) || typeof style.name!=="string" ||
    style.summary!==(badge==="rings"||badge==="tracks"?"stack":badge==="icons"?"rows":"art") ||
    style.timeline!==(badge==="rings"||badge==="tracks"?"bars":badge==="icons"?"caps":"art") ||
    style.smallTimeline!==(family==="H"||family==="V"||id==="X6"))throw new Error("Invalid desktop style asset")
  const n=paletteNumber(input.palettes?.[style.id])||paletteNumber(style.palette)
  const swatch:Swatch=readSelected("palette-"+Math.floor((n-1)/8)+".jsonl",(n-1)%8)
  if(!swatch || paletteNumber(swatch.id)!==n || typeof swatch.name!=="string" || typeof swatch.group!=="string" ||
    !validPigments(swatch.light) || !validPigments(swatch.dark))throw new Error("Invalid desktop palette asset")
  return {style,swatch,openRing:badge==="rings"&&input.openRing===true}
}