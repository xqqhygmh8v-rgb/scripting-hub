import {Script,Widget} from 'scripting'
import {hasKey} from './client'
import {maintenanceOn,maintenanceResult,maintain518,prepareDelivery546} from './checks'
async function main(){
 try{
  if(!hasKey()||!maintenanceOn())return
  // One fully published generation per reload. A duplicate or failed collection
  // must not be converted into a second foreground-style read.
  if(!await maintain518(false))return
  const id=prepareDelivery546('外部维护')
  try{await Widget.reloadAll();maintenanceResult(true,'外部维护',id)}
  catch{maintenanceResult(false,'外部维护',id)}
 }finally{Script.exit()}
}
main().catch(()=>{})
