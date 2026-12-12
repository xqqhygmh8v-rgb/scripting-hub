import { AppIntentManager, AppIntentProtocol, Widget } from 'scripting'
import { readWidget, saveWidget } from './service'

export const SwapExchangePair = AppIntentManager.register({
 name: 'SwapExchangePair', protocol: AppIntentProtocol.AppIntent,
 perform: async (shown: string) => {
  const w = readWidget()
  // 旧时间线的按钮不能反转刚在 App 里选择的另一组货币。
  if (`${w.base}/${w.quote}` === shown) saveWidget({...w, base:w.quote, quote:w.base})
  await Widget.reloadAll()
 }
})

export const SetExchangePeriod = AppIntentManager.register({
 name: 'SetExchangePeriod', protocol: AppIntentProtocol.AppIntent,
 perform: async (value: string) => {
  if (!['1','7','30'].includes(value)) return
  const config=readWidget(), days=Number(value)
  if (config.days!==days) saveWidget({...config,days})
  await Widget.reloadAll()
 }
})
