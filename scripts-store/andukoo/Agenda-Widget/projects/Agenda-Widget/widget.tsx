import {Widget,VStack} from "scripting"
import {load} from "./data"
import {panel,layout,palette,minutes} from "./panel"

async function main(){
 const size=Widget.family==="systemSmall"?0:Widget.family==="systemMedium"?1:2
 const {width,height}=Widget.displaySize
 const glass=!!(Widget.isTransparentMode||Widget.isBlurMode||Widget.isTransparentBackground)
 const colors=palette(String(Storage.get("agenda.theme")||"auto"),glass,Storage.get("agenda.ink")!=="dark")
 const data=await load(size===0)
 const content=panel(data,size,layout(Widget.parameter||""),width,height,colors)
 const next=new Date(Date.now()+minutes()*60000)
 Widget.present(<VStack spacing={0} frame={{width,height}} widgetBackground={colors.paper}>{content}</VStack>,{policy:"after",date:next})
}
main()
