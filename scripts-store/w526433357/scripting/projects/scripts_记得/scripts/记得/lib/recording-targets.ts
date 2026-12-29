import type { Item, Settings } from './types'

/** Only initial automatic creation uses language intent. Manual target controls stay authoritative. */
export function settingsForRecording(item: Pick<Item, 'syncDestination'>, settings: Settings): Settings {
  const destination = item.syncDestination
  if (destination == null) return settings
  return { ...settings, sync: {
    calendar: destination === 'calendar' || destination === 'both',
    reminder: destination === 'reminder' || destination === 'both',
    alarm: false,
  } }
}
