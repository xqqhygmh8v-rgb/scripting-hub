import { AccessoryWidgetBackground, HStack, Image, Rectangle, Script, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { addDays, Day, describeDay, Holiday, Pattern, Specials, toDate, toKey, upcomingHolidays, withCustomDays } from "./days"
import { gradientOf, lineFor, LOOKS, Mood, moodOf } from "./moods"
import { loadCustomDays, loadSettings, loadSpecials } from "./store"
import { answer, countdown, eyebrow, formatDate, formatLength, formatRange, holidayName, outlook, reason, relativeDay, t } from "./text"
import { dayColor, focusDate, WeeksCalendar } from "./views"

type Props = { day: Day; today: string; specials: Specials; pattern: Pattern; holidays: Holiday[]; mood: Mood }

const holidayCountdown = (holiday: Holiday, today: string) => `${holidayName(holiday.name)} · ${countdown(holiday, today)}`

// These modes draw no background of ours, so the text uses system colors that suit any wallpaper.
const isClear = Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground
const TRAY = { style: { light: "rgba(255, 255, 255, 0.52)", dark: "rgba(0, 0, 0, 0.22)" }, shape: { type: "rect", cornerRadius: 12 } } as const
const DIVIDER = { light: "rgba(0, 0, 0, 0.08)", dark: "rgba(255, 255, 255, 0.14)" } as const

function colorsOf({ day, mood }: Props) {
  const { hero, primary, secondary } = LOOKS[mood]
  return isClear ? ({ hero: dayColor(day, true), primary: "label", secondary: "secondaryLabel" } as const) : { hero, primary, secondary }
}

// A quiet symbol in the top corner that tells the moods apart without color.
function Decoration({ size, offset, ...props }: Props & { size: number; offset: { x: number; y: number } }) {
  return (
    <Image
      systemName={LOOKS[props.mood].symbol}
      resizable
      scaleToFit
      frame={{ width: size, height: size }}
      foregroundStyle={colorsOf(props).hero}
      opacity={isClear ? 0.1 : 0.16}
      offset={offset}
      widgetAccentable
      accessibilityHidden
    />
  )
}

function Answer({ showsHoliday, ...props }: Props & { showsHoliday: boolean }) {
  const { day, today, specials, pattern, holidays, mood } = props
  const { hero, primary, secondary } = colorsOf(props)
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <Text font="caption" fontWeight="medium" foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.7}>
        {eyebrow(day, today)}
      </Text>
      <Text font="title" fontWeight="bold" foregroundStyle={hero} lineLimit={1} minScaleFactor={0.65} widgetAccentable>
        {answer(day, today)}
      </Text>
      <Text font="caption" foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.85}>
        {lineFor(mood, day.date)}
      </Text>
      <Spacer />
      <Text font="caption" fontWeight="semibold" foregroundStyle={primary} lineLimit={1} minScaleFactor={0.8}>
        {outlook(day, today, specials, pattern)}
      </Text>
      {showsHoliday && holidays[0] ? (
        <Text font="caption2" foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.8}>
          {holidayCountdown(holidays[0], today)}
        </Text>
      ) : null}
    </VStack>
  )
}

function Small(props: Props) {
  return (
    <ZStack alignment="bottomTrailing" frame={{ maxWidth: "infinity", maxHeight: "infinity" }} clipped>
      <Decoration {...props} size={68} offset={{ x: 8, y: 8 }} />
      <VStack padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Answer {...props} showsHoliday />
      </VStack>
    </ZStack>
  )
}

function Medium(props: Props) {
  const { holidays } = props
  return (
    <HStack spacing={12} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <ZStack alignment="bottomTrailing" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Decoration {...props} size={holidays.length ? 52 : 72} offset={{ x: 0, y: 0 }} />
        <Answer {...props} showsHoliday={false} />
      </ZStack>
      {/* Late in the year the next holidays may not be announced yet. */}
      {holidays.length ? <Rectangle fill={isClear ? "separator" : DIVIDER} frame={{ width: 1 }} /> : null}
      {holidays.length ? <HolidayList {...props} /> : null}
    </HStack>
  )
}

function HolidayList(props: Props) {
  const { holidays, today } = props
  const { primary, secondary } = colorsOf(props)
  return (
    <VStack spacing={7} frame={{ maxWidth: "infinity" }}>
      {holidays.slice(0, 3).map((holiday) => (
        <HStack key={holiday.start} spacing={6}>
          <VStack alignment="leading" spacing={0}>
            <Text font="footnote" fontWeight="semibold" foregroundStyle={primary} lineLimit={1} minScaleFactor={0.8}>
              {holidayName(holiday.name)}
            </Text>
            <Text font="caption2" foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.8}>
              {holiday.start === holiday.end ? formatDate(holiday.start) : formatRange(holiday)}
            </Text>
          </VStack>
          <Spacer />
          <VStack alignment="trailing" spacing={0} layoutPriority={1}>
            <Text font="footnote" foregroundStyle={primary} lineLimit={1}>
              {formatLength(holiday)}
            </Text>
            <Text font="caption2" foregroundStyle={secondary} monospacedDigit lineLimit={1}>
              {countdown(holiday, today)}
            </Text>
          </VStack>
        </HStack>
      ))}
    </VStack>
  )
}

function Large(props: Props) {
  const { day, today, specials, pattern, holidays, mood } = props
  const { hero, primary, secondary } = colorsOf(props)
  return (
    <VStack spacing={10} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <ZStack alignment="trailing" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Decoration {...props} size={84} offset={{ x: -4, y: 0 }} />
        <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "leading" }}>
          <Text font="caption" fontWeight="medium" foregroundStyle={secondary} lineLimit={1}>
            {eyebrow(day, today)}
          </Text>
          <Text font="title" fontWeight="bold" foregroundStyle={hero} lineLimit={1} widgetAccentable>
            {answer(day, today)}
          </Text>
          <Text font="subheadline" fontWeight="medium" foregroundStyle={primary} lineLimit={1}>
            {lineFor(mood, day.date)}
          </Text>
          <Text font="caption" foregroundStyle={secondary} lineLimit={1} minScaleFactor={0.8}>
            {[outlook(day, today, specials, pattern), holidays[0] && holidayCountdown(holidays[0], today)].filter(Boolean).join("  |  ")}
          </Text>
        </VStack>
      </ZStack>
      <VStack padding={8} frame={{ maxWidth: "infinity" }} widgetBackground={TRAY}>
        <WeeksCalendar today={today} specials={specials} pattern={pattern} cellHeight={34} isClear={isClear} />
      </VStack>
    </VStack>
  )
}

function LockScreen({ day, today, holidays }: Props) {
  if (Widget.family === "accessoryCircular") {
    return (
      <ZStack>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.6}>
            {relativeDay(day.date, today)}
          </Text>
          <Text font="headline" lineLimit={1} minScaleFactor={0.6} widgetAccentable>
            {day.off ? t.offBadge : t.workBadge}
          </Text>
        </VStack>
      </ZStack>
    )
  }
  if (Widget.family !== "accessoryRectangular") return <Text>{`${answer(day, today)} · ${reason(day)}`}</Text>
  return (
    <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font="headline" lineLimit={1} minScaleFactor={0.7} widgetAccentable>
        {answer(day, today)}
      </Text>
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
        {reason(day)}
      </Text>
      {holidays[0] ? (
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
          {holidayCountdown(holidays[0], today)}
        </Text>
      ) : null}
    </VStack>
  )
}

function View(props: Props) {
  if (Widget.family.startsWith("accessory")) return <LockScreen {...props} />
  const Layout = Widget.family === "systemSmall" ? Small : Widget.family === "systemMedium" ? Medium : Large
  return (
    <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={gradientOf(LOOKS[props.mood])}>
      <Layout {...props} />
    </VStack>
  )
}

// The answer changes at noon and at midnight.
function nextChange(now: Date, today: string): Date {
  const noon = toDate(today)
  noon.setHours(12)
  return now < noon ? noon : toDate(addDays(today, 1))
}

async function run() {
  const now = new Date()
  const today = toKey(now)
  const reloadPolicy = { policy: "after", date: nextChange(now, today) } as const
  try {
    const specials = withCustomDays(await loadSpecials(), loadCustomDays())
    const pattern = loadSettings()
    const day = describeDay(focusDate(now, today), specials, pattern)
    const props: Props = { day, today, specials, pattern, holidays: upcomingHolidays(today, specials, pattern), mood: moodOf(day, specials, pattern) }
    Widget.present(<View {...props} />, reloadPolicy)
  } catch {
    Widget.present(
      <Text font="caption" padding widgetURL={Script.createRunURLScheme(Script.name)}>
        {t.widgetEmpty}
      </Text>,
      { policy: "after", date: new Date(now.getTime() + 30 * 60 * 1000) },
    )
  }
}

run()
