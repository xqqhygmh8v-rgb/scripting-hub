import {
  AppIntentManager,
  AppIntentProtocol,
  Widget
} from 'scripting'
import {
  resetMonthCursor,
  shiftMonthCursor,
  writeMonthCursor
} from './core/monthState'
import {
  clearSelection,
  isSelectionActive,
  readSelection,
  writeSelection
} from './core/selection'

export const MoveMonthIntent = AppIntentManager.register<{ delta: number }>({
  name: 'CalendarMoveMonth',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ delta }) => {
    clearSelection()
    shiftMonthCursor(delta)
    Widget.reloadAll()
  }
})

export const ResetMonthIntent = AppIntentManager.register<undefined>({
  name: 'CalendarResetMonth',
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    clearSelection()
    resetMonthCursor()
    Widget.reloadAll()
  }
})

export const SelectDateIntent = AppIntentManager.register<{ key: string }>({
  name: 'CalendarSelectDate',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ key }) => {
    const [year, month] = key.split('-').map(Number)
    const now = new Date()
    if (year === now.getFullYear() && month === now.getMonth() + 1) {
      const day = Number(key.split('-')[2])
      if (day === now.getDate()) {
        clearSelection()
        resetMonthCursor()
        Widget.reloadAll()
        return
      }
    }
    const current = readSelection()
    if (current && current.key === key && isSelectionActive(current)) {
      clearSelection()
      Widget.reloadAll()
      return
    }
    if (year === now.getFullYear() && month === now.getMonth() + 1) {
      resetMonthCursor()
    } else {
      writeMonthCursor({ year, month })
    }
    writeSelection(key)
    Widget.reloadAll()
  }
})
