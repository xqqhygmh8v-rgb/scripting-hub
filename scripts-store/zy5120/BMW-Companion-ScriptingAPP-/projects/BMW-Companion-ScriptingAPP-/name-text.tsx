import { Text, type CommonViewProps } from "scripting"
import { nameProps, type NamePaint } from "./name-color"

export function nameText({value,paint,...style}:CommonViewProps & {key?:string|number;value:string;paint?:NamePaint}){
  const {styledText}=nameProps(value,paint,style.foregroundStyle)
  if(!styledText)return <Text {...style}>{value}</Text>
  // 让浅色车名在图案高光上也有轮廓，已有的经典布局投影保持不变。
  const colors=styledText.content.map(t=>typeof t==="string"?"":String(t.foregroundColor??""))
  const pale=colors.some(c=>/^#[ABCDEF][A-F0-9][ABCDEF]/i.test(c))
  const halo=style.shadow??(pale?{color:"rgba(0,0,0,0.78)" as const,radius:1.2}:undefined)
  return <Text {...style} {...(halo?{shadow:halo}:{})} styledText={{...styledText,font:style.font,fontWeight:style.fontWeight,fontDesign:style.fontDesign}}/>
}
