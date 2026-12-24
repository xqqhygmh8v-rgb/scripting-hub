import {Script,Widget} from 'scripting'
import {maintain518} from './checks'
async function main(){
 try{if(await maintain518())await Widget.reloadAll()}
 finally{Script.exit()}
}
main().catch(()=>{})
