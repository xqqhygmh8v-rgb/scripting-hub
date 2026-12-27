import { Image, Script, SVG, ZStack, type Color } from "scripting"
import type { CompanionSettings, ImageQuality, KnownState, VehicleSnapshot } from "./domain"
import { doorWindowDetails } from "./formatters"
import { labValues } from "./lab-values"
import type { NamePaint } from "./name-color"
import { nameText } from "./name-text"
import { ThemeCar } from "./lab-car"
import { dialFrame, type DialPlan, type DialReadings } from "./lab-dial-plan"
export { validateDial, type DialPlan } from "./lab-dial-plan"

type Source = { snapshot: VehicleSnapshot; settings: CompanionSettings; failed: boolean; car: UIImage | null }
type BoardProps = { tone?:"light"|"dark"; sprite?:string; plan: DialPlan; source: Source; path: string; width: number; height: number; quality: ImageQuality; nameColors?:NamePaint }

// 和车况详情共用时效及门窗的判断。车端上报时间与本机同步分开，缺一项时不借另一项的数值。
function readings(source: Source, car: boolean): DialReadings {
  const { snapshot, settings, failed } = source
  const v = labValues(snapshot, settings, failed)
  const { range, pct, ev } = v
  const state = v.warning ? "warn" : !v.good ? "unknown"
    : pct != null && pct <= 10 ? "low" : pct == null || range == null ? "unknown" : "ok"
  const label = state === "ok" ? v.badge : state === "warn" ? v.status
    : state === "low" ? (ev ? "电量偏低" : "油量偏低")
    : v.good ? "信息不全" : failed ? v.badge : v.status
  const stamp = v.stamp
  const main = range == null ? "—" : String(range)
  const unit = range == null ? "续航未知" : "km"
  const { windows, doors } = doorWindowDetails(snapshot)
  const panes = (["leftFront", "rightFront", "leftRear", "rightRear"] as const).map((key): KnownState => {
    if (!v.good && !v.warning && v.badge !== "信息不全") return "unknown"
    if (windows.parts && (windows.showRear || !key.endsWith("Rear"))) return windows.parts[key] ?? "unknown"
    return !windows.parts && windows.state === "closed" ? "closed" : "unknown"
  })
  return {
    range, pct, ev, car, model: v.car, stamp, main, unit, label, state,
    windows: panes, ajar: v.warning && (windows.state === "open" || doors.state === "open" || snapshot.access.roof === "open"),
  }
}

export function DialBoard({ tone, plan, source, path, width, height, quality, sprite, nameColors }: BoardProps) {
  const { car, snapshot } = source
  const showCar = !!sprite || !plan.hideCar && (!!car || snapshot.source === "fixture")
  const { svg, lines } = dialFrame(plan, readings(source, showCar))
  const sx = width / 338, sy = height / 158, scale = Math.min(sx, sy)
  const off = (x: number, y: number) => ({x: (x - 169) * sx, y: (y - 79) * sy})
  const { design } = plan
  const demo = Script.directory + "/lab/demo-i4" + (quality === "original" ? "" : "-" + quality) + ".png"
  const [cx, cy, w, h] = plan.car
  const demoWidth = Math.min(w * 1.23, h * 2.87)
  const frame = {width: demoWidth * sx, height: demoWidth * 501 / 890 * sy}
  return <ZStack frame={{width, height}} clipped>
    <Image filePath={path} resizable renderingMode="original" widgetAccentedRenderingMode="fullColor"
      brightness={tone==="dark"?-0.15:tone==="light"?0.09:0} saturation={tone==="dark"?0.85:1}
      scaleToFill frame={{width, height}} />
    <SVG code={svg} resizable renderingMode="original" widgetAccentedRenderingMode="fullColor" frame={{width, height}} />
    {sprite ? <SVG code={sprite} resizable scaleToFit frame={{width:w*sx,height:h*sy}} offset={off(cx,cy)}
      renderingMode="original" widgetAccentedRenderingMode="fullColor"/> : showCar ? car ? <ThemeCar car={car} width={w * sx} height={h * sy} slotOffset={off(cx, cy)} />
      : <Image filePath={demo} resizable scaleToFit renderingMode="original" widgetAccentedRenderingMode="fullColor"
        frame={frame} offset={off(cx, cy - 2)} accessibilityLabel="演示车图"
        mask={<SVG code={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 890 501" width="127" height="72"><path fill="#fff" d="M0 186H156V0H890V501H0Z"/></svg>'}
          resizable scaleToFill frame={frame} />} /> : null}
    {lines.map((r, i) => nameText({
      key: String(i), value: r.value, paint: r.key === "model" ? nameColors : undefined,
      font: r.size * scale, fontDesign: design,
      fontWeight: r.weight, foregroundStyle: r.color as Color, lineLimit: 1, minScaleFactor: 0.49,
      frame: {width: r.w * sx, height: (r.size * 1.3 + 1) * sy, alignment:"center"},
      offset: off(r.x,r.y),
    }))}
  </ZStack>
}
