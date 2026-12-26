// AgendaWidget — converted from the Widgy widget "Agenda".
// Date + mini month calendar on the left, upcoming events / reminders on
// the right, tap the glass toggle to switch. Use Scripting's
// "Transparent Background" widget kind for the original look.
import { Button, HStack, Image, Link, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { RefreshAgendaIntent, SwitchAgendaIntent } from "./app_intents"

const RED = "#FF3B30"
const DIM = "rgba(255,255,255,0.65)"
const FAINT = "rgba(255,255,255,0.38)"
const MONTH_ZH = ["一月","二月","三月","四月","五月","六月","七月","八月","九月","十月","十一月","十二月"]
const WEEK_ZH = ["星期日","星期一","星期二","星期三","星期四","星期五","星期六"]

function withTimeout(p: Promise<any>, ms: number): Promise<any> {
  return Promise.race([
    p,
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ])
}

function MiniMonth() {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const first = new Date(year, month, 1)
  const startOffset = (first.getDay() + 6) % 7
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
  return (
    <VStack alignment="leading" spacing={3}>
      <HStack spacing={0}>
        {["一","二","三","四","五","六","日"].map((d) => (
          <Text font="caption2" foregroundStyle={DIM} frame={{ width: 18 }}>{d}</Text>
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
              <ZStack frame={{ width: 18, height: 13 }}>
                {isToday ? (
                  <Image systemName="circle.fill" foregroundStyle={RED} font="caption" />
                ) : null}
                <Text font="caption2" foregroundStyle={isToday ? "white" : inMonth ? DIM : FAINT}>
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
  if (diffDays < 0) return "已过期"
  if (diffDays === 0) return "今天"
  if (diffDays === 1) return "明天"
  return `${diffDays}天后`
}

async function loadItems(tab: string, count: number): Promise<{ title: string; sub: string }[]> {
  const now = new Date()
  try {
    if (tab === "reminders") {
      let all: any = null
      let lastError = ""
      try { all = await withTimeout(Reminder.getIncompletes(), 3000) } catch (e) { lastError = String(e) }
      if (!all || all.length === 0) {
        try {
          const everything = await withTimeout(Reminder.getAll(), 3000)
          all = (everything ?? []).filter((r: any) => !r.isCompleted)
          if (all.length === 0 && everything) lastError = `共${everything.length}条已全部完成`
        } catch (e) { lastError = String(e) }
      }
      if (!all || all.length === 0) {
        return [{ title: "提醒事项读取为空", sub: lastError || "接口返回0条" }]
      }
      return (all ?? [])
        .map((r: any) => ({
          title: r.title,
          due: r.dueDateComponents?.date ?? r.dueDate ?? null,
        }))
        .sort((a: any, b: any) => (a.due?.getTime() ?? Infinity) - (b.due?.getTime() ?? Infinity))
        .slice(0, count)
        .map((r: any) => ({
          title: r.title,
          sub: r.due ? relativeLabel(r.due) : "无日期",
        }))
    }
    const all = await withTimeout(
      CalendarEvent.getAll(now, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
      3000
    )
    return (all ?? [])
      .filter((e: any) => e.endDate >= now)
      .sort((a: any, b: any) => a.startDate - b.startDate)
      .slice(0, count)
      .map((e: any) => ({
        title: e.title,
        sub:
          relativeLabel(e.startDate) +
          (e.isAllDay
            ? ""
            : " " +
              e.startDate.toLocaleTimeString("zh-Hans-CN", {
                hour: "2-digit", minute: "2-digit", hour12: false,
              })),
      }))
  } catch (e) {
    return []
  }
}

async function main() {
  try {
    const saved = await withTimeout(Storage.get("agenda_tab"), 1000).catch(() => null)
    let settings: any = {}
    try {
      const raw = await withTimeout(Storage.get("agenda_settings"), 1000)
      if (raw) settings = JSON.parse(raw)
    } catch (e) {}
    const tab = saved === "reminders" || saved === "events" ? saved : (settings.defaultTab ?? "events")
    const items = await loadItems(tab, settings.count ?? 3)
    const now = new Date()

    const toggleBtn = (t: string, icon: string) => (
      <Button
        title=""
        systemImage={icon}
        intent={SwitchAgendaIntent(t)}
        buttonStyle="plain"
        foregroundStyle="white"
        font="caption"
        padding={{ vertical: 6, horizontal: 8 }}
        background={tab === t ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0)"}
        clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
      />
    )

    Widget.present(
      <HStack alignment="top" spacing={12} padding={12} background={settings.bg === "clear" ? "rgba(255,255,255,0)" : settings.bg === "dark" ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.06)"}>
        <Link url="calshow://">
        <VStack alignment="leading" spacing={4}>
          <HStack alignment="top" spacing={4}>
            <Text font="largeTitle" foregroundStyle="white">{String(now.getDate())}</Text>
            <VStack alignment="leading" spacing={1} padding={{ top: 4 }}>
              <Text font="headline" foregroundStyle={RED}>{MONTH_ZH[now.getMonth()]}</Text>
              <Text font="caption2" foregroundStyle={DIM}>{WEEK_ZH[now.getDay()]}</Text>
            </VStack>
          </HStack>
          <Spacer />
          <MiniMonth />
        </VStack>
        </Link>
        <VStack alignment="leading" spacing={10}>
          <HStack spacing={6}>
            <Text font="subheadline" foregroundStyle="white" lineLimit={1}>{settings.title ?? "Next:"}</Text>
            <Spacer />
            <HStack
              spacing={2}
              padding={3}
              background="rgba(255,255,255,0.12)"
              clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
            >
              {toggleBtn("events", "calendar")}
              {toggleBtn("reminders", "checklist")}
            </HStack>
            <Button
              title=""
              systemImage="arrow.clockwise"
              intent={RefreshAgendaIntent(undefined)}
              buttonStyle="plain"
              foregroundStyle="white"
              font="caption"
              padding={8}
              background="rgba(255,255,255,0.12)"
              clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
            />
          </HStack>
          {items.length === 0 ? (
            <Text font="caption2" foregroundStyle={DIM}>
              {tab === "reminders" ? "没有提醒事项" : "接下来没有日程"}
            </Text>
          ) : (
            <Link url={tab === "reminders" ? "x-apple-reminderkit://" : "calshow://"}>
            <VStack alignment="leading" spacing={10}>
            {items.map((item) => (
              <HStack alignment="top" spacing={6}>
                <Image
                  systemName={tab === "reminders" ? "circle" : "chevron.compact.forward"}
                  foregroundStyle={tab === "reminders" ? "#FF9500" : DIM}
                  font="caption"
                />
                <VStack alignment="leading" spacing={1}>
                  <Text font="subheadline" foregroundStyle="white" lineLimit={2} minScaleFactor={0.6}>{item.title}</Text>
                  {settings.showSub === false ? null : <Text font="caption2" foregroundStyle={DIM}>{item.sub}</Text>}
                </VStack>
              </HStack>
            ))}
            </VStack>
            </Link>
          )}
        </VStack>
      </HStack>
    )
  } catch (e) {
    Widget.present(
      <VStack padding={14}>
        <Text font="caption" foregroundStyle="white">{"AgendaWidget 出错：" + String(e)}</Text>
      </VStack>
    )
  }
}

main()
