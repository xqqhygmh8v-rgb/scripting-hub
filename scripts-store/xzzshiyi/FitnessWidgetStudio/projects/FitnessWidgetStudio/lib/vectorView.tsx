import { previewInk } from "./draw"
import { vectorScene } from "./vector"
import { VectorFace } from "./vectorFace"
import type { VectorProps } from "./vectorFace"

export function VectorView(props:VectorProps) {
  const {data,p,medium,caption,clear,preview}=props
  const pen = preview && p.style.family==="U" && p.style.badge==="vector" ? previewInk() : undefined
  const scene = vectorScene(data,p,medium,caption,clear,pen)
  return VectorFace({...props,scene,pen})
}