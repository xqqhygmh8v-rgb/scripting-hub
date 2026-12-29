import { useEffect, useState } from 'scripting'
import { loadCalendarChoices, type CalendarOption } from './lib/calendar-routing'
import { calendarReadMessage } from './lib/ui-message'

export function useCalendarOptions() {
  const [choices, setChoices] = useState<CalendarOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [gate] = useState(() => ({ mounted: false, reading: false }))

  async function refresh() {
    if (!gate.mounted || gate.reading) return
    gate.reading = true
    setLoading(true)
    setError('')
    try {
      const list = await loadCalendarChoices()
      if (!gate.mounted) return
      setChoices(list)
      if (!list.length) setError('暂无可用的系统日历。')
      else if (list.some(c => c.ambiguous)) setError('同一账号下有重名日历，请改名后刷新。')
    } catch (e) {
      if (gate.mounted) setError(calendarReadMessage(e))
    } finally {
      gate.reading = false
      if (gate.mounted) setLoading(false)
    }
  }

  useEffect(() => {
    gate.mounted = true
    void refresh()
    return () => { gate.mounted = false }
  }, [])
  return { choices, loading, error, refresh }
}
