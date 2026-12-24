import {Script,Widget} from 'scripting'
import {maintenanceResult,maintain518} from './checks'
async function main(){
 try{if(await maintain518()){
   try{await Widget.reloadAll();maintenanceResult(true)}catch{maintenanceResult(false)}
  }}
 finally{Script.exit()}
}
main().catch(()=>{})
