import { paint } from "./artwork"
import { sceneFromPaint } from "./vectorScene"
import type { PaintRequest } from "./vectorScene"
import type { DisplayData } from "./goals"
import type { Palette } from "./appearance"
export * from "./vectorScene"
export function vectorScene(data:DisplayData,p:Palette,medium:boolean,caption="",clear=false,pen?:PaintRequest["pen"]){
  return sceneFromPaint(paint,data,p,medium,caption,clear,pen)
}