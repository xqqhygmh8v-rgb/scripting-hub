import { Circle, HStack, RoundedRectangle, Text, ZStack } from 'scripting'
import { Appearance, CivilDate, WEEKDAY_NAMES, dayInfo, inCalendarRange, isWeekend } from './calendar'
import { HolidayResult, holidayOn } from './holidays'
import { ShiftSettings, shiftOn } from './shifts'
import { card, cinnabar, faded, ink, muted, rest, secondary, selection, todayRed, weekendTitle, work } from './theme'
import { CALENDAR_TODAY_CORNER, fitMarkedDate } from './calendar-geometry'
import { holidayLabel } from './holiday-label'
import type { homeCellLayout } from './home-cell-layout'
import { shiftLabelFont, shiftPaint } from './shift-style'

// 月历按周首排列，倒班预览从今天起连续七天；星期和日期共用同一列宽与配色。
export function weekdayRow(days: number[]) {
  return <HStack spacing={0}>
    {days.map(day => <Text font={13} fontWeight="medium" frame={{ maxWidth: 'infinity' }}
      foregroundStyle={isWeekend(day) ? weekendTitle : secondary}>{`周${WEEKDAY_NAMES[day]}`}</Text>)}
  </HStack>
}

export function DayCell({ g, d, month, today, selected, holidays, settings, shifts, onSelect }: {
  g: ReturnType<typeof homeCellLayout>; d: CivilDate; month: number; today: string; selected?: string; holidays: HolidayResult[]; settings: Appearance; shifts: ShiftSettings; onSelect?: (d: CivilDate) => void
}) {
  if (!inCalendarRange(d)) {
    return <ZStack frame={{ width: g.width, height: g.height }} opacity={0.35}>
      <Text font={18} fontWeight="semibold" foregroundStyle="label" lineLimit={1}
        frame={{ width: g.width, height: 22 }} position={{ x: g.x, y: g.dateCenterY }}>{String(d.day)}</Text>
    </ZStack>
  }
  const info = dayInfo(d), isToday = info.key === today, isSelected = info.key === selected && !isToday
  const outside = d.month !== month, mark = holidayOn(d, holidays), shift = shiftOn(d, shifts)
  const color = isToday ? 'white' : isSelected ? ink : outside ? faded : isWeekend(info.weekday) ? secondary : ink
  const lunarColor = isToday || isSelected ? color : info.festivals.length ? cinnabar : outside ? faded : info.term ? cinnabar : muted
  const label = isToday ? info.lunarLabel : info.label
  const markColor = mark?.isOffDay ? rest : work
  const badge = mark && settings.holidayStyle === 'text' ? (mark.isOffDay ? g.restText : g.workText) : null
  const fit = badge && (isToday || isSelected)
    ? fitMarkedDate(g.width, g.todayCenterY, g.todayDiameter / 2, settings.todayShape, badge) : null
  const scale = fit?.scale ?? 1, x = g.x - (fit?.inset ?? (badge && d.day >= 10 ? badge.plainInset : 0))
  const diameter = g.todayDiameter * scale
  const todayFrame = { width: diameter, height: diameter }
  const todayPosition = { x, y: g.todayCenterY }
  const dateY = g.todayCenterY + (g.dateCenterY - g.todayCenterY) * scale
  const lunarY = g.todayCenterY + (g.lunarCenterY - g.todayCenterY) * scale
  const shiftName = shift?.name.trim() || '班次'
  const light = shift ? shiftPaint(shift, 'light') : null, dark = shift ? shiftPaint(shift, 'dark') : null
  return <ZStack frame={{ width: g.width, height: g.height }}
    contentShape="rect" onTapGesture={onSelect ? () => onSelect(d) : undefined}>
    {/* 今日与非今日选择共用同一几何底形，避免整格background把灰圈中心移向班次。 */}
    {isToday || isSelected ? settings.todayShape === 'circle'
      ? <Circle fill={isToday ? todayRed : selection} frame={todayFrame} position={todayPosition} />
      : <RoundedRectangle cornerRadius={CALENDAR_TODAY_CORNER}
          fill={isToday ? todayRed : selection} frame={todayFrame} position={todayPosition} /> : null}
    <Text font={18 * scale} fontWeight={isToday || isSelected ? 'semibold' : 'medium'} foregroundStyle={color} lineLimit={1}
      frame={{ width: g.width, height: 22 }} position={{ x, y: dateY }}>{String(d.day)}</Text>
    <Text font={10 * scale} fontWeight="medium" foregroundStyle={lunarColor} lineLimit={1} minScaleFactor={0.6}
      frame={{ width: fit ? diameter * .84 : Math.max(0, g.width - 6), height: 12 }} position={{ x, y: lunarY }}>{label}</Text>
    {mark && badge ? holidayLabel(badge, mark.isOffDay) : null}
    {mark && settings.holidayStyle === 'dot' && (isToday || isSelected) ? <Circle fill={card}
      frame={{ width: 9, height: 9 }} position={{ x: g.holidayX, y: g.holidayY }} /> : null}
    {mark && settings.holidayStyle === 'dot' ? <Text font={9} fontWeight="bold" foregroundStyle={markColor} lineLimit={1} fixedSize
      position={{ x: g.holidayX, y: g.holidayY }}>●</Text> : null}
    {/* 背景本身明确col−10，不依赖Text intrinsic宽或frame/background修饰器执行顺序。 */}
    {shift && light && dark ? <RoundedRectangle cornerRadius={3} fill={{ light: light.background, dark: dark.background }}
        frame={{ width: g.shiftWidth, height: g.shiftHeight }} position={{ x: g.x, y: g.shiftCenterY }} /> : null}
    {shift && light && dark ? <Text font={shiftLabelFont(shiftName, 9, g.shiftWidth, g.shiftHeight)} fontWeight="medium" lineLimit={1} minScaleFactor={0.6}
        foregroundStyle={{ light: light.foreground, dark: dark.foreground }}
        frame={{ width: Math.max(0, g.shiftWidth - 6), height: g.shiftHeight - 2 }} position={{ x: g.x, y: g.shiftCenterY }}>{shiftName}</Text>
    : null}
  </ZStack>
}
