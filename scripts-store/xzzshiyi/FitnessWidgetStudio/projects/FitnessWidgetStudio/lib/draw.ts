import type { CanvasRenderingContext as Context } from "scripting"
import { mix } from "./appearanceBase"
import type { Palette } from "./appearance"
import type { Layout } from "./layout"

const PI = Math.PI
const TAU = 2 * PI

function dot(c: Context, x: number, y: number, r: number, color: string, edge?: string, width = 0) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke()
  }
}

function line(c: Context, x: number, y: number, x2: number, y2: number, width: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.stroke()
}

function arc(c: Context, x: number, y: number, r: number, start: number, length: number, pen: number, color: string) {
  if (length <= 0) return
  c.strokeStyle = color
  c.lineWidth = pen
  c.beginPath()
  c.arc(x, y, r, start, start + length)
  c.stroke()
}

function roundRect(c: Context, x: number, y: number, w: number, h: number, radius: number, color: string) {
  const r = Math.min(w / 2, h / 2, radius)
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
  c.fill()
}

// The three 24-unit line drawings from the gallery, fitted to 15 points.
function icon(c: Context, i: number, y: number, color: string) {
  c.save()
  c.translate(22.5, y - 7.5)
  c.scale(15 / 24, 15 / 24)
  c.lineWidth = 2.2
  c.strokeStyle = color
  if (i === 0) {
    dot(c, 14.6, 3.2, 2.05, color)
    c.beginPath()
    c.moveTo(5.2, 12)
    c.lineTo(6.6, 8.5)
    c.lineTo(11.7, 6.4)
    c.lineTo(14.9, 11)
    c.lineTo(18.6, 12.05)
    c.moveTo(11.7, 6.4)
    c.lineTo(10, 13)
    c.lineTo(14.4, 16.2)
    c.lineTo(15.9, 21.3)
    c.moveTo(10, 13)
    c.lineTo(8.2, 17.9)
    c.lineTo(4.1, 21)
    c.stroke()
  } else if (i === 1) {
    c.beginPath()
    c.moveTo(19.9, 15.6)
    c.bezierCurveTo(12.4, 18.5, 5.4, 11.4, 8.25, 3.85)
    c.bezierCurveTo(1, 6.7, 0.9, 16.3, 7.3, 19.9)
    c.bezierCurveTo(12.4, 22.7, 18.2, 20, 19.9, 15.6)
    c.closePath()
    c.stroke()
    line(c, 16.2, 3.7, 16.2, 9.2, 1.65, color)
    line(c, 13.45, 6.45, 18.95, 6.45, 1.65, color)
  } else {
    c.beginPath()
    c.moveTo(12, 2.2)
    c.bezierCurveTo(9.6, 6, 5.3, 10.3, 5.3, 14.4)
    c.arc(12, 14.4, 6.7, PI, 0, true)
    c.bezierCurveTo(18.7, 10.3, 14.4, 6, 12, 2.2)
    c.closePath()
    c.stroke()
    c.beginPath()
    c.lineWidth = 1.6
    c.moveTo(8.6, 14.6)
    c.quadraticCurveTo(8.7, 16.8, 10.7, 17.8)
    c.stroke()
  }
  c.restore()
}

function drawBadges(c: Context, l: Layout, p: Palette) {
  l.items.forEach(({ ratio, iconY }, i) => {
    const color = p.acc[i]
    switch (p.style.badge) {
      case "rings": {
        const radius = 21.9 - i * 6.69
        // U2-P119~24_50_1_0_23 has a symmetrical 50° opening at six o'clock.
        const gap = p.openRing ? 50 * PI / 180 : 0
        const start = gap ? (PI + gap) / 2 : -PI / 2
        const pen = p.openRing ? 2.4 : 2.92
        const tint = p.strong ? 0.36 : p.openRing ? 0.23 : p.dark ? 0.245 : 0.214
        arc(c, 41, 41, radius, start, TAU - gap, pen, mix(p.bg, color, tint))
        if (ratio > 0) {
          const sweep = ratio * (TAU - gap)
          arc(c, 41, 41, radius, start, sweep, pen, color)
          dot(c, 41 + radius * Math.cos(start + sweep), 41 + radius * Math.sin(start + sweep),
            2.48, color, p.bg, 0.84)
        }
        break
      }
      case "tracks": {
        const y = 28 + i * 12.5
        line(c, 20, y, 62, y, 5.1, p.strong ? mix(p.bg, color, 0.36) : p.pale[i])
        if (ratio > 0) {
          const end = 20 + ratio * 42
          line(c, 20, y, end, y, 4.3, color)
          dot(c, end, y, 2.88, color, p.bg, 0.87)
        }
        break
      }
      case "icons":
        roundRect(c, 17, iconY - 13, 26, 26, 9, p.pane)
        arc(c, 30, iconY, 15.5, -1.3 * PI, 1.6 * PI * ratio, 2.48, color)
        icon(c, i, iconY, p.read[i])
        break
    }
  })
}

function drawTimeline(c: Context, l: Layout, p: Palette) {
  const { chartX: x, chartWidth: w, caps } = l
  if (caps) line(c, 176, 19, 176, 155, 0.7, p.line)
  l.items.forEach(({ chartY: y, chartHeight: h, noChart, bins, key }, i) => {
    if (noChart) {
      line(c, x, y + 7, x + w, y + 7, 0.74, p.line)
      return
    }
    const color = p.acc[i]
    for (let hour = 0; hour <= 24; hour += caps ? 6 : 1) {
      const major = hour % 6 === 0
      const xx = x + w * hour / 24
      c.globalAlpha = caps ? 0.83 : major ? 0.42 : 0.17
      line(c, xx, y, xx, y + h, caps ? 0.58 : major ? 0.61 : 0.36, caps ? p.line : p.muted)
    }
    c.globalAlpha = 1
    if (!bins.length) return
    // HealthKit has 48 half-hour samples for steps/sleep and 24 hourly water bins.
    const slot = w / bins.length
    if (key === "waterMl") {
      if (caps) line(c, x, y + h / 2, x + w, y + h / 2, 0.7, p.line)
      bins.forEach((v, j) => {
        if (v > 0) dot(c, x + (j + 0.5) * slot, y + h / 2, 2.5, color, caps ? p.bg : undefined, 0.5)
      })
    } else if (caps && key === "sleepMinutes") {
      roundRect(c, x, y + 0.27 * h, w, h * 0.46, h * 0.22, p.pale[i])
      for (let j = 0; j < bins.length;) {
        if (bins[j] <= 0) { j++; continue }
        const start = j
        while (j < bins.length && bins[j] > 0) j++
        const length = slot * Math.max(0.6, j - start - 1 + Math.min(1, bins[j - 1] / 30))
        roundRect(c, x + start * slot, y + h * 0.23, length, h * 0.54, h * 0.24, color)
      }
    } else {
      const peak = Math.max(key === "steps" ? 360 : 30, ...bins)
      const bar = Math.min(slot * 0.8, caps ? slot * 0.638 : 2.22)
      bins.forEach((v, j) => {
        const xx = x + (j + 0.5) * slot
        if (v > 0) {
          const length = Math.max(caps ? 1.6 : 2.35, (h - (caps ? 1 : 0)) * v / peak)
          roundRect(c, xx - bar / 2, y + h - length, bar, length, bar / 2, color)
        } else {
          c.globalAlpha = p.strong ? 0.44 : 0.29
          dot(c, xx, y + h - (caps ? 1 : 0.3), caps ? 0.61 : 0.86, caps ? p.muted : color)
          c.globalAlpha = 1
        }
      })
    }
  })
}

export function drawArtwork(c: Context, l: Layout, p: Palette) {
  c.save()
  c.translate(l.dx, l.dy)
  c.scale(l.scale, l.scale)
  c.lineCap = "round"
  c.lineJoin = "round"
  drawBadges(c, l, p)
  if (l.medium) drawTimeline(c, l, p)
  c.restore()
}

// U1, U3, U4 and U5 use only these four primitives. For app images, record
// the original painter's coordinates directly instead of decoding an SVG for
// each card. Text still uses VectorView's native labels.
export function previewInk() {
  const commands: ((context:Context)=>void)[] = []
  return {
    arc(x:number,y:number,r:number,start:number,length:number,color:string,width:number,cap:"butt"|"round"="round") {
      commands.push(c=>{
        c.lineCap=cap
        arc(c,x,y,r,start-PI/2,length,width,color)
      })
      return ""
    },
    line(x:number,y:number,x2:number,y2:number,color:string,width=1,opacity=1) {
      commands.push(c=>{
        c.lineCap="round"
        c.globalAlpha=opacity
        line(c,x,y,x2,y2,width,color)
        c.globalAlpha=1
      })
      return ""
    },
    box(x:number,y:number,w:number,h:number,r:number,color:string,opacity=1) {
      commands.push(c=>{
        c.globalAlpha=opacity
        roundRect(c,x,y,w,h,r,color)
        c.globalAlpha=1
      })
      return ""
    },
    dot(x:number,y:number,r:number,color:string,opacity=1) {
      commands.push(c=>{
        c.globalAlpha=opacity
        dot(c,x,y,r,color)
        c.globalAlpha=1
      })
      return ""
    },
    draw(c:Context,scale:number) {
      c.save()
      c.scale(scale,scale)
      for (const paint of commands) paint(c)
      c.restore()
    }
  }
}
