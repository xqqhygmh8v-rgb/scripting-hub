import { loadPainter } from "./widget-painters/loader"
import type { Painter } from "./vectorScene"
import type { compileSvgCanvas } from "./svgCanvas"
type Renderer = { painter:Painter, converter?:typeof compileSvgCanvas }

export async function loadSelectedRenderer(family:string):Promise<Renderer>{
  let timer:number|undefined
  try{
    // Direct U-family Canvas never imports the general SVG geometry parser.
    const conversion=family==="U"?Promise.resolve(undefined):import("./svgCanvas").then(m=>m.compileSvgCanvas)
    const [painter,converter]=await Promise.race([
      Promise.all([loadPainter(family),conversion]),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("Selected style load timeout")),1500)}),
    ])
    if(typeof painter!=="function"||(family!=="U"&&typeof converter!=="function"))throw new Error("Invalid selected renderer")
    return {painter,converter}
  }finally{clearTimeout(timer)}
}