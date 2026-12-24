import { Grid, GridRow, RoundedRectangle, Text, VStack } from "scripting"
import { addDays, Day, describeDay, Pattern, Specials, toDate, weekday } from "./days"
import { formatFull, formatMonth, formatWeekday, reason, t } from "./text"

// System colors are too light for small text on white.
export const OFF_COLOR = { light: "#1B7F37", dark: "systemGreen" } as const
export const MAKEUP_COLOR = { light: "#B25000", dark: "systemOrange" } as const
const OFF_FILL = { light: "rgba(52, 199, 89, 0.16)", dark: "rgba(48, 209, 88, 0.24)" } as const
const MAKEUP_FILL = { light: "rgba(255, 149, 0, 0.18)", dark: "rgba(255, 159, 10, 0.28)" } as const

// `isClear` is for widgets with the wallpaper showing through, where the darker colors are hard to read.
export function dayColor(day: Day, isClear = false) {
  if (day.off) return isClear ? "systemGreen" : OFF_COLOR
  if (day.kind === "makeup") return isClear ? "systemOrange" : MAKEUP_COLOR
  return "label"
}

// Before noon people ask about today, after that about tomorrow.
export function focusDate(now: Date, today: string): string {
  return now.getHours() < 12 ? today : addDays(today, 1)
}

export const CALENDAR_WEEKS = 4

// Weeks start on Monday, beginning with the current week.
export const calendarStart = (today: string) => addDays(today, -((weekday(today) + 6) % 7))
export const calendarEnd = (today: string) => addDays(calendarStart(today), CALENDAR_WEEKS * 7 - 1)

type CalendarProps = { today: string; specials: Specials; pattern: Pattern; cellHeight: number; isClear?: boolean }

export function WeeksCalendar({ today, specials, pattern, cellHeight, isClear }: CalendarProps) {
  const monday = calendarStart(today)
  const week = (index: number) => weekFrom(addDays(monday, index * 7))
  return (
    <Grid horizontalSpacing={4} verticalSpacing={4}>
      <WeekdayRow monday={monday} />
      {Array.from({ length: CALENDAR_WEEKS }, (_, index) => (
        <GridRow key={index}>
          {week(index).map((date) => (
            <DayCell key={date} day={describeDay(date, specials, pattern)} isToday={date === today} isPast={date < today} height={cellHeight} isClear={isClear} showsMonth />
          ))}
        </GridRow>
      ))}
    </Grid>
  )
}

type MonthProps = { month: string; today: string; specials: Specials; pattern: Pattern; onTap: (day: Day) => void }

// `month` is the first day of the month.
export function MonthCalendar({ month, today, specials, pattern, onTap }: MonthProps) {
  const inMonth = (date: string) => date.slice(0, 7) === month.slice(0, 7)
  const weeks: string[][] = []
  for (let monday = calendarStart(month); monday <= month || inMonth(monday); monday = addDays(monday, 7)) weeks.push(weekFrom(monday))
  return (
    <Grid horizontalSpacing={4} verticalSpacing={4}>
      <WeekdayRow monday={weeks[0][0]} />
      {weeks.map((week) => (
        <GridRow key={week[0]}>
          {week.map((date) => {
            if (!inMonth(date)) return <Text key={date} frame={{ maxWidth: "infinity" }} accessibilityHidden>{" "}</Text>
            const day = describeDay(date, specials, pattern)
            return <DayCell key={date} day={day} isToday={date === today} isPast={date < today} height={40} onTap={() => onTap(day)} />
          })}
        </GridRow>
      ))}
    </Grid>
  )
}

const weekFrom = (monday: string) => Array.from({ length: 7 }, (_, day) => addDays(monday, day))

function WeekdayRow({ monday }: { monday: string }) {
  return (
    <GridRow>
      {weekFrom(monday).map((date) => (
        <Text key={date} font="caption" foregroundStyle="secondaryLabel" frame={{ maxWidth: "infinity" }} accessibilityHidden>
          {formatWeekday(date).replace("周", "")}
        </Text>
      ))}
    </GridRow>
  )
}

type CellProps = { day: Day; isToday: boolean; isPast: boolean; height: number; isClear?: boolean; showsMonth?: boolean; onTap?: () => void }

function DayCell({ day, isToday, isPast, height, isClear, showsMonth, onTap }: CellProps) {
  const isMakeup = day.kind === "makeup"
  const isSpecial = day.kind === "holiday" || isMakeup
  const color = dayColor(day, isClear)
  const date = toDate(day.date).getDate()
  // Where months run together, the first day shows which one starts.
  const note = isSpecial ? (day.off ? t.offBadge : t.workBadge) : showsMonth && date === 1 ? formatMonth(day.date) : undefined
  // Make-up days also get an outline, so they don't rely on color alone.
  const outline = isToday ? "accentColor" : isMakeup ? color : undefined
  return (
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }}
      background={{ style: day.off ? OFF_FILL : isMakeup ? MAKEUP_FILL : "clear", shape: { type: "rect", cornerRadius: 8 } }}
      overlay={outline ? <RoundedRectangle cornerRadius={8} stroke={outline} /> : undefined}
      opacity={isPast ? 0.45 : 1}
      widgetAccentable={isMakeup}
      contentShape="rect"
      onTapGesture={onTap}
      accessibilityAddTraits={onTap ? "isButton" : undefined}
      accessibilityAction={onTap}
      accessibilityElement="ignore"
      accessibilityLabel={[formatFull(day.date), isToday && t.today, day.off ? t.off : t.work, reason(day)].filter(Boolean).join(t.separator)}
    >
      <Text font="subheadline" fontWeight={isToday || isSpecial ? "semibold" : "regular"} foregroundStyle={color} monospacedDigit>
        {date}
      </Text>
      {note ? (
        <Text font="caption2" fontWeight="semibold" foregroundStyle={isSpecial || day.off ? color : "secondaryLabel"}>
          {note}
        </Text>
      ) : null}
    </VStack>
  )
}
