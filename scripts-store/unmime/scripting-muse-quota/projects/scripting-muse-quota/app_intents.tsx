import {AppIntentManager,AppIntentProtocol} from "scripting"
import {requestRefresh} from "./data"
export const RefreshIntent=AppIntentManager.register({name:"MusePhoneReloadV1",protocol:AppIntentProtocol.AppIntent,perform:async(_:undefined)=>{requestRefresh()}})
