// Display preferences are independent of the route, data and map settings.
import {get, memo} from './storage'
import type {Color, DynamicShapeStyle, LinearGradient} from 'scripting'

type Hex = `#${string}`
// Semantic fills are shared by all widget sizes and the settings views.
// Keep the existing preset identifier: saved background and mode colours win.
export const glacier38={
  exit:{light:'#E4F3FB',dark:'#19344A'},
  metrics:{light:'#C6DCF5',dark:'#233F5E'},
  track:{light:'#A7C1E1',dark:'#40597A'},
  card:{light:'#F3F8FD',dark:'#1B3248'},
  media:{light:'#E7F1FD',dark:'#1B324A'},
  ai:{light:'#E1F4EF',dark:'#16393C'},
  chip:{light:'#CEE3F8',dark:'#254664'},
  positive:{light:'#C8ECE4',dark:'#164945'},
  soft:{light:'#D9E8FA',dark:'#294261'},
  line:{light:'#C6DAEA',dark:'#33516B'},
  ink:{light:'#152E49',dark:'#F0F7FF'},
  muted:{light:'#445F76',dark:'#AFC8DE'},
  blue:{light:'#3159A5',dark:'#A7CAFF'},
  green:{light:'#066860',dark:'#69DFC3'},
  amber:{light:'#894A12',dark:'#FFC390'},
  red:{light:'#AE283E',dark:'#FF898E'},
  selected:{light:'#3159A5',dark:'#325E96'}
} as const
export type Theme35 = {
  scheme:'auto'|'light'|'dark'
  widget:Hex
  widgetEnd:Hex|null
  linked:boolean
  page:Hex
  pageEnd:Hex|null
  direct:Hex
  rule:Hex
  proxy:Hex
}
export const swatches35 = [
  ['冰川','#5964CC'], ['淡紫','#B39AEA'], ['暖橙','#F58B29'], ['天空蓝','#3585EA'],
  ['薄荷绿','#24B78A'], ['葡萄紫','#8652EE'], ['石墨灰','#777687']
] as const
export const default35:Theme35 = {
  scheme:'auto',widget:'#5964CC',widgetEnd:null,linked:true,page:'#B39AEA',pageEnd:null,
  direct:'#2680EC',rule:'#4161AF',proxy:'#F23E66'
}
const appearanceKey='manual451.appearance35'
const hex=(channels:number[])=>('#'+channels.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('').toUpperCase()) as Hex
export function picked35(value:Color|string|undefined):Hex|undefined{
  if(typeof value!=='string'||value.length>80)return
  const v=value.trim()
  if(/^#[\da-f]{6}([\da-f]{2})?$/i.test(v))return v.slice(0,7).toUpperCase() as Hex
  if(/^#[\da-f]{3}$/i.test(v))return ('#'+[...v.slice(1)].map(c=>c+c).join('')).toUpperCase() as Hex
  const m=/^rgba?\(\s*([.\d]+)\s*,\s*([.\d]+)\s*,\s*([.\d]+)\s*(?:,\s*[.\d]+\s*)?\)$/i.exec(v)
  if(m){
    const rgb=m.slice(1,4).map(Number)
    if(rgb.every(n=>n>=0&&n<=255))return hex(rgb)
  }
  const hsl=/^hsla?\(\s*([+-]?[\d.]+)(?:deg)?\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*[\d.]+\s*)?\)$/i.exec(v)
  if(hsl){
    const [h,s,l]=hsl.slice(1,4).map(Number)
    if(!Number.isFinite(h)||!(s>=0&&s<=100&&l>=0&&l<=100))return
    const a=s/100*Math.min(l/100,1-l/100)
    return hex([0,8,4].map(n=>{
      const k=(n+(h%360)/30+12)%12
      return 255*(l/100-a*Math.max(-1,Math.min(k-3,9-k,1)))
    }))
  }
  const names:Record<string,Hex>={red:'#FF0000',green:'#00A851',blue:'#007AFF',purple:'#8652EE',pink:'#F23E66',orange:'#FF8000',yellow:'#FFDD00',black:'#000000',white:'#FFFFFF',gray:'#808080',teal:'#199E97',cyan:'#00FFFF',brown:'#A2845E',mint:'#24B78A',indigo:'#5856D6',magenta:'#FF00FF'}
  const key=v.replace(/^system/i,'').toLowerCase()
  if(Object.prototype.hasOwnProperty.call(names,key))return names[key]
}
export function readTheme35():Theme35{
  const raw=get(appearanceKey)
  if(!raw||typeof raw!=='object')return {...default35}
  const value={...default35}
  if(raw.scheme==='light'||raw.scheme==='dark')value.scheme=raw.scheme
  value.linked=raw.linked!==false
  for(const k of ['widget','page','direct','rule','proxy'] as const)value[k]=picked35(raw[k])||default35[k]
  for(const k of ['widgetEnd','pageEnd'] as const)value[k]=picked35(raw[k])||null
  return value
}
export function saveTheme35(next:Theme35){
  if(!memo(appearanceKey,next))return false
  const saved=readTheme35()
  if(!(Object.keys(default35) as (keyof Theme35)[]).every(k=>saved[k]===next[k]))return false
  current=saved
  return true
}
const channels=(s:Hex)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))
function mix(base:Hex,accent:Hex,amount:number){
  const c=channels(accent)
  return hex(channels(base).map((v,i)=>v+(c[i]-v)*amount))
}
export function canvas35(theme:Theme35,page=false,compact=false):DynamicShapeStyle|LinearGradient{
  const own=page&&!theme.linked, first=own?theme.page:theme.widget,last=(own?theme.pageEnd:theme.widgetEnd)||first
  const gradient=(a:Hex,b:Hex):Extract<LinearGradient,{colors:Color[]}>=>({colors:[a,b],startPoint:{x:0,y:0},endPoint:{x:1,y:1}})
  // Protect text against arbitrary near-white and near-black user swatches.
  const lightEnd=mix('#FBFBFF',last,.17)
  const darkStart=mix('#110E1B',first,compact ? .38 : .25)
  const light=gradient(mix('#FFFFFF',first,.065),luminance(lightEnd)<.69?mix('#FBFBFF',last,.13):lightEnd)
  const dark=gradient(luminance(darkStart)>.04?mix('#110E1B',first,.155):darkStart,mix('#0D0D13',last,compact ? .115 : .055))
  // Keep all saved palettes and explicit two-colour choices independent.
  if(first==='#5964CC'&&last===first){
    light.colors=['#D8E5F7','#D7E9F4','#D4ECEA']
    dark.colors=['#14233D','#102030','#112C31']
  }
  // A widget host may render its background outside the content environment.
  return theme.scheme==='dark'?dark:theme.scheme==='light'?light:{light,dark}
}
export function scheme35(t:Theme35){return t.scheme==='auto'?undefined:t.scheme}
export function environment35(t:Theme35){
  return t.scheme==='auto'?undefined:{colorScheme:t.scheme}
}
// Bound the ink luminance, including custom white, black and saturated colors.
function luminance(c:Hex){
  const [r,g,b]=channels(c).map(x=>x<=10?x/3294.6:((x/255+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
}
// Choose the higher-contrast checkmark for an opaque preset swatch.
export function swatchInk39(color:Hex){
  return luminance(color)>.17913?'#000000' as const:'#FFFFFF' as const
}
export function modeInk35(hex:Hex){
  let light=hex,dark=hex
  for(let n=0;n<12&&luminance(light)>.112;n++)light=mix(light,'#120E1C',.12)
  for(let n=0;n<12&&luminance(dark)<.365;n++)dark=mix(dark,'#FFFFFF',.16)
  return {light,dark}
}
let current:Theme35|undefined
export function appearance35(){return current??(current=readTheme35())}
