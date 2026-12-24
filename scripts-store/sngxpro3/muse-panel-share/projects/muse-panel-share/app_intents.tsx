import { AppIntentManager, AppIntentProtocol, Widget } from 'scripting'
import { fetchUsage } from './client'
export const RefreshIntent = AppIntentManager.register({
  name: 'MusePanelShareRefresh', protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    try { await fetchUsage() } catch {}
    await Widget.reloadAll()
  },
})
