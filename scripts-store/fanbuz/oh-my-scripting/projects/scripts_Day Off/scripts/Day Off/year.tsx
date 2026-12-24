import { Button, List, Navigation, Section, Text, useState } from "scripting"
import { AddRangePage } from "./add"
import { CustomDays, Day, Pattern, Specials, toggleDay, toKey, withCustomDays } from "./days"
import { loadCustomDays, saveCustomDays } from "./store"
import { formatYearMonth, t } from "./text"
import { MonthCalendar } from "./views"

const MONTHS = 12

type Props = { official: Specials; pattern: Pattern; onChange: (customDays: CustomDays) => void }

export function YearPage({ official, pattern, onChange }: Props) {
  const [customDays, setCustomDays] = useState(loadCustomDays)
  const now = new Date()
  const today = toKey(now)
  const specials = withCustomDays(official, customDays)
  const months = Array.from({ length: MONTHS }, (_, index) => toKey(new Date(now.getFullYear(), now.getMonth() + index, 1)))

  function show(next: CustomDays) {
    setCustomDays(next)
    onChange(next)
  }

  function toggle(day: Day) {
    HapticFeedback.selection()
    const next = toggleDay(customDays, day)
    saveCustomDays(next)
    show(next)
  }

  async function addRange() {
    await Navigation.present(<AddRangePage today={today} />)
    show(loadCustomDays())
  }

  return (
    <List
      navigationTitle={t.year}
      navigationBarTitleDisplayMode="inline"
      listSectionSpacing="compact"
      contentMargins={{ edges: "top", insets: 12, placement: "scrollContent" }}
      toolbar={{ topBarTrailing: <Button title={t.addRange} systemImage="plus" action={addRange} /> }}
    >
      <Section>
        <Text font="subheadline" foregroundStyle="secondaryLabel">
          {t.yearNote}
        </Text>
      </Section>
      {months.map((month) => (
        <Section key={month} header={<Text>{formatYearMonth(month)}</Text>}>
          <MonthCalendar month={month} today={today} specials={specials} pattern={pattern} onTap={toggle} />
        </Section>
      ))}
    </List>
  )
}
