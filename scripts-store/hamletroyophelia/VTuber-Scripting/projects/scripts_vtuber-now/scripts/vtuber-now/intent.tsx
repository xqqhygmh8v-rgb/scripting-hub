import {Intent,Script} from "scripting"
import {updateWidgetFeed} from "./feed"
import {alertsEnabled} from "./notifications"
import {loadFollowed} from "./data"

// Scripting's Run Script action can run without presenting the app.
async function check(){
  if(!alertsEnabled())return "预告与开播提醒已关闭"
  if(!loadFollowed().length)return "当前团体没有关注成员"
  const complete=await updateWidgetFeed("intent")
  if(Storage.get("holo_alert_failed",{shared:true}))return "提醒登记失败，请检查通知权限"
  return complete?"已检查预告与开播提醒":"日程未完整更新"
}
void check().catch(()=>"日程获取失败").then(message=>Script.exit(Intent.text(message)))
