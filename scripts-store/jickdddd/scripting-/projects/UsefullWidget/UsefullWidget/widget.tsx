// UsefullWidget — converted from the Widgy widget "Usefull Widget" by @bayy27.
// Weather / calendar cards with a left icon rail, tap to switch, glass style.
// For a truly transparent background add Scripting's
// "Transparent Background" widget kind on the Home Screen.
import { Button, HStack, Image, Link, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { SwitchTabIntent } from "./app_intents"

const RED = "#FF3B30"
const DIM = "rgba(255,255,255,0.55)"
const FAINT = "rgba(255,255,255,0.35)"

function withTimeout(p: Promise<any>, ms: number): Promise<any> {
  return Promise.race([
    p,
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ])
}

function Rail(props: { tab: string }) {
  const btn = (tab: string, icon: string) => (
    <Button
      title=""
      systemImage={icon}
      intent={SwitchTabIntent(tab)}
      buttonStyle="plain"
      foregroundStyle="white"
      font="title2"
      padding={{ vertical: 16, horizontal: 10 }}
      background={props.tab === tab ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0)"}
      clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
    />
  )
  return (
    <VStack spacing={0}>
      <Spacer />
      {btn("calendar", "calendar")}
      <Spacer />
      {btn("weather", "cloud.sun.fill")}
      <Spacer />
    </VStack>
  )
}

let SETTINGS: any = {}
function Shell(props: { tab: string; children?: any }) {
  return (
    <HStack alignment="top" spacing={10} padding={12} background={SETTINGS.bg === "clear" ? "rgba(255,255,255,0)" : SETTINGS.bg === "dark" ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.06)"}>
      <Rail tab={props.tab} />
      <Link url={props.tab === "weather" ? "weather://" : "calshow://"}>
        <HStack alignment="top" spacing={10}>{props.children}</HStack>
      </Link>
    </HStack>
  )
}

function MonthGrid() {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const first = new Date(year, month, 1)
  const startOffset = (first.getDay() + 6) % 7 // Monday first
  const start = new Date(year, month, 1 - startOffset)
  const weeks: Date[][] = []
  const rowCount = Math.ceil((startOffset + new Date(year, month + 1, 0).getDate()) / 7)
  for (let w = 0; w < rowCount; w++) {
    const row: Date[] = []
    for (let d = 0; d < 7; d++) {
      row.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d))
    }
    weeks.push(row)
  }
  const monthNames = ["一月","二月","三月","四月","五月","六月","七月","八月","九月","十月","十一月","十二月"]
  return (
    <VStack alignment="leading" spacing={2}>
      <Text font="subheadline" foregroundStyle={RED}>{`${monthNames[month]} ${year}`}</Text>
      <HStack spacing={0}>
        {["一","二","三","四","五","六","日"].map((d) => (
          <Text font="caption2" foregroundStyle={DIM} frame={{ width: 20 }}>{d}</Text>
        ))}
      </HStack>
      {weeks.map((row) => (
        <HStack spacing={0}>
          {row.map((date) => {
            const isToday =
              date.getDate() === now.getDate() &&
              date.getMonth() === month &&
              date.getFullYear() === year
            const inMonth = date.getMonth() === month
            return (
              <ZStack frame={{ width: 20, height: 15 }}>
                {isToday ? (
                  <Image systemName="circle.fill" foregroundStyle={RED} font="caption" />
                ) : null}
                <Text
                  font="caption2"
                  foregroundStyle={isToday ? "white" : inMonth ? "white" : FAINT}
                >
                  {String(date.getDate())}
                </Text>
              </ZStack>
            )
          })}
        </HStack>
      ))}
    </VStack>
  )
}

function relativeLabel(date: Date): string {
  const now = new Date()
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOf(date) - startOf(now)) / 86400000)
  if (diffDays <= 0) return "今天"
  if (diffDays === 1) return "明天"
  return `${diffDays}天后`
}

async function CalendarCard() {
  const now = new Date()
  let events: any[] = []
  try {
    const all = await withTimeout(
      CalendarEvent.getAll(now, new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)),
      3000
    )
    events = (all ?? [])
      .filter((e: any) => e.endDate >= now)
      .sort((a: any, b: any) => a.startDate - b.startDate)
      .slice(0, SETTINGS.count ?? 4)
  } catch (e) {}
  return (
    <Shell tab="calendar">
      <MonthGrid />
      <VStack alignment="leading" spacing={7} padding={{ top: 4 }}>
        {events.length === 0 ? (
          <Text font="caption2" foregroundStyle={DIM}>接下来两周没有日程</Text>
        ) : (
          events.map((e) => (
            <HStack alignment="top" spacing={5}>
              <Image systemName="circle" foregroundStyle="white" font="caption2" />
              <VStack alignment="leading" spacing={1}>
                <Text font="caption2" foregroundStyle="white" lineLimit={3} minScaleFactor={0.45}>{e.title}</Text>
                <Text font="caption2" foregroundStyle={DIM}>
                  {relativeLabel(e.startDate) +
                    (e.isAllDay
                      ? ""
                      : " " +
                        e.startDate.toLocaleTimeString(undefined, {
                          hour: "2-digit", minute: "2-digit",
                        }))}
                </Text>
              </VStack>
            </HStack>
          ))
        )}
      </VStack>
    </Shell>
  )
}

const CONDITION_ZH: Record<string, string> = {
  clear: "晴", mostlyClear: "晴间多云", partlyCloudy: "多云", mostlyCloudy: "阴",
  cloudy: "多云", foggy: "雾", haze: "霾", smoky: "烟雾", breezy: "微风",
  windy: "大风", drizzle: "毛毛雨", rain: "雨", heavyRain: "大雨",
  thunderstorms: "雷阵雨", isolatedThunderstorms: "局部雷阵雨",
  scatteredThunderstorms: "分散雷阵雨", strongStorms: "强风暴",
  snow: "雪", heavySnow: "大雪", flurries: "小雪", sleet: "雨夹雪",
  freezingRain: "冻雨", freezingDrizzle: "冻毛毛雨", hail: "冰雹",
  hot: "炎热", frigid: "严寒", blowingSnow: "吹雪", blizzard: "暴风雪",
  tropicalStorm: "热带风暴", hurricane: "飓风",
}
const WEEK_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]

async function WeatherCard() {
  let place = ""
  let now: any = null
  let days: any[] = []
  try {
    const loc = await withTimeout(Location.requestCurrent(), 3000)
    if (loc) {
      const marks = await withTimeout(
        Location.reverseGeocode({ ...loc, locale: "zh-Hans-CN" }),
        2000
      ).catch(() => null)
      const m = marks?.[0]
      place = [m?.locality, m?.administrativeArea].filter(Boolean).join("，")
      now = await withTimeout(Weather.requestCurrent(loc), 3000)
      const fc = await withTimeout(
        Weather.requestDailyForecast(loc, {
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        }),
        3000
      )
      days = (fc?.forecast ?? []).slice(0, 6)
    }
  } catch (e) {}
  if (!now) {
    return (
      <Shell tab="weather">
        <Text font="caption" foregroundStyle="white">
          无法获取天气，请在 Scripting 里允许定位权限后刷新。
        </Text>
      </Shell>
    )
  }
  const deg = (u: any) => Math.round(u.value) + "°C"
  return (
    <Shell tab="weather">
      <VStack alignment="leading" spacing={8}>
        <HStack spacing={14}>
          {days.map((d) => (
            <VStack spacing={3}>
              <Text font="caption2" foregroundStyle="white">
                {WEEK_ZH[new Date(d.date).getDay()]}
              </Text>
              <Image
                systemName={d.symbolName || "cloud.fill"}
                symbolRenderingMode="multicolor"
                font="title3"
              />
              <Text font="caption2" foregroundStyle="white">{deg(d.highTemperature)}</Text>
              <Text font="caption2" foregroundStyle={DIM}>{deg(d.lowTemperature)}</Text>
            </VStack>
          ))}
        </HStack>
        <HStack alignment="bottom" spacing={10}>
          <VStack alignment="leading" spacing={2}>
            <Text font="caption" foregroundStyle="white">
              {"体感 " + deg(now.apparentTemperature)}
            </Text>
            <Text font="headline" foregroundStyle="white">{place}</Text>
          </VStack>
          <Spacer />
          <VStack alignment="trailing" spacing={2}>
            <Text font="title2" foregroundStyle="white">{deg(now.temperature)}</Text>
            <Text font="caption" foregroundStyle="white">
              {CONDITION_ZH[now.condition] ?? now.condition}
            </Text>
          </VStack>
          <Image
            systemName={now.symbolName || "cloud.sun.fill"}
            symbolRenderingMode="multicolor"
            font="largeTitle"
          />
        </HStack>
      </VStack>
    </Shell>
  )
}

async function main() {
  try {
    const saved = await withTimeout(Storage.get("usefull_tab"), 1000).catch(() => null)
    try {
      const raw = await withTimeout(Storage.get("usefull_settings"), 1000)
      if (raw) SETTINGS = JSON.parse(raw)
    } catch (e) {}
    const tab = saved === "weather" || saved === "calendar" ? saved : (SETTINGS.defaultTab ?? "calendar")
    Widget.present(tab === "weather" ? await WeatherCard() : await CalendarCard())
  } catch (e) {
    Widget.present(
      <VStack padding={14}>
        <Text font="caption" foregroundStyle="white">{"UsefullWidget 出错：" + String(e)}</Text>
      </VStack>
    )
  }
}

main()
