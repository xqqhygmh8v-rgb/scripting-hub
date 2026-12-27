import { Widget } from "scripting"
import { loadSettings, saveSettings, scriptKeyNamespace } from "./storage"
import { isHolidayId, holidayMode } from "./holiday-themes"
import { prepareToday, autoTheme } from "./holiday-window"
import { hasHolidaySet, installedItem, shopBackdrop, type ShopItem } from "./lab-remote"

type Layout = "classic" | "signature" | "tires"
export type LabOptions = {
  daily: string
  mode: "auto" | "light" | "dark"
  layout: Layout
  holidayMode: "auto" | "light" | "dark"
  holidayLayout: Layout
  layouts: Record<string, Layout>
  installed: string[]
}
const key = "linker.themes.v2." + scriptKeyNamespace()
const shared = {shared:true}
const valid = (id: unknown): id is string => typeof id === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(id)
const validLayout = (v: unknown): v is Layout => v === "classic" || v === "signature" || v === "tires"
const layoutKey = (id: string) => isHolidayId(id) ? "holiday-set" : id
function selectedLayout(layouts: LabOptions["layouts"], id: string): Layout {
  const layout = layouts?.[id]
  return validLayout(layout) ? layout : "classic"
}
export function labSettings():LabOptions {
  const p = Storage.get<LabOptions>(key,shared)
  const daily = valid(p?.daily) && !isHolidayId(p.daily) && p.daily !== "holiday-set" ? p.daily : ""
  const layouts: LabOptions["layouts"] = {}
  if (p?.layouts && typeof p.layouts === "object" && !Array.isArray(p.layouts)) {
    for (const [id, layout] of Object.entries(p.layouts)) {
      if (valid(id) && !isHolidayId(id) && validLayout(layout)) layouts[id] = layout
    }
  } else {
    // 旧版专属布局是隐式默认值。仅迁移明确选过的胎压，避免把它套到其他日常主题。
    if (daily && p?.layout === "tires") layouts[daily] = "tires"
    if (p?.holidayLayout === "tires") layouts["holiday-set"] = "tires"
  }
  return {
    daily, layouts,
    mode: p?.mode === "light" || p?.mode === "dark" ? p.mode : "auto",
    layout: selectedLayout(layouts, daily),
    holidayMode: p?.holidayMode === "light" || p?.holidayMode === "dark" ? p.holidayMode : "auto",
    holidayLayout: selectedLayout(layouts, "holiday-set"),
    installed: Array.isArray(p?.installed) ? p.installed.filter(valid) : [],
  }
}
export function labPresentation(id:string, p=labSettings()) {
  return id==="holiday-set" || isHolidayId(id)
    ? {mode:p.holidayMode, layout:p.holidayLayout}
    : {mode:p.mode, layout:selectedLayout(p.layouts,id)}
}
function chooseLayout(prefs:LabOptions, id:string, layout:Layout) {
  if (!validLayout(layout)) throw new Error("请选择可用的布局")
  const key = layoutKey(id)
  prefs.layouts[key] = layout
  if (key === "holiday-set") prefs.holidayLayout = layout
  else if (key === prefs.daily) prefs.layout = layout
}
export function setLabLayout(id:string, layout:Layout, onSaved?:()=>void):void {
  if (!valid(id) || !installedItem(layoutKey(id))) throw new Error("请先下载主题")
  const prefs = labSettings()
  chooseLayout(prefs,id,layout)
  commit(prefs, undefined, onSaved)
}
const refresh = () => {try { if (hasHolidaySet()) prepareToday(); Widget.reloadAll() } catch {}}
function commit(next: LabOptions, s?: ReturnType<typeof loadSettings>, notify = refresh) {
  const prior = s ? labSettings() : undefined
  if (Storage.set(key,next,shared) === false) throw new Error("暂时无法保存所选的主题")
  if (s && prior) {
    try { saveSettings(s,true) } catch (e) { Storage.set(key,prior,shared); throw e }
  }
  notify()
}
export function labName(item:Pick<ShopItem,"id"|"name">):string {
  return item.name
}
export function labCover(item:ShopItem) {
  return shopBackdrop(item.id,"cover")
}
export function labThemeLabel():string {
  const mode=holidayMode(loadSettings())
  let id=mode==="auto"?null:mode
  if(mode==="auto")try{id=autoTheme(new Date())?.id ?? null}catch{}
  const festival=id && installedItem(id)
  if(festival)return "节日 · "+festival.name.split(" · ").pop()
  const day=labSettings().daily
  const name=(day?installedItem(day)?.name:"")
  return name?"日常 · "+name.split(" · ")[0]:"默认外观"
}
export function applyLabTheme(item:ShopItem,mode:LabOptions["mode"],layout:LabOptions["layout"]) {
  const local=installedItem(item.id)
  if(!local)throw new Error("请先下载主题")
  const prefs=labSettings(),s=loadSettings()
  if(item.kind==="holiday"){
    if(item.id!=="holiday-set" || !hasHolidaySet())throw new Error("节假日主题请整套下载")
    prefs.holidayMode=mode
    s.holidayThemesEnabled=true
    s.holidayThemesAutomatic=true
    delete s.fixedHolidayTheme
  }else{
    if(item.id==="holiday-set" || isHolidayId(item.id))throw new Error("节假日主题请整套下载")
    prefs.daily=item.id
    prefs.mode=mode
  }
  chooseLayout(prefs,item.id,layout)
  prefs.installed=Array.from(new Set([...prefs.installed,item.id]))
  commit(prefs,s)
}
export function setLabAuto(enabled:boolean) {
  if(enabled && !hasHolidaySet())throw new Error("请先下载节假日主题套装")
  commit(labSettings(),{...loadSettings(),holidayThemesAutomatic:true,holidayThemesEnabled:enabled})
}
export function stopLocalTheme(){
  const p=labSettings()
  if(!/^local-[a-f0-9]{32}$/.test(p.daily))return
  commit({...p,daily:"",mode:"auto",layout:"classic"})
}
export function resetLabTheme(){
  commit({...labSettings(),daily:"",layout:"classic",mode:"auto",holidayMode:"auto",holidayLayout:"classic",layouts:{}},{...loadSettings(),holidayThemesEnabled:false,holidayThemesAutomatic:true})
}
export function forgetLabTheme(id:string){
  const p=labSettings(),s=loadSettings()
  delete p.layouts[id]
  if(p.daily===id){p.daily="";p.layout="classic"}
  if(id==="holiday-set"){p.holidayLayout="classic";s.holidayThemesEnabled=false;s.holidayThemesAutomatic=true;delete s.fixedHolidayTheme}
  p.installed=p.installed.filter(v=>v!==id)
  commit(p,s)
}
