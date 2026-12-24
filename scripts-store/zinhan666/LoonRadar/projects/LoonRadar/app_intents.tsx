// Loon 面板 app_intents.tsx — 小组件按钮动作
import { AppIntentManager, AppIntentProtocol, Widget } from 'scripting'
import { measureSelected, measureDownload } from './client'
import { flowScope,chooseScope,refreshBoard,refreshZone, refreshIP, manualBase, fastNext } from './checks'

export const MediaIntent=AppIntentManager.register({
  name:'LoonRadar504ShareMedia',protocol:AppIntentProtocol.AppIntent,
  perform:async(_:undefined)=>{try{await refreshZone('media')}finally{fastNext('流媒体分区');await Widget.reloadAll()}}
})
export const AIIntent=AppIntentManager.register({
  name:'LoonRadar504ShareAI',protocol:AppIntentProtocol.AppIntent,
  perform:async(_:undefined)=>{try{await refreshZone('ai')}finally{fastNext('AI 分区');await Widget.reloadAll()}}
})
export const IPRefreshIntent = AppIntentManager.register({
  name: 'LoonRadar504ShareIPRefreshIntent',
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    try { await refreshIP(() => {}, true) }
    finally { fastNext('IP 检测'); await Widget.reloadAll() }
  },
})

export const RefreshIntent = AppIntentManager.register({
  name: 'LoonRadar504ShareLatencyIntent',
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    try { await measureSelected() } finally { fastNext('节点延迟'); await Widget.reloadAll() }
  },
})

export const DownloadIntent = AppIntentManager.register({
  name: 'LoonRadar504ShareDownloadIntent',
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    try { await measureDownload() } finally { fastNext('下载轻测'); await Widget.reloadAll() }
  },
})

export const BaseIntent = AppIntentManager.register({
  name: 'LoonRadar504ShareBase451',
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    try{await manualBase()}finally{await Widget.reloadAll()}
  }
})

export const RangeIntent=AppIntentManager.register({
 name:'LoonRadar504shareRange511',protocol:AppIntentProtocol.AppIntent,
 perform:async(_:undefined)=>{
   const scope=(flowScope()+1)%3
   chooseScope(scope)
   try{await refreshBoard(scope)}finally{fastNext('节点流量');await Widget.reloadAll()}
 }
})

export const BoardIntent=AppIntentManager.register({
 name:'LoonRadar504shareBoard5226',protocol:AppIntentProtocol.AppIntent,
 perform:async(_:undefined)=>{
   try{await refreshBoard()}finally{fastNext('节点流量');await Widget.reloadAll()}
 }
})
