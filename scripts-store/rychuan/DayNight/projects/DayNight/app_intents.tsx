import {permit,pending} from "./limit"
import {AppIntentManager,AppIntentProtocol,Widget} from "scripting"

export const stripExpandedKey="daynight.q47.stripExpanded"

// Let the widget perform the fetch in its own location authorization context.
export const RefreshWeather=AppIntentManager.register({
  name:"DayNightRefreshQ47",
  protocol:AppIntentProtocol.AppIntent,
  perform:async (_params:undefined)=>{
    if(!permit())return
    Storage.set(pending,Date.now())
    Widget.reloadAll()
  }
})

// Pure local toggle: no rate limit, no network refresh flag.
export const ToggleStripExpand=AppIntentManager.register({
  name:"DayNightToggleStripQ47",
  protocol:AppIntentProtocol.AppIntent,
  perform:async (_params:undefined)=>{
    const cur=Storage.get<boolean>(stripExpandedKey)===true
    Storage.set(stripExpandedKey,!cur)
    Widget.reloadAll()
  }
})
