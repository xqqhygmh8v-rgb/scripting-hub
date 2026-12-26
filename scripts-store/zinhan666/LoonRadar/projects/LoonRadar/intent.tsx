import {Script,Widget} from 'scripting'
import {hasKey} from './client'
import { prepareDelivery546 } from './delivery'
import { reloadV53, triggerV53 } from './journal'
import { maintain518, maintenanceResult } from './maintenance'
import { maintenanceOn } from './storage'
async function main(){
 try{
  if(!hasKey()){try{triggerV53('未配置授权')}catch{};return}
  if(!maintenanceOn()){try{triggerV53('维护未开启')}catch{};return}
  // One fully published generation per reload. A duplicate or failed collection
  // must not be converted into a second foreground-style read.
  if(!await maintain518(false))return
  const id=prepareDelivery546('外部维护')
  if(!id)return
  try{reloadV53(id)}catch{}
  try{await Widget.reloadAll();maintenanceResult(true,'外部维护',id)}
  catch{maintenanceResult(false,'外部维护',id)}
 }finally{Script.exit()}
}
main().catch(()=>{})
