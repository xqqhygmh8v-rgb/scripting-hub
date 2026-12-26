import {Button,Divider,HStack,Image,ScrollView,Text,VStack,useColorScheme,useState} from "scripting"

export function sidebarWidth(mac:boolean,width:number){
  return mac&&width>=800?Math.min(224,Math.floor(width*.20)+30):0
}

export type Destination={name:string,icon:string,action:()=>void,active:boolean,count?:number}
export function DesktopSidebar({width,music=false,main,more,section}:{
  width:number,music?:boolean,main:Destination[],more:Destination[],section:string
}){
  const dark=useColorScheme()==="dark"&&!music
  const accent=music?"#C81133":dark?"#69CDFF":"#006DAD"
  const [hover,setHover]=useState("")
  const keys=["1","2","3","4"] as const
  function row(item:Destination,i?:number){
    const selected=item.active
    const tint=selected?(music?"#FDE2E7":dark?"#213F56":"#D8ECFA"):hover===item.name?"secondarySystemFill":"clear"
    const key=i===undefined?undefined:keys[i]
    return <Button key={item.name} buttonStyle="plain" action={item.action}
      keyboardShortcut={key?{key,modifiers:["command"]}:undefined}
      accessibilityLabel={item.name} help={key?item.name+"  ⌘"+key:item.name}
      onHover={inside=>setHover(old=>inside?item.name:old===item.name?"":old)}>
      <HStack spacing={9} padding={{horizontal:10}} frame={{maxWidth:"infinity",height:36,alignment:"leading"}}
        background={tint} clipShape={{type:"rect",cornerRadius:9,style:"continuous"}} contentShape="rect">
        <Image systemName={item.icon} font={15} foregroundStyle={accent} frame={{width:21}}/>
        <Text font={14} fontWeight={selected?"semibold":"regular"} foregroundStyle={selected?accent:music?"#252329":"label"}
          lineLimit={1} frame={{maxWidth:"infinity",alignment:"leading"}}>{item.name}</Text>
        {item.count!=null&&<Text monospacedDigit font={12} foregroundStyle={selected?accent:"secondaryLabel"}>{item.count}</Text>}
      </HStack>
    </Button>
  }
  return <HStack spacing={0} frame={{width,maxHeight:"infinity"}}>
    <ScrollView scrollIndicator="hidden">
      <VStack alignment="leading" spacing={3} padding={{horizontal:11,vertical:18}} frame={{width:width-1}}>
        <HStack spacing={8} padding={{leading:9,bottom:14}}>
          <Image systemName={music?"music.note":"play.tv.fill"} font={17} foregroundStyle={accent}/>
          <Text fontDesign="rounded" font={17} fontWeight="bold" foregroundStyle={music?"#252329":"label"}>{music?"VTuber Music":"VTuber Now"}</Text>
        </HStack>
        {main.map((item,i)=>row(item,i))}
        <Text font={12} fontWeight="semibold" foregroundStyle="secondaryLabel" padding={{leading:11,top:19,bottom:3}}>{section}</Text>
        {more.map(item=>row(item))}
      </VStack>
    </ScrollView>
    <Divider/>
  </HStack>
}
