import { Notification } from "scripting"
import { addDays, describeDay, Specials, toDate } from "./days"
import { Settings } from "./store"
import { formatFull, holidayName, t } from "./text"

const REMINDER_HOUR = 20

// Replaces all reminders of this script. Resolves to false when notifications are not allowed.
export async function updateReminders(settings: Settings, specials: Specials): Promise<boolean> {
  await Notification.removeAllPendingsOfCurrentScript()
  if (!settings.remind) return true

  const upcoming = Object.keys(specials).filter((date) => {
    const { off, onDuty } = specials[date]
    // People who work that day anyway don't need a reminder.
    const isUnusual = Boolean(onDuty) || describeDay(date, {}, settings).off
    return !off && isUnusual && reminderTime(date).getTime() > Date.now()
  })
  for (const date of upcoming) {
    const time = reminderTime(date)
    await Notification.schedule({
      title: t.remindTitle,
      body: specials[date].custom ? t.remindCustomBody(formatFull(date)) : t.remindBody(formatFull(date), holidayName(specials[date].name)),
      trigger: new CalendarNotificationTrigger({
        dateMatching: new DateComponents({ year: time.getFullYear(), month: time.getMonth() + 1, day: time.getDate(), hour: REMINDER_HOUR, minute: 0 }),
        repeats: false,
      }),
    })
  }
  return !upcoming.length || (await Notification.getAllPendingsOfCurrentScript()).length > 0
}

function reminderTime(date: string): Date {
  const time = toDate(addDays(date, -1))
  time.setHours(REMINDER_HOUR)
  return time
}
