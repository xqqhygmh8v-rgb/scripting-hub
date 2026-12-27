import type { Edition, Look } from "./lab-profile"
import type { StudioPlan } from "./lab-studio-plan"
import type { Positions } from "./local-placement"

// 工坊预览与小助手导入共用。输入只有颜色、图案枚举、浓度和图层位置，不接受用户 SVG 或代码。
export type Style = {
  accent: string
  pattern: "bolt" | "heart" | "bar" | "star"
  strength: number
  positions?: Positions
}

type Hex = `#${string}`
type Caption = StudioPlan["text"][number]
type Art = NonNullable<StudioPlan["art"]>[number]
const round = (n: number) => Math.round(n * 1000) / 1000
const channels = (s: Hex) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
function tint(from: Hex, to: Hex, amount: number): Hex {
  const end = channels(to)
  return `#${channels(from).map((v, i) =>
    Math.round(v + (end[i] - v) * amount).toString(16).padStart(2, "0")).join("")}`
}
function luminance(hex: Hex) {
  const [r, g, b] = channels(hex).map(c => c <= 10 ? c / 3294.6 : ((c / 255 + .055) / 1.055) ** 2.4)
  return .2126 * r + .7152 * g + .0722 * b
}

// 以车友选色为起点，分别约束两种背景上的强调色。浅黄和深紫也要能看清。
function palette(color: Hex, dark: boolean) {
  const paper: Hex = dark ? "#141923" : "#F6F8FC"
  const ink: Hex = dark ? "#F9FAFF" : "#101927"
  let accent = color
  for (let i = 1; i <= 10 && (dark ? luminance(accent) < .55 : luminance(accent) > .105); i++)
    accent = tint(color, ink, i / 10)
  const track = tint(paper, ink, dark ? .23 : .20)
  const good: Hex = dark ? "#84F3C4" : "#005D45"
  const alert: Hex = dark ? "#FFAC96" : "#97152B"
  return { paper, ink, accent, track, good, alert }
}
type Palette = ReturnType<typeof palette>

// 同一个轮廓用在双行字标旁、经典进度条和表盘上。路径坐标相对于中心。
const motifs = {
  bolt: "m-.8 -5.9h5.4l-3.5 4.6h3.5l-8.8 7.3 2.4 -5h-3.1z",
  heart: "m0 5.5c-1.2 -1.1 -5.8 -4 -5.8 -7.4a3.15 3.15 0 0 1 5.8 -1.6a3.15 3.15 0 0 1 5.8 1.6c0 3.4 -4.6 6.3 -5.8 7.4z",
  star: "m0 -6l1.85 3.85 4.15 .65 -3 3 .78 4.2 -3.78 -2 -3.78 2 .78 -4.2 -3 -3 4.15 -.65z",
  bar: "m-4 -4h8q1.5 0 1.5 1.5v5q0 1.5 -1.5 1.5h-8q-1.5 0 -1.5 -1.5v-5q0 -1.5 1.5 -1.5z",
}

// 保留商店经典字标的字形和画幅。O、D 用两片实色轮廓合成，避免部分系统填平内孔。
function wordmark(symbol: string, { paper, accent }: Palette) {
  const o = '<path d="M0 43.2C0 31.06 16.9 31.06 16.9 43.2V43.36H12.65V43.2C12.65 35.73 4.25 35.73 4.25 43.2V43.36H0Z"/>'
  const ring = o + '<g transform="translate(0 86.4) scale(1 -1)">' + o + '</g>'
  const letters = '<path fill-rule="evenodd" d="M.7 23 6.8 5.7H12L18 23H13.6L12.5 19.2H6.1L4.9 23ZM6.75 16.25H11.85L9.3 8.5ZM19.4 5.7H23.6V19.5H31.1V23H19.4ZM33.1 5.7H37.3V19.5H45V23H33.1Z"/>' +
    '<path d="M16.9 42.6H9.2V45.5H12.9C12.8 47.5 11.2 48.8 9.1 48.8C6.3 48.8 4.9 46.5 4.9 43.2S6.4 37.6 9.1 37.6Q11.5 37.6 12.55 39.25H16.6C15.89 36.25 13.1 34.1 9.1 34.1C3.9 34.1 .8 37.6 .8 43.2S3.9 52.3 9.1 52.3Q17.1 52.3 16.9 43.8Z"/>' +
    '<g transform="translate(18.3 0)">' + ring + '</g><g transform="translate(37 0)">' + ring + '</g>' +
    '<path d="M55.7 34.5H62.5C68.3 34.5 71.2 37.4 71.2 43.2V43.36H66.9V43.2C66.9 39.733 65.367 38 62.3 38H59.9V43.36H55.7Z"/>' +
    '<path d="M55.7 43.04H59.9V48.4H62.3C65.367 48.4 66.9 46.667 66.9 43.2V43.04H71.2V43.2C71.2 49 68.3 51.9 62.5 51.9H55.7Z"/>'
  return '<svg xmlns="http://www.w3.org/2000/svg" width="288" height="232" viewBox="0 0 72 58" preserveAspectRatio="none" stroke-linejoin="round">' +
    `<g fill="${accent}" stroke="${paper}" stroke-width="1.8">${letters}</g><g fill="${accent}">${letters}</g>` +
    `<path transform="translate(58 14) scale(1.5)" d="M0 0${symbol}" fill="${accent}" stroke="${paper}" stroke-width=".7"/></svg>`
}

const classicCar = (small: boolean): Look["car"] => small ? [79, 102, 139, 62] : [248, 104, 156, 67]

function classic(kind: "medium" | "small" | "tires", c: Palette, symbol: string, veil: number): Look {
  const { ink, accent, paper, good, alert } = c
  const small = kind !== "medium", tire = kind === "tires"
  const w = small ? 158 : 338
  const stop = (offset: number, opacity: number) =>
    `<stop offset="${offset}" stop-color="${paper}" stop-opacity="${round(opacity)}"/>`
  const cell = `<path d="M0 0${symbol}" fill="${accent}"/>`
  const cells = Array.from({ length: 10 }, (_, i) => `<g id="energyCell${i}">${cell}</g>`).join("")
  const shade = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="158" viewBox="0 0 ${w} 158" preserveAspectRatio="none">` +
    '<defs><linearGradient id="textShade" x2="1" y2="0">' +
    stop(0, .59 + .3 * veil) + stop(.35, .43 + .35 * veil) + stop(.75, .03 + .22 * veil) + stop(1, .15 * veil) +
    '</linearGradient><linearGradient id="baseShade" x2="0" y2="1">' +
    stop(0, .31 + .32 * veil) + stop(.41, .08 * veil) + stop(tire ? .62 : .75, .27 + .22 * veil) + stop(.94, 1) +
    '</linearGradient></defs>' +
    `<rect width="${w}" height="158" fill="url(#textShade)"/><rect width="${w}" height="158" fill="url(#baseShade)"/>` +
    '<defs>' + cells + '</defs></svg>'
  return {
    ink, accent, paper, good, alert, mark: accent, flip: false, shade, letters: wordmark(symbol, c),
    // 方图与横图分别取景，导入后按原画幅绘制。
    photo: [0, 0, w, 158],
    stamp: tire ? [24, 64, 31, 24] : small ? [28, 74.5, 36, 29] : [205, 66.5, 72, 58],
    car: tire ? [95, 81.5, 111, 43] : classicCar(small),
    warningX: 285, slots: {},
  }
}

// StudioPlan 只读几何图元。半透明层在读数区域叠加，边缘逐级淡出，保留照片中心。
function underlay(w: number, c: Palette, veil: number, left: boolean) {
  const result: Art[] = []
  const wash = (x: number, y: number, width: number, height: number, opacity: number) =>
    result.push({ kind: "rect", x, y, w: width, h: height, fill: c.paper, opacity: round(opacity) })
  wash(0, 0, w, 158, .17 + .45 * veil)
  for (let i = 0; i < 16; i++) {
    const h = 21 + 2 * i
    wash(0, 0, w, (left ? 24 : 56) + 2 * i, .052 + veil * .021)
    wash(0, 158 - h, w, h, .067 + veil * .023)
    if (left) wash(0, 0, 106 + 7 * i, 158, .039 + veil * .017)
  }
  wash(0, 157, w, 1, 1)
  return result
}

// 四个轮位以俯视车头朝上排列。告警只使用小助手传回的状态，未测得时保留占位符。
function wheels(art: Art[], text: Caption[], c: Palette, small: boolean) {
  const x = small ? 79 : 257, y = small ? 104 : 91
  const dx = small ? 40 : 47, dy = small ? 11 : 24
  const scale = small ? .6 : 1
  const point = (a: number, b: number) => round(x + scale * a) + " " + round(y + scale * b)
  const shell = "M" + point(-13,-20) + "Q" + point(-13,-29) + " " + point(-5,-29) +
    "H" + round(x+5*scale) + "Q" + point(13,-29) + " " + point(13,-20) +
    "V" + round(y+21*scale) + "Q" + point(13,29) + " " + point(5,29) +
    "H" + round(x-5*scale) + "Q" + point(-13,29) + " " + point(-13,21) + "Z"
  art.push({kind:"path",d:shell,fill:c.paper,stroke:c.ink,sw:small?1:1.5})
  art.push({kind:"path",fill:c.accent,d:
    "M"+point(-10,-15)+"Q"+point(0,-19)+" "+point(10,-15)+"L"+point(7,-6)+"H"+round(x-7*scale)+"Z"+
    "M"+point(-10,17)+"Q"+point(0,21)+" "+point(10,17)+"L"+point(7,11)+"H"+round(x-7*scale)+"Z"})
  const fields = ["tire0", "tire1", "tire2", "tire3"] as const
  fields.forEach((field, i) => {
    const side = i % 2 ? 1 : -1, axle = i < 2 ? -1 : 1
    const tx = x + side * dx, ty = y + axle * dy
    const wx = x + side * 17 * scale, wy = y + axle * 18 * scale
    art.push({kind:"path",d:`M${wx} ${round(wy-5*scale)}v${10*scale}`,stroke:c.accent,sw:small?2.2:3.6})
    text.push({field,x:tx,y:ty,w:small?39:47,size:small?13:19,color:c.ink,font:"rounded",weight:"bold"})
  })
  if (!small) text.push({field:"bar",x,y:y+2,w:22,size:10,color:c.ink,weight:"bold"})
}

function studio(small: boolean, tire: boolean, c: Palette, symbol: string, veil: number): StudioPlan {
  const { ink, accent, paper, track } = c
  const w = small ? 158 : 338
  const art = underlay(w, c, veil, !small && !tire)
  const text: Caption[] = []
  function label(field: Caption["field"], x: number, y: number, width: number, size: number,
                 color = ink, align: Caption["align"] = "center") {
    const big = field === "range" || field === "pct"
    text.push({ field, x, y, w: width, size, color, align, font: big ? "rounded" : "default",
      weight: big ? "heavy" : field === "stamp" ? "medium" : "bold" })
  }
  function strip(x: number, y: number, step: number) {
    for (let i = 0; i < 10; i++) {
      // 只有满格才点亮最后一枚，0% 和无读数均保留底纹。
      const at = i === 0 ? 1 : i === 9 ? 100 : i * 10 + 5
      art.push({kind:"path", d:`M${round(x + step*i)} ${y}${symbol}`, fill:track, lit:accent, at})
    }
  }
  let car: NonNullable<StudioPlan["car"]>
  if (small) {
    label("car", tire ? 88 : 79, 15, tire ? 112 : 130, 13)
    label("range", 40, tire ? 36 : 42, 55, tire ? 20 : 23, ink, "trailing")
    label("km", 79, tire ? 39 : 46, 19, 10)
    label("pct", 119, tire ? 36 : 42, 51, tire ? 17 : 19, accent)
    label("status", 43, 141, 68, 10, accent)
    label("stamp", 114, 141, 68, 9.5)
    if (tire) {
      art.push({kind:"path", d:"M21 15"+symbol, fill:accent})
      car = { x:79, y:65, w:98, h:38 }
      art.push({kind:"rect",x:9,y:83,w:140,h:43,r:14,fill:paper,opacity:.67})
      wheels(art, text, c, true)
    } else {
      strip(20.5, 65, 13)
      car = { x:79, y:103, w:131, h:56 }
    }
  } else {
    label("car", 112, 19, 194, 16, ink, "leading")
    label("stamp", 270, 19, 103, 11, ink, "trailing")
    if (tire) {
      label("range", 51, 47, 74, 28, ink, "trailing")
      label("km", 101, 53, 21, 11)
      label("pct", 148, 47, 61, 21, accent)
      strip(27, 69, 15)
      car = { x:95, y:105, w:152, h:56 }
      label("status", 54, 141, 86, 11, accent)
      label("lock", 139, 141, 77, 11)
      art.push({kind:"rect",x:188,y:39,w:137,h:106,r:24,fill:paper,opacity:.73})
      wheels(art, text, c, false)
    } else {
      // 弧线按真实百分比连续描绘。图案位于弧底开口，避免挡住公里数。
      art.push({kind:"arc",x:75,y:92,r:52,start:141,end:399,stroke:track,lit:accent,sw:6})
      art.push({kind:"path", d:"M75 113"+symbol, fill:accent})
      label("range", 75, 75, 80, 30)
      label("km", 75, 96, 35, 11)
      label("type", 49, 138, 29, 11)
      label("pct", 92, 136, 57, 19, accent)
      car = { x:233, y:82, w:180, h:78 }
      label("status", 187, 138, 84, 12, accent)
      label("lock", 278, 138, 83, 11)
    }
  }
  return { engine:"studio1", art, text, car }
}

// 画布拖动与导出以同一套模板为准，取几何信息后不保留图元。
type Box = Look["car"]
export function layoutGuide(layout: "classic" | "signature" | "tires", small: boolean):
  { car: Box; name: Box; reserved: Box[] } {
  if (layout === "classic") return {
    car: classicCar(small),
    // 中号按有车牌时的整组宽度限位，隐私模式下仍沿用相同的左边距。
    name: small ? [49.5, 14, 79, 13] : [92, 21, 162, 20],
    reserved: small ? [[51, 42, 82, 41], [48, 67, 76, 12], [28, 74.5, 36, 29]] :
      [[81, 82, 144, 103], [317, 21, 22, 22], [285, 51, 74, 22], [205, 66.5, 72, 58]],
  }
  const {car, text} = studio(small, layout === "tires", palette("#146CC0", false), motifs.bar, .5)
  const box = (t: Caption): Box => [t.x, t.y, t.w, t.size]
  return {
    car: [car!.x, car!.y, car!.w, car!.h],
    name: box(text.find(t => t.field === "car")!),
    reserved: text.filter(t => t.field !== "car").map(box),
  }
}

export function makeEdition(style: Style): Edition {
  const accent = style.accent
  if (typeof accent !== "string" || !/^#[\da-f]{6}$/i.test(accent) ||
      typeof style.pattern !== "string" || !Object.prototype.hasOwnProperty.call(motifs, style.pattern) ||
      !Number.isFinite(style.strength) || style.strength < 0 || style.strength > 100) {
    throw new Error("主题配色、进度条图案或背景浓度有误")
  }
  const symbol = motifs[style.pattern], veil = style.strength / 100
  const mini: Record<string, StudioPlan> = {}
  const edition: Edition = {
    engine: "studio2", studio: true, layer: "wide", classic: {}, layers: {}, meters: {}, tuning: {}, mini,
  }
  for (const tone of ["light", "dark"]) {
    const colors = palette(accent as Hex, tone === "dark")
    for (const kind of ["medium", "small", "tires"] as const) {
      edition.classic[kind + "-" + tone] = classic(kind, colors, symbol, veil)
    }
    edition.layers["wide-" + tone] = studio(false, false, colors, symbol, veil)
    edition.layers["small-" + tone] = studio(true, false, colors, symbol, veil)
    edition.layers["tire-" + tone] = studio(false, true, colors, symbol, veil)
    mini[tone] = studio(true, true, colors, symbol, veil)
  }
  return edition
}
