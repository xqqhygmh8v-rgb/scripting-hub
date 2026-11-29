import { AppIntentManager, AppIntentProtocol, Widget } from 'scripting'
import { loadSubscription } from './api'

export const SntpRefreshIntent = AppIntentManager.register({
  name: 'SntpPanelRefreshIntent',
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    await loadSubscription(true)
    Widget.reloadAll()
  },
})
