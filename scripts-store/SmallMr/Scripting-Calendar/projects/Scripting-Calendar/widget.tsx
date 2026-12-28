import { EnvironmentValuesReader, Text, VStack, Widget } from 'scripting'
import {
  getEffectiveHolidayYear,
  type HolidayYearData
} from './core/holidays'
import {
  MONTH_TTL,
  isCurrentMonth,
  readMonthInfo,
  resetMonthCursor
} from './core/monthState'
import { readSettings } from './core/settings'
import {
  SELECTION_TTL,
  clearSelection,
  isSelectionActive,
  readSelection
} from './core/selection'
import { CalendarWidget } from './ui/calendarWidget'

function nextMidnight() {
  const now = new Date()
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    3,
    0
  )
}

const fallbackReload = {
  policy: 'after',
  date: nextMidnight()
} as const

const WIDGET_ERROR_KEY = 'calendar-widget-error'

try {
  const settings = readSettings()
  const now = new Date()
  const nowTime = now.getTime()

  const monthInfo = readMonthInfo()
  let cursor = monthInfo?.cursor ?? null
  const cursorAt = monthInfo?.at ?? 0
  if (
    cursor &&
    !isCurrentMonth(cursor, now) &&
    nowTime - cursorAt > MONTH_TTL
  ) {
    try {
      resetMonthCursor()
    } catch (error) {
      console.error(error)
    }
    cursor = null
  }

  let selection = readSelection()
  if (selection) {
    if (!isSelectionActive(selection, nowTime)) {
      clearSelection()
      selection = null
    } else {
      const [selectedYear, selectedMonth] = selection.key.split('-').map(Number)
      const inCursor = cursor
        ? cursor.year === selectedYear && cursor.month === selectedMonth
        : selectedYear === now.getFullYear() &&
          selectedMonth === now.getMonth() + 1
      if (!inCursor) {
        clearSelection()
        selection = null
      }
    }
  }

  const year = cursor?.year ?? now.getFullYear()
  const holidayYears: Record<number, HolidayYearData> = {}
  for (const holidayYear of [year - 1, year, year + 1]) {
    holidayYears[holidayYear] = getEffectiveHolidayYear(holidayYear)
  }

  const reloadTimes = [nextMidnight().getTime()]
  if (selection) reloadTimes.push(selection.at + SELECTION_TTL)
  if (cursor && !isCurrentMonth(cursor, now)) {
    reloadTimes.push(cursorAt + MONTH_TTL)
  }
  const reloadPolicy = {
    policy: 'after',
    date: new Date(Math.min.apply(null, reloadTimes) + 1000)
  } as const

  try {
    Storage.remove(WIDGET_ERROR_KEY)
  } catch {}

  Widget.present(
    <EnvironmentValuesReader keys={['colorScheme']}>
      {(values: { colorScheme?: string }) => (
        <CalendarWidget
          settings={settings}
          cursor={cursor}
          selection={selection}
          colorScheme={values.colorScheme === 'dark' ? 'dark' : 'light'}
          holidayYears={holidayYears}
        />
      )}
    </EnvironmentValuesReader>,
    reloadPolicy
  )
} catch (error) {
  console.error(error)
  try {
    Storage.set(WIDGET_ERROR_KEY, {
      message: String(error),
      detail:
        error && typeof error === 'object' && 'stack' in error
          ? String((error as { stack?: unknown }).stack ?? '')
          : '',
      time: Date.now()
    })
  } catch {}
  Widget.present(
    <VStack
      alignment="leading"
      spacing={6}
      padding={14}
      frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}
      widgetBackground="#F8F8FA"
    >
      <Text font={14} fontWeight="semibold" foregroundStyle="#1C1C1E">
        日历加载失败
      </Text>
      <Text font={10} foregroundStyle="#707075" lineLimit={4}>
        {String(error)}
      </Text>
    </VStack>,
    fallbackReload
  )
}
