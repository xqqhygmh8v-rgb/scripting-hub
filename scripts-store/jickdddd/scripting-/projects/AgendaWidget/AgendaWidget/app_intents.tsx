import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"

export const SwitchAgendaIntent = AppIntentManager.register({
  name: "AgendaSwitchTab",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (tab: string) => {
    await Storage.set("agenda_tab", tab)
    Widget.reloadAll()
  },
})

export const RefreshAgendaIntent = AppIntentManager.register({
  name: "AgendaRefresh",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    Widget.reloadAll()
  },
})
