import {HStack,Image,Notification,Spacer,Text,VStack,useColorScheme} from "scripting"
import {memberColor,readable} from "./oshi"

const content=Notification.current?.request.content
const info=content?.userInfo||{}
const field=(value:unknown)=>typeof value==="string"?value:""
const dateLabel=(ms:unknown)=>{
  if(typeof ms!=="number"||ms<=0||!Number.isFinite(ms))return ""
  const d=new Date(ms)
  const pad=(n:number)=>String(n).padStart(2,"0")
  return (d.getMonth()+1)+"月"+d.getDate()+"日 "+pad(d.getHours())+":"+pad(d.getMinutes())
}
function StreamNotice(){
  const dark=useColorScheme()==="dark"
  const name=field(info.talent)||content?.title||"VTuber Now"
  const status=field(info.status)
  const color=readable(memberColor(field(info.org),field(info.channel),name),dark)
  const id=field(info.videoID)
  const avatar=field(info.avatar)
  const start=dateLabel(info.start)
  const previous=status==="直播改期"?dateLabel(info.before):""
  const fallback=<Image systemName="person.crop.circle.fill" font={32} foregroundStyle={color}/>
  return <VStack alignment="leading" spacing={10} padding={12}>
    <HStack spacing={8}>
      {/^https:\/\/(?:yt3\.(?:ggpht|googleusercontent)\.com|holodex\.net)\//i.test(avatar)?
        <Image imageUrl={avatar} placeholder={fallback} resizable scaleToFill frame={{width:32,height:32}} clipShape="circle"/>:fallback}
      <Text font={16} fontWeight="bold" lineLimit={1}>{name}</Text>
      <Spacer minLength={2}/>
      {!!status&&<Text font={13} fontWeight="semibold" foregroundStyle={status==="直播中"?"systemRed":color} lineLimit={1} layoutPriority={1}>{status}</Text>}
    </HStack>
    {!!content?.body&&<Text font={15} fontWeight="semibold" lineLimit={3}>{content.body}</Text>}
    {!!status&&<Text font={14} foregroundStyle={color} fontWeight="medium">
      {start?(previous?previous+" → ":"")+start+(status==="直播中"?" 开始":" 开播"):content?.subtitle||"开播时间待定"}
    </Text>}
    {/^[\w-]{11}$/.test(id)&&<Image imageUrl={"https://i.ytimg.com/vi/"+id+"/mqdefault.jpg"}
      placeholder={<Image systemName="play.tv.fill" foregroundStyle={color} font={32}/>}
      resizable aspectRatio={{value:16/9,contentMode:"fit"}} frame={{maxWidth:"infinity"}} clipShape={{type:"rect",cornerRadius:12}}/>}
  </VStack>
}
void Notification.present(<StreamNotice/>)
