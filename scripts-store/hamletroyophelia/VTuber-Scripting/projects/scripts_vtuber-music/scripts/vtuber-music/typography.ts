type Ink=`#${string}`
type Weight="regular"|"medium"|"semibold"|"bold"

// Use the Japanese rounded face for kana and member names, keeping system
// fallback for localized UI, symbols and other scripts.
export function softType(text:string|undefined,size:number,weight:Weight="medium"){
  const japanese=/[ぁ-ヿ㐀-鿿]/u.test(text||"")
  if(japanese)return {font:{name:"HiraMaruProN-W4",size},fontWeight:weight==="bold"?"semibold" as const:"regular" as const}
  return {font:size,fontDesign:"rounded" as const,fontWeight:weight}
}

const component=(n:number)=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4
function luminance([r,g,b]:number[]){
  return .2126*component(r/255)+.7152*component(g/255)+.0722*component(b/255)
}
const hex=(rgb:number[]):Ink=>`#${rgb.map(x=>Math.round(x).toString(16).padStart(2,"0")).join("")}`

// Bound both ends of the gradient, even for white, yellow and navy oshi colors.
export function nameInk(color:Ink,dark:boolean,hero=false){
  const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
  const paper=dark?[255,255,255]:[18,23,45]
  const mix=(a:number[],b:number[],t:number)=>a.map((n,i)=>Math.round(n+(b[i]-n)*t))
  const target=dark ? .43 : .136
  function tone(input:number[]){
    for(let step=0;step<20;step++){
      const shade=mix(input,paper,step/20)
      if(dark?luminance(shade)>=target:luminance(shade)<=target)return shade
    }
    return paper
  }
  const start=tone(rgb)
  const accent=rgb[0]>rgb[2]?[190,54,141]:[70,79,211]
  const end=tone(mix(rgb,accent,hero ? .56 : .23))
  const colors=[hex(start),hex(end)]
  return {foregroundStyle:{colors,startPoint:"leading" as const,endPoint:"trailing" as const},
    ...(hero?{shadow:{color:`rgba(${rgb[0]},${rgb[1]},${rgb[2]},${dark ? .25 : .16})` as const,radius:2,x:0,y:1}}:{})}
}
