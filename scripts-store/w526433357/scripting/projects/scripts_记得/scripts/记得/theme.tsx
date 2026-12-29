import { Rectangle, RoundedRectangle, Text, VStack, HStack, Image, Spacer, Button, Divider, useState } from 'scripting'
export function Background(){return <Rectangle fill={{colors:['#EFF4F5','#E5EBF3','#CCD6E3'],startPoint:'topLeading',endPoint:'bottomTrailing'}} ignoresSafeArea={{regions:'container',edges:'all'}}/>}
export function Surface({radius=21}:{radius?:number}){return <RoundedRectangle cornerRadius={radius} fill={{color:'#F8FBFF',opacity:0.86}} stroke={{shapeStyle:{color:'#8996AD',opacity:0.28},strokeStyle:{lineWidth:0.6}}}/>}
export function Card({title,disabled=false,children}:{title?:string;disabled?:boolean;children?:any}){
 const glass=Number.parseInt(Device.systemVersion,10)>=26
 return <VStack alignment="leading" spacing={8} frame={{maxWidth:Infinity,alignment:'leading'}}>
 {title?<Text font="subheadline" foregroundStyle="#586578" padding={{leading:4}}>{title}</Text>:null}
 <VStack alignment="leading" foregroundStyle="#141D2B" spacing={13} padding={{horizontal:17,vertical:15}} frame={{maxWidth:Infinity,alignment:'leading'}} background={glass?undefined:<Surface/>} glassEffect={glass?{type:'rect',cornerRadius:21}:undefined} disabled={disabled}>{children}</VStack>
 </VStack>
}
export function InfoRow({icon,title,subtitle,children}:{icon:string;title:string;subtitle?:string;children?:any}){return <HStack spacing={12} frame={{maxWidth:Infinity,minHeight:36,alignment:'leading'}}>
 <Image systemName={icon} foregroundStyle="#1973D2" font={19} frame={{width:25}}/>
 <VStack alignment="leading" spacing={3}><Text font="body" fontWeight="medium" foregroundStyle="#121A27">{title}</Text>{subtitle?<Text font="caption" foregroundStyle="#56667A">{subtitle}</Text>:null}</VStack><Spacer/>{children}</HStack>}
export function Fold({icon,title,subtitle,children}:{icon:string;title:string;subtitle?:string;children?:any}){
 const [open,show]=useState(false)
 return <VStack alignment="leading" spacing={12}><Button buttonStyle="plain" action={()=>show(!open)}><InfoRow icon={icon} title={title} subtitle={subtitle}><Image systemName={open?'chevron.up':'chevron.down'} font={13} foregroundStyle="#63758B"/></InfoRow></Button>{open?<><Divider/>{children}</>:null}</VStack>
}
