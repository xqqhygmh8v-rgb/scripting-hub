import {Widget,Script,Button} from "scripting"
import {capsuleStyle,showPermanent,avatarName,timeline,key,needsLogin,enrolled} from "./data"
import {Panel} from "./ui"
import {RefreshIntent} from "./app_intents"
async function run(){
 const {q,msg}=await timeline()
 const {width:w,height:h}=Widget.displaySize
 const mode=Widget.family==="systemSmall"?0:Widget.family==="systemMedium"?1:2
 const next=Date.now()+30*60*1000
 const card=<Button intent={RefreshIntent(undefined)} buttonStyle="plain" frame={{width:w,height:h}}>
   <Panel theme={capsuleStyle()} permanent={showPermanent()} w={w} h={h} mode={mode} q={q} login={needsLogin()||!enrolled()} offline={!!msg} name={avatarName([Storage.get<string>(key+".name")])}/>
 </Button>
 Widget.present(card,{reloadPolicy:{policy:"after",date:new Date(next)}})
 Script.exit()
}
run()
