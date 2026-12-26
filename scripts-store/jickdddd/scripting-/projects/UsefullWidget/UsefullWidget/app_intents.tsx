import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"

export const SwitchTabIntent = AppIntentManager.register({
  name: "UsefullSwitchTab",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (tab: string) => {
    await Storage.set("usefull_tab", tab)
    Widget.reloadAll()
  },
})
