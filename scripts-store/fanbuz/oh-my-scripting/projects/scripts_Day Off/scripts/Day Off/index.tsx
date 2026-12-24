import { Button, ContentUnavailableView, HStack, Image, List, Navigation, NavigationLink, NavigationStack, Picker, ProgressView, Rectangle, Script, Section, Spacer, Text, Toggle, useEffect, useState, VStack, Widget } from "scripting"
import { AddRangePage } from "./add"
import { addDays, clearDays, CustomDays, CustomGroup, describeDay, groupCustomDays, Holiday, RestDays, Specials, toKey, upcomingHolidays, weekday, withCustomDays } from "./days"
import { gradientOf, lineFor, LOOKS, moodOf } from "./moods"
import { updateReminders } from "./reminders"
import { loadCustomDays, loadSettings, loadSpecials, saveCustomDays, savedSpecials, saveSettings, Settings } from "./store"
import { answer, countdown, eyebrow, formatDates, formatLength, formatMonths, formatRange, groupName, holidayName, outlook, t } from "./text"
import { calendarEnd, calendarStart, focusDate, MAKEUP_COLOR, OFF_COLOR, WeeksCalendar } from "./views"
import { YearPage } from "./year"

const REST_OPTIONS: RestDays[] = ["double", "single", "alternate"]

function App() {
  const dismiss = Navigation.useDismiss()
  const [settings, setSettings] = useState(loadSettings)
  const [official, setOfficial] = useState<Specials | undefined>(savedSpecials)
  const [customDays, setCustomDays] = useState(loadCustomDays)
  const [failed, setFailed] = useState(false)

  async function load(refresh = false) {
    setFailed(false)
    try {
      const loaded = await loadSpecials(refresh)
      setOfficial(loaded)
      Widget.reloadAll()
      await updateReminders(settings, withCustomDays(loaded, customDays))
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function update(next: Settings) {
    saveSettings(next)
    setSettings(next)
    Widget.reloadAll()
    if (!official || (await updateReminders(next, withCustomDays(official, customDays)))) return
    update({ ...next, remind: false })
    Dialog.alert({ message: t.remindFailed })
  }

  function changeCustomDays(next: CustomDays) {
    setCustomDays(next)
    Widget.reloadAll()
    if (official) updateReminders(settings, withCustomDays(official, next))
  }

  async function addRange() {
    await Navigation.present(<AddRangePage today={toKey(new Date())} />)
    changeCustomDays(loadCustomDays())
  }

  function remove(dates: string[]) {
    const next = clearDays(customDays, dates)
    saveCustomDays(next)
    changeCustomDays(next)
  }

  const overlay = official ? undefined : failed ? (
    <ContentUnavailableView
      label={<Text>{t.failedTitle}</Text>}
      description={<Text>{t.failedMessage}</Text>}
      actions={[<Button title={t.retry} action={() => load()} />]}
    />
  ) : (
    <ProgressView />
  )

  return (
    <NavigationStack>
      <List
        navigationTitle={t.title}
        navigationBarTitleDisplayMode="inline"
        listSectionSpacing="compact"
        contentMargins={{ edges: "top", insets: 12, placement: "scrollContent" }}
        refreshable={() => load(true)}
        overlay={overlay}
        toolbar={{ cancellationAction: <Button title={t.close} systemImage="xmark" action={() => dismiss()} /> }}
      >
        {official ? sections({ official, customDays, settings, onSettings: update, onCustomDays: changeCustomDays, onAddRange: addRange, onRemove: remove }) : null}
      </List>
    </NavigationStack>
  )
}

type SectionsProps = {
  official: Specials
  customDays: CustomDays
  settings: Settings
  onSettings: (settings: Settings) => void
  onCustomDays: (customDays: CustomDays) => void
  onAddRange: () => void
  onRemove: (dates: string[]) => void
}

// A plain function rather than a component, so the list sees the sections directly.
function sections({ official, customDays, settings, onSettings, onCustomDays, onAddRange, onRemove }: SectionsProps) {
  const specials = withCustomDays(official, customDays)
  const now = new Date()
  const today = toKey(now)
  const day = describeDay(focusDate(now, today), specials, settings)
  const holidays = upcomingHolidays(today, specials, settings)
  const saturday = addDays(today, 6 - weekday(today))
  const worksSaturday = !describeDay(saturday, {}, settings).off
  const mood = moodOf(day, specials, settings)
  const look = LOOKS[mood]
  const yearPage = <YearPage official={official} pattern={settings} onChange={onCustomDays} />

  return (
    <>
      <Section>
        <HStack listRowBackground={<Rectangle fill={gradientOf(look)} />} accessibilityElement="combine">
          <VStack alignment="leading" spacing={4} padding={{ vertical: 6 }}>
            <Text font="subheadline" fontWeight="medium" foregroundStyle={look.secondary}>
              {eyebrow(day, today)}
            </Text>
            <Text font="largeTitle" fontWeight="bold" foregroundStyle={look.hero}>
              {answer(day, today)}
            </Text>
            <Text fontWeight="medium" foregroundStyle={look.primary}>
              {lineFor(mood, day.date)}
            </Text>
            <Text font="subheadline" foregroundStyle={look.secondary}>
              {outlook(day, today, specials, settings)}
            </Text>
          </VStack>
          <Spacer />
          <Image systemName={look.symbol} resizable scaleToFit frame={{ width: 72, height: 72 }} foregroundStyle={look.hero} opacity={0.18} accessibilityHidden />
        </HStack>
      </Section>

      <Section header={<Text>{t.nextWeeks(formatMonths(calendarStart(today), calendarEnd(today)))}</Text>}>
        <WeeksCalendar today={today} specials={specials} pattern={settings} cellHeight={40} />
        <NavigationLink title={t.year} destination={yearPage} />
      </Section>

      <Section header={<Text>{t.holidays}</Text>} footer={<Text>{holidays.length ? t.source : t.notPublished}</Text>}>
        {holidays.map((holiday) => (
          <HolidayRow key={holiday.start} holiday={holiday} today={today} />
        ))}
      </Section>

      <Section header={<Text>{t.customDays}</Text>} footer={<Text>{t.customNote}</Text>}>
        {groupCustomDays(customDays, official, today).map((group) => (
          <CustomGroupRow key={group.dates[0]} group={group} onRemove={() => onRemove(group.dates)} />
        ))}
        <NavigationLink title={t.pickDays} destination={yearPage} />
        <Button title={t.addRange} action={onAddRange} />
      </Section>

      <Section header={<Text>{t.settings}</Text>} footer={<Text>{t.remindNote}</Text>}>
        <Picker
          title={t.rest}
          pickerStyle="menu"
          value={settings.rest}
          onChanged={(rest: string) => onSettings({ ...settings, rest: rest as RestDays, workSaturday: settings.workSaturday ?? saturday })}
        >
          {REST_OPTIONS.map((rest) => (
            <Text key={rest} tag={rest}>
              {t.restOptions[rest]}
            </Text>
          ))}
        </Picker>
        {settings.rest === "alternate" ? (
          <Picker
            title={t.thisSaturday}
            pickerStyle="menu"
            value={worksSaturday ? "work" : "off"}
            onChanged={(value: string) => onSettings({ ...settings, workSaturday: value === "work" ? saturday : addDays(saturday, 7) })}
          >
            <Text tag="work">{t.work}</Text>
            <Text tag="off">{t.off}</Text>
          </Picker>
        ) : null}
        <Toggle title={t.remind} value={settings.remind} onChanged={(remind: boolean) => onSettings({ ...settings, remind })} />
      </Section>
    </>
  )
}

function CustomGroupRow({ group, onRemove }: { group: CustomGroup; onRemove: () => void }) {
  return (
    <HStack
      spacing={12}
      accessibilityElement="combine"
      trailingSwipeActions={{ actions: [<Button title={t.remove} role="destructive" action={onRemove} />] }}
      contextMenu={{ menuItems: <Button title={t.remove} systemImage="trash" role="destructive" action={onRemove} /> }}
    >
      <VStack alignment="leading" spacing={2}>
        <Text fontWeight="medium">{groupName(group)}</Text>
        <Text font="subheadline" foregroundStyle="secondaryLabel">
          {formatDates(group.dates)}
        </Text>
      </VStack>
      <Spacer />
      <Text fontWeight="medium" foregroundStyle={group.off ? OFF_COLOR : MAKEUP_COLOR} layoutPriority={1}>
        {group.off ? t.off : t.work}
      </Text>
    </HStack>
  )
}

function HolidayRow({ holiday, today }: { holiday: Holiday; today: string }) {
  return (
    <HStack spacing={12} accessibilityElement="combine">
      <VStack alignment="leading" spacing={2}>
        <Text fontWeight="medium">{holidayName(holiday.name)}</Text>
        <Text font="subheadline" foregroundStyle="secondaryLabel">
          {formatRange(holiday)}
        </Text>
        {holiday.makeup.length ? (
          <Text font="subheadline" foregroundStyle={MAKEUP_COLOR}>
            {t.makeupOn(formatDates(holiday.makeup))}
          </Text>
        ) : null}
        {holiday.duty.length ? (
          <Text font="subheadline" foregroundStyle={MAKEUP_COLOR}>
            {t.dutyOn(formatDates(holiday.duty))}
          </Text>
        ) : null}
      </VStack>
      <Spacer />
      <VStack alignment="trailing" spacing={2} layoutPriority={1}>
        <Text fontWeight="medium">{formatLength(holiday)}</Text>
        <Text font="subheadline" foregroundStyle="secondaryLabel" monospacedDigit>
          {countdown(holiday, today)}
        </Text>
      </VStack>
    </HStack>
  )
}

async function run() {
  await Navigation.present(<App />)
  Script.exit()
}

run()
