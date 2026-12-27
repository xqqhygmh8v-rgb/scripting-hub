import { Text } from "scripting"
import { nameText } from "./name-text"

// 拼成一个有基线的文本，让数字与单位一起参与布局，字体随主题槽位缩放。
type Props = Parameters<typeof nameText>[0] & {field?: string}

export function readingText({field, value, ...style}: Props) {
  const size = typeof style.font === "number" ? style.font : 10
  const width = style.frame && "width" in style.frame && typeof style.frame.width === "number" ? style.frame.width : Infinity
  const normal = () => nameText({...style, value})
  if (!value || value === "—") return normal()
  const weight = style.fontWeight ?? "semibold"
  const rich = (content: (string | {content: string, font: number})[], base: number, lines = 1) => {
    const {paint, ...props} = style
    return <Text {...props} lineLimit={lines} minScaleFactor={0.45}
      styledText={{content, font:base, fontWeight:weight, fontDesign:style.fontDesign}}/>
  }
  if (field && /^tire[0-3]$/.test(field) && /^\d+(?:\.\d+)?$/.test(value)) {
    const unit = Math.min(size * .69, Math.max(size * .48, (width - size * 1.55) / 2.05))
    return rich([value, {content:" Bar",font:unit}], size)
  }
  if (field !== "cons" && field !== "consumption") return normal()
  // 部分旧快照只记 L 或 kWh。仅在已知的能耗字段补充分母，保留其他单位。
  const entries = value.split(/\s*·\s*/).map(part => /^(\d+(?:[.,]\d+)?)\s*(kWh|L)(?:\s*\/\s*100\s*km)?$/i.exec(part))
  if (entries.length > 2 || entries.some(x => !x)) return normal()
  const stack = entries.length === 2 && (!Number.isFinite(width) || width < size * 15)
  const base = stack ? size * .53 : size
  const content = entries.flatMap((entry, i) => {
    const unit = entry![2].toLowerCase()==="l" ? "L" : "kWh"
    const scale = Math.min(.82, Math.max(.58, (width/base - .56*entry![1].length) / (unit==="L"?4.55:6)))
    return [(i ? stack ? "\n" : " · " : "") + entry![1], {content:" "+unit+"/100km",font:base*scale}]
  })
  return rich(content, base, stack ? 2 : 1)
}

export function pressureRow(left:string, right:string, front:boolean) {
  const tire = (value:string) => value==="—" ? [value] : [value,{content:" Bar",font:7}]
  return <Text font={10.5} lineLimit={1} minScaleFactor={.55} styledText={{font:10.5,
    content:[front?"左前 ":"左后 ",...tire(left),front?"   右前 ":"   右后 ",...tire(right)]}}/>
}
